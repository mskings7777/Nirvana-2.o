import { create } from 'zustand';
import { api } from '@/lib/api';
import { socket } from '@/lib/socket';

export interface TaskStep {
  stepNumber: number;
  action: string;
  agent: 'search' | 'comparison' | 'action' | 'orchestrator';
  description: string;
  dependencies: number[];
  expectedOutput: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: any;
  error?: string;
}

export interface Task {
  _id: string;
  originalInput: string;
  status: 'pending' | 'planning' | 'executing' | 'completed' | 'failed' | 'cancelled';
  plan?: {
    taskId: string;
    steps: TaskStep[];
    estimatedTime: string;
    requiredAgents: string[];
  };
  result?: {
    finalResponse: string;
    success: boolean;
    data: any;
  };
  progress: number;
  createdAt: string;
  updatedAt: string;
  error?: string;
}

interface TaskState {
  tasks: Task[];
  currentTask: Task | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  submitTask: (input: string, context?: string) => Promise<void>;
  fetchTask: (taskId: string) => Promise<void>;
  fetchTasks: () => Promise<void>;
  cancelTask: (taskId: string) => Promise<void>;
  clearCurrentTask: () => void;
  updateTask: (task: Partial<Task>) => void;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  currentTask: null,
  isLoading: false,
  error: null,

  submitTask: async (input: string, context?: string) => {
    set({ isLoading: true, error: null });

    try {
      const response = await api.post('/tasks', { input, context });
      const taskId = response.data.taskId;

      // Subscribe to real-time updates
      socket.emit('subscribe:task', taskId);

      // Fetch the created task
      const taskResponse = await api.get(`/tasks/${taskId}`);
      const task = taskResponse.data.task;

      set({ currentTask: task, isLoading: false });

      // Set up real-time listeners
      socket.on('task:stepCompleted', (event) => {
        const currentTask = get().currentTask;
        if (currentTask && event.taskId === currentTask.plan?.taskId) {
          const updatedSteps = currentTask.plan?.steps.map((step) =>
            step.stepNumber === event.step.stepNumber
              ? { ...step, status: event.result.success ? 'completed' : 'failed', result: event.result.data }
              : step
          );

          set({
            currentTask: {
              ...currentTask,
              plan: currentTask.plan ? { ...currentTask.plan, steps: updatedSteps || [] } : undefined,
              progress: Math.round(event.progress * 100),
            },
          });
        }
      });

      // Poll for updates until completed
      const pollInterval = setInterval(async () => {
        try {
          const res = await api.get(`/tasks/${taskId}`);
          const updatedTask = res.data.task;
          set({ currentTask: updatedTask });

          if (['completed', 'failed', 'cancelled'].includes(updatedTask.status)) {
            clearInterval(pollInterval);
            socket.emit('unsubscribe:task', taskId);
          }
        } catch (error) {
          clearInterval(pollInterval);
        }
      }, 2000);
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.error || 'Failed to submit task',
      });
    }
  },

  fetchTask: async (taskId: string) => {
    try {
      const response = await api.get(`/tasks/${taskId}`);
      set({ currentTask: response.data.task });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Failed to fetch task' });
    }
  },

  fetchTasks: async () => {
    try {
      const response = await api.get('/tasks');
      set({ tasks: response.data.tasks });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Failed to fetch tasks' });
    }
  },

  cancelTask: async (taskId: string) => {
    try {
      await api.post(`/tasks/${taskId}/cancel`);
      const currentTask = get().currentTask;
      if (currentTask?._id === taskId) {
        set({ currentTask: { ...currentTask, status: 'cancelled' } });
      }
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Failed to cancel task' });
    }
  },

  clearCurrentTask: () => {
    set({ currentTask: null });
  },

  updateTask: (taskUpdate: Partial<Task>) => {
    const currentTask = get().currentTask;
    if (currentTask) {
      set({ currentTask: { ...currentTask, ...taskUpdate } });
    }
  },
}));
