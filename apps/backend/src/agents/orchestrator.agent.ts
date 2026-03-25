import { BaseAgent, AgentContext, AgentResult } from './base.agent.js';
import { asi1Service, TaskPlan, TaskStep } from '../services/asi1.service.js';
import { logger } from '../utils/logger.js';

/**
 * Orchestrator Agent
 * Powered by ASI-1 - coordinates task execution across all agents
 */
export class OrchestratorAgent extends BaseAgent {
  readonly type = 'orchestrator' as const;
  readonly name = 'Orchestrator Agent';
  readonly description = 'Coordinates task planning and execution across all agents using ASI-1 reasoning';

  private taskPlan: TaskPlan | null = null;
  private agents: Map<string, BaseAgent> = new Map();

  /**
   * Register an agent for orchestration
   */
  registerAgent(agent: BaseAgent): void {
    this.agents.set(agent.type, agent);
    logger.info(`Registered agent: ${agent.name}`);
  }

  /**
   * Plan a task using ASI-1
   */
  async planTask(userTask: string, context?: string): Promise<TaskPlan> {
    logger.info('Planning task with ASI-1', { userTask });
    
    this.taskPlan = await asi1Service.planTask(userTask, context);
    
    logger.info('Task plan created', {
      taskId: this.taskPlan.taskId,
      steps: this.taskPlan.steps.length,
      requiredAgents: this.taskPlan.requiredAgents,
    });

    return this.taskPlan;
  }

  /**
   * Execute the entire task plan
   */
  async execute(context: AgentContext): Promise<AgentResult> {
    return this.executeWithLogging(context, 'orchestrate_task', async () => {
      if (!this.taskPlan) {
        throw new Error('No task plan available. Call planTask first.');
      }

      const results = new Map<number, any>();
      const sharedMemory = new Map<string, any>();
      const stepResults: any[] = [];

      // Execute steps in order (respecting dependencies)
      const sortedSteps = this.topologicalSort(this.taskPlan.steps);

      for (const step of sortedSteps) {
        logger.info(`Executing step ${step.stepNumber}: ${step.action}`);

        // Check dependencies are satisfied
        for (const dep of step.dependencies) {
          if (!results.has(dep)) {
            throw new Error(`Dependency ${dep} not satisfied for step ${step.stepNumber}`);
          }
        }

        // Get the appropriate agent
        const agent = this.agents.get(step.agent);
        if (!agent) {
          throw new Error(`Agent ${step.agent} not registered`);
        }

        // Execute the step
        const stepContext: AgentContext = {
          taskId: this.taskPlan.taskId,
          stepNumber: step.stepNumber,
          input: {
            step,
            dependencyResults: step.dependencies.map(d => results.get(d)),
          },
          previousResults: results,
          sharedMemory,
        };

        const result = await agent.execute(stepContext);

        if (!result.success) {
          logger.error(`Step ${step.stepNumber} failed`, { error: result.error });
          // Continue with other steps if possible, or throw based on criticality
        }

        results.set(step.stepNumber, result.data);
        stepResults.push({
          stepNumber: step.stepNumber,
          action: step.action,
          agent: step.agent,
          success: result.success,
          data: result.data,
          error: result.error,
          executionTime: result.metadata?.executionTime,
        });

        // Emit progress event
        this.emit('stepCompleted', {
          taskId: this.taskPlan.taskId,
          step,
          result,
          progress: (sortedSteps.indexOf(step) + 1) / sortedSteps.length,
        });
      }

      // Generate final response using ASI-1
      const finalResponse = await asi1Service.generateResponse(
        `Executed ${stepResults.length} steps for task: ${this.taskPlan.originalTask}`,
        stepResults,
        this.taskPlan.originalTask
      );

      return {
        taskId: this.taskPlan.taskId,
        originalTask: this.taskPlan.originalTask,
        steps: stepResults,
        finalResponse,
        success: stepResults.every(s => s.success),
      };
    });
  }

  /**
   * Topological sort for step execution order
   */
  private topologicalSort(steps: TaskStep[]): TaskStep[] {
    const sorted: TaskStep[] = [];
    const visited = new Set<number>();
    const visiting = new Set<number>();

    const visit = (step: TaskStep) => {
      if (visited.has(step.stepNumber)) return;
      if (visiting.has(step.stepNumber)) {
        throw new Error('Circular dependency detected in task plan');
      }

      visiting.add(step.stepNumber);

      for (const depNum of step.dependencies) {
        const depStep = steps.find(s => s.stepNumber === depNum);
        if (depStep) {
          visit(depStep);
        }
      }

      visiting.delete(step.stepNumber);
      visited.add(step.stepNumber);
      sorted.push(step);
    };

    for (const step of steps) {
      visit(step);
    }

    return sorted;
  }

  /**
   * Get the current task plan
   */
  getTaskPlan(): TaskPlan | null {
    return this.taskPlan;
  }
}

// Export singleton
export const orchestratorAgent = new OrchestratorAgent();
