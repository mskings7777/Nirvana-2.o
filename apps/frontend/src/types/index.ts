export interface Task {
  _id: string;
  userId?: string;
  originalInput: string;
  status: TaskStatus;
  plan?: TaskPlan;
  result?: TaskResult;
  progress: number;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  metadata?: {
    executionTime?: number;
    tokensUsed?: number;
  };
}

export type TaskStatus = 
  | 'pending' 
  | 'planning' 
  | 'executing' 
  | 'completed' 
  | 'failed' 
  | 'cancelled';

export interface TaskPlan {
  taskId: string;
  steps: TaskStep[];
  estimatedTime: string;
  requiredAgents: AgentType[];
}

export interface TaskStep {
  stepNumber: number;
  action: string;
  agent: AgentType;
  description: string;
  dependencies: number[];
  expectedOutput: string;
  status: StepStatus;
  result?: any;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';

export type AgentType = 'orchestrator' | 'search' | 'comparison' | 'action';

export interface TaskResult {
  finalResponse: string;
  success: boolean;
  data: any;
}

export interface User {
  id: string;
  email: string;
  name: string;
  preferences: UserPreferences;
  stats: UserStats;
}

export interface UserPreferences {
  notifications: boolean;
  theme: 'light' | 'dark' | 'system';
}

export interface UserStats {
  tasksCompleted: number;
  totalTasks: number;
  timeSaved: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
