import mongoose, { Schema, Document } from 'mongoose';

export type TaskStatus = 'pending' | 'planning' | 'executing' | 'completed' | 'failed' | 'cancelled';

export interface ITaskStep {
  stepNumber: number;
  action: string;
  agent: 'search' | 'comparison' | 'action' | 'orchestrator';
  description: string;
  dependencies: number[];
  expectedOutput: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: any;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
}

export interface ITask extends Document {
  userId: mongoose.Types.ObjectId;
  originalInput: string;
  status: TaskStatus;
  plan?: {
    taskId: string;
    steps: ITaskStep[];
    estimatedTime: string;
    requiredAgents: string[];
  };
  result?: {
    finalResponse: string;
    success: boolean;
    data: any;
  };
  progress: number;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  metadata?: {
    executionTime?: number;
    tokensUsed?: number;
  };
}

const TaskStepSchema = new Schema<ITaskStep>({
  stepNumber: { type: Number, required: true },
  action: { type: String, required: true },
  agent: { 
    type: String, 
    required: true, 
    enum: ['search', 'comparison', 'action', 'orchestrator'] 
  },
  description: { type: String, required: true },
  dependencies: [{ type: Number }],
  expectedOutput: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'running', 'completed', 'failed'], 
    default: 'pending' 
  },
  result: Schema.Types.Mixed,
  startedAt: Date,
  completedAt: Date,
  error: String,
});

const TaskSchema = new Schema<ITask>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalInput: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'planning', 'executing', 'completed', 'failed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    plan: {
      taskId: String,
      steps: [TaskStepSchema],
      estimatedTime: String,
      requiredAgents: [String],
    },
    result: {
      finalResponse: String,
      success: Boolean,
      data: Schema.Types.Mixed,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    startedAt: Date,
    completedAt: Date,
    error: String,
    metadata: {
      executionTime: Number,
      tokensUsed: Number,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient querying
TaskSchema.index({ userId: 1, createdAt: -1 });
TaskSchema.index({ status: 1, createdAt: -1 });

export const Task = mongoose.model<ITask>('Task', TaskSchema);
