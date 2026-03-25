import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Task, AgentLog } from '../models/index.js';
import { orchestratorAgent, agents } from '../agents/index.js';
import { logger } from '../utils/logger.js';

// Track ongoing saves to prevent parallel save errors
const saveLocks = new Map<string, Promise<any>>();

/**
 * Safe save with lock to prevent parallel saves
 */
async function safeSave(task: any): Promise<void> {
  const taskId = task._id.toString();
  
  // Wait for any existing save to complete
  const existingLock = saveLocks.get(taskId);
  if (existingLock) {
    await existingLock;
  }
  
  // Create new save promise
  const savePromise = task.save().finally(() => {
    saveLocks.delete(taskId);
  });
  
  saveLocks.set(taskId, savePromise);
  await savePromise;
}

/**
 * Format error message for user display
 */
function formatErrorForUser(error: any): { message: string; details: string; action: string } {
  const errorMessage = error.message || 'Unknown error';
  
  // ASI-1 API errors
  if (errorMessage.includes('ASI-1 API Error') || errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
    return {
      message: 'AI Service Authentication Failed',
      details: 'The ASI-1 API key is invalid or missing.',
      action: 'Please check your ASI1_API_KEY in the .env file and ensure it is valid.',
    };
  }
  
  if (errorMessage.includes('ECONNREFUSED') || errorMessage.includes('ETIMEDOUT') || errorMessage.includes('network')) {
    return {
      message: 'Connection Failed',
      details: 'Unable to connect to the AI service.',
      action: 'Please check your internet connection and ensure the ASI-1 API endpoint is accessible.',
    };
  }
  
  if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
    return {
      message: 'Rate Limit Exceeded',
      details: 'Too many requests to the AI service.',
      action: 'Please wait a few minutes before trying again.',
    };
  }
  
  if (errorMessage.includes('timeout') || errorMessage.includes('TIMEOUT')) {
    return {
      message: 'Request Timeout',
      details: 'The AI service took too long to respond.',
      action: 'Please try again. If the issue persists, try simplifying your task.',
    };
  }
  
  if (errorMessage.includes('parse') || errorMessage.includes('JSON') || errorMessage.includes('Unexpected token')) {
    return {
      message: 'AI Response Error',
      details: 'The AI service returned an invalid response.',
      action: 'Please try rephrasing your task or try again later.',
    };
  }
  
  if (errorMessage.includes('Agent') && errorMessage.includes('not registered')) {
    return {
      message: 'Agent Configuration Error',
      details: errorMessage,
      action: 'This is a system configuration issue. Please contact support.',
    };
  }
  
  // MongoDB errors
  if (errorMessage.includes('MongoDB') || errorMessage.includes('mongo')) {
    return {
      message: 'Database Error',
      details: 'Unable to save task progress.',
      action: 'Please try again. If the issue persists, contact support.',
    };
  }
  
  // Generic error
  return {
    message: 'Task Execution Failed',
    details: errorMessage,
    action: 'Please try rephrasing your task or contact support if the issue persists.',
  };
}

/**
 * Create a new task
 * POST /api/tasks
 */
