import mongoose, { Schema, Document } from 'mongoose';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface IAgentLog extends Document {
  taskId: mongoose.Types.ObjectId;
  agentType: 'orchestrator' | 'search' | 'comparison' | 'action';
  stepNumber: number;
  action: string;
  status: 'running' | 'completed' | 'error';
  input?: any;
  output?: any;
  error?: string;
  executionTime?: number;
  tokensUsed?: number;
  timestamp: Date;
}

const AgentLogSchema = new Schema<IAgentLog>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      index: true,
    },
    agentType: {
      type: String,
      required: true,
      enum: ['orchestrator', 'search', 'comparison', 'action'],
      index: true,
    },
    stepNumber: {
      type: Number,
      required: true,
    },
    action: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['running', 'completed', 'error'],
    },
    input: Schema.Types.Mixed,
    output: Schema.Types.Mixed,
    error: String,
    executionTime: Number,
    tokensUsed: Number,
    timestamp: {
      type: Date,
      default: Date.now,
      // Note: index is created separately with TTL option below
    },
  },
  {
    timestamps: false,
  }
);

// TTL index to auto-delete old logs (30 days)
AgentLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const AgentLog = mongoose.model<IAgentLog>('AgentLog', AgentLogSchema);
