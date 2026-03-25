import { EventEmitter } from 'events';
import { logger } from '../utils/logger.js';

export type AgentType = 'orchestrator' | 'search' | 'comparison' | 'action';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface AgentContext {
  taskId: string;
  stepNumber: number;
  input: any;
  previousResults: Map<number, any>;
  sharedMemory: Map<string, any>;
}

export interface AgentResult {
  success: boolean;
  data: any;
  error?: string;
  metadata?: {
    executionTime: number;
    tokensUsed?: number;
  };
}

export interface AgentLog {
  timestamp: Date;
  agentType: AgentType;
  taskId: string;
  stepNumber: number;
  action: string;
  status: AgentStatus;
  input?: any;
  output?: any;
  error?: string;
  executionTime?: number;
}

/**
 * Base Agent class - all agents extend this
 */
export abstract class BaseAgent extends EventEmitter {
  abstract readonly type: AgentType;
  abstract readonly name: string;
  abstract readonly description: string;

  protected status: AgentStatus = 'idle';
  protected logs: AgentLog[] = [];

  constructor() {
    super();
  }

  /**
   * Execute the agent's main task
   */
  abstract execute(context: AgentContext): Promise<AgentResult>;

  /**
   * Get the current status
   */
  getStatus(): AgentStatus {
    return this.status;
  }

  /**
   * Log an action
   */
  protected log(
    action: string,
    context: AgentContext,
    status: AgentStatus,
    output?: any,
    error?: string,
    executionTime?: number
  ): void {
    const logEntry: AgentLog = {
      timestamp: new Date(),
      agentType: this.type,
      taskId: context.taskId,
      stepNumber: context.stepNumber,
      action,
      status,
      input: context.input,
      output,
      error,
      executionTime,
    };

    this.logs.push(logEntry);
    this.emit('log', logEntry);

    logger.info(`[${this.name}] ${action}`, {
      taskId: context.taskId,
      stepNumber: context.stepNumber,
      status,
    });
  }

  /**
   * Get all logs for this agent
   */
  getLogs(): AgentLog[] {
    return [...this.logs];
  }

  /**
   * Clear logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Wrap execution with logging and error handling
   */
  protected async executeWithLogging(
    context: AgentContext,
    action: string,
    fn: () => Promise<any>
  ): Promise<AgentResult> {
    const startTime = Date.now();
    this.status = 'running';
    this.log(action, context, 'running');

    try {
      const result = await fn();
      const executionTime = Date.now() - startTime;
      
      this.status = 'completed';
      this.log(action, context, 'completed', result, undefined, executionTime);

      return {
        success: true,
        data: result,
        metadata: { executionTime },
      };
    } catch (error: any) {
      const executionTime = Date.now() - startTime;
      
      this.status = 'error';
      this.log(action, context, 'error', undefined, error.message, executionTime);

      return {
        success: false,
        data: null,
        error: error.message,
        metadata: { executionTime },
      };
    }
  }
}