export async function createTask(req: Request, res: Response, next: NextFunction) {
  try {
    const { input, context } = req.body;
    const userId = req.user?.id; // From auth middleware

    if (!input) {
      return res.status(400).json({ error: 'Task input is required' });
    }

    // Create task record
    const task = new Task({
      userId: userId || new mongoose.Types.ObjectId(),
      originalInput: input,
      status: 'planning',
    });
    await task.save();

    logger.info('Task created', { taskId: task._id, input });

    // Start planning asynchronously
    planAndExecuteTask(task._id.toString(), input, context);

    res.status(201).json({
      success: true,
      taskId: task._id,
      message: 'Task created and planning started',
      status: 'planning',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Plan and execute task in background
 */
async function planAndExecuteTask(taskId: string, input: string, context?: string) {
  const task = await Task.findById(taskId);
  if (!task) {
    logger.error('Task not found for execution', { taskId });
    return;
  }

  // Create a unique listener ID to properly remove listeners later
  const listenerId = `task_${taskId}_${Date.now()}`;
  let stepCompletedHandler: ((event: any) => Promise<void>) | null = null;

  try {
    // Plan the task
    const plan = await orchestratorAgent.planTask(input, context);
    
    task.plan = {
      taskId: plan.taskId,
      steps: plan.steps.map(s => ({
        ...s,
        status: 'pending' as const,
      })),
      estimatedTime: plan.estimatedTime,
      requiredAgents: plan.requiredAgents,
    };
    task.status = 'executing';
    task.startedAt = new Date();
    await safeSave(task);

    // Set up progress tracking with proper cleanup
    stepCompletedHandler = async (event: any) => {
      if (event.taskId === plan.taskId) {
        try {
          // Fetch fresh task to avoid stale data
          const freshTask = await Task.findById(taskId);
          if (!freshTask || !freshTask.plan) return;

          const stepIndex = freshTask.plan.steps.findIndex(
            s => s.stepNumber === event.step.stepNumber
          );
          
          if (stepIndex >= 0) {
            freshTask.plan.steps[stepIndex].status = event.result.success ? 'completed' : 'failed';
            freshTask.plan.steps[stepIndex].result = event.result.data;
            freshTask.plan.steps[stepIndex].completedAt = new Date();
            if (event.result.error) {
              freshTask.plan.steps[stepIndex].error = event.result.error;
            }
          }
          freshTask.progress = Math.round(event.progress * 100);
          await safeSave(freshTask);

          // Log to AgentLog (fire and forget)
          AgentLog.create({
            taskId: freshTask._id,
            agentType: event.step.agent,
            stepNumber: event.step.stepNumber,
            action: event.step.action,
            status: event.result.success ? 'completed' : 'error',
            output: event.result.data,
            error: event.result.error,
            executionTime: event.result.metadata?.executionTime,
          }).catch(err => logger.error('Failed to create agent log', { error: err.message }));
        } catch (err: any) {
          logger.error('Error updating step progress', { error: err.message });
        }
      }
    };

    orchestratorAgent.on('stepCompleted', stepCompletedHandler);

    // Execute the task
    const result = await orchestratorAgent.execute({
      taskId: plan.taskId,
      stepNumber: 0,
      input: { plan },
      previousResults: new Map(),
      sharedMemory: new Map(),
    });

    // Remove listener
    if (stepCompletedHandler) {
      orchestratorAgent.off('stepCompleted', stepCompletedHandler);
    }

    // Fetch fresh task for final update
    const finalTask = await Task.findById(taskId);
    if (!finalTask) return;

    // Update task with results
    finalTask.status = result.success ? 'completed' : 'failed';
    
    if (result.success) {
      finalTask.result = {
        finalResponse: result.data?.finalResponse || '',
        success: result.success,
        data: result.data,
      };
    } else {
      const errorInfo = formatErrorForUser({ message: result.error || 'Task execution failed' });
      finalTask.result = {
        finalResponse: `**${errorInfo.message}**\n\n${errorInfo.details}\n\n**What to do:** ${errorInfo.action}`,
        success: false,
        data: result.data,
      };
      finalTask.error = result.error;
    }
    
    finalTask.progress = 100;
    finalTask.completedAt = new Date();
    finalTask.metadata = {
      executionTime: result.metadata?.executionTime,
    };
    await safeSave(finalTask);

    logger.info('Task completed', { taskId, success: result.success });
  } catch (error: any) {
    logger.error('Task execution failed', { taskId, error: error.message });

    // Remove listener if exists
    if (stepCompletedHandler) {
      orchestratorAgent.off('stepCompleted', stepCompletedHandler);
    }

    // Format error for user
    const errorInfo = formatErrorForUser(error);
    
    // Fetch fresh task for error update
    const errorTask = await Task.findById(taskId);
    if (errorTask) {
      errorTask.status = 'failed';
      errorTask.error = `${errorInfo.message}: ${errorInfo.details}`;
      errorTask.result = {
        finalResponse: `**${errorInfo.message}**\n\n${errorInfo.details}\n\n**What to do:** ${errorInfo.action}`,
        success: false,
        data: null,
      };
      errorTask.completedAt = new Date();
      await safeSave(errorTask);
    }
  }
}

/**
 * Get task by ID
 * GET /api/tasks/:id
 */
export async function getTask(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json({
      success: true,
      task,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all tasks for user
 * GET /api/tasks
 */
export async function getTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id;
    const { status, limit = 20, offset = 0 } = req.query;

    const query: any = {};
    if (userId) query.userId = userId;
    if (status) query.status = status;

    const tasks = await Task.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(offset));

    const total = await Task.countDocuments(query);

    res.json({
      success: true,
      tasks,
      pagination: {
        total,
        limit: Number(limit),
        offset: Number(offset),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel a task
 * POST /api/tasks/:id/cancel
 */
export async function cancelTask(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.status === 'completed' || task.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot cancel completed or already cancelled task' });
    }

    task.status = 'cancelled';
    task.completedAt = new Date();
    await safeSave(task);

    res.json({
      success: true,
      message: 'Task cancelled',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get task logs
 * GET /api/tasks/:id/logs
 */
export async function getTaskLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    
    const logs = await AgentLog.find({ taskId: id })
      .sort({ timestamp: 1 });

    res.json({
      success: true,
      logs,
    });
  } catch (error) {
    next(error);
  }
}
