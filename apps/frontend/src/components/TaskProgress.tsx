'use client';

import { motion } from 'framer-motion';
import { CheckCircle, XCircle, Loader2, Clock, AlertCircle } from 'lucide-react';
import { Task, TaskStep } from '@/store/taskStore';
import { useTaskStore } from '@/store/taskStore';
import { cn, getAgentIcon, getStatusColor, getStatusBgColor } from '@/lib/utils';

interface TaskProgressProps {
  task: Task;
}

export function TaskProgress({ task }: TaskProgressProps) {
  const { clearCurrentTask, cancelTask } = useTaskStore();
  const isFinished = ['completed', 'failed', 'cancelled'].includes(task.status);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-lg text-slate-900 dark:text-white">
              {task.originalInput}
            </h2>
            <div className="flex items-center gap-3 mt-2">
              <StatusBadge status={task.status} />
              {task.plan?.estimatedTime && (
                <span className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
                  <Clock className="w-4 h-4" />
                  {task.plan.estimatedTime}
                </span>
              )}
            </div>
          </div>
          
          {!isFinished && (
            <button
              onClick={() => cancelTask(task._id)}
              className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            >
              Cancel
            </button>
          )}
          
          {isFinished && (
            <button
              onClick={clearCurrentTask}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              New Task
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-slate-500 dark:text-slate-400">Progress</span>
            <span className="font-medium text-slate-900 dark:text-white">{task.progress}%</span>
          </div>
          <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <motion.div
              className={cn(
                'h-full rounded-full',
                task.status === 'failed' ? 'bg-red-500' : 'bg-gradient-to-r from-primary-500 to-accent-500'
              )}
              initial={{ width: 0 }}
              animate={{ width: `${task.progress}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>

      {/* Steps */}
      {task.plan?.steps && task.plan.steps.length > 0 && (
        <div className="p-5">
          <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4">
            Execution Steps
          </h3>
          <div className="space-y-3">
            {task.plan.steps.map((step, index) => (
              <StepItem key={step.stepNumber} step={step} index={index} />
            ))}
          </div>
        </div>
      )}

      {/* Result */}
      {task.result && (
        <div className="p-5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
          <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-3">
            Result
          </h3>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {task.result.finalResponse}
            </p>
          </div>
        </div>
      )}

      {/* Error */}
      {task.error && (
        <div className="p-5 border-t border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                Task Failed
              </h3>
              <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                {task.error}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const statusLabels: Record<string, string> = {
    pending: 'Pending',
    planning: 'Planning',
    executing: 'Executing',
    completed: 'Completed',
    failed: 'Failed',
    cancelled: 'Cancelled',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
        getStatusBgColor(status),
        getStatusColor(status)
      )}
    >
      {status === 'executing' || status === 'planning' ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : status === 'completed' ? (
        <CheckCircle className="w-3 h-3" />
      ) : status === 'failed' ? (
        <XCircle className="w-3 h-3" />
      ) : null}
      {statusLabels[status] || status}
    </span>
  );
}

function StepItem({ step, index }: { step: TaskStep; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className={cn(
        'flex items-start gap-3 p-3 rounded-lg',
        step.status === 'running' && 'bg-blue-50 dark:bg-blue-900/20',
        step.status === 'completed' && 'bg-green-50 dark:bg-green-900/20',
        step.status === 'failed' && 'bg-red-50 dark:bg-red-900/20'
      )}
    >
      <div className="flex-shrink-0 mt-0.5">
        <span className="text-xl">{getAgentIcon(step.agent)}</span>
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-900 dark:text-white">
            {step.action}
          </span>
          <StepStatusIcon status={step.status} />
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {step.description}
        </p>
        {step.result && step.status === 'completed' && (
          <p className="text-xs text-green-600 dark:text-green-400 mt-1">
            {typeof step.result === 'string' 
              ? step.result.substring(0, 100) 
              : JSON.stringify(step.result).substring(0, 100)}...
          </p>
        )}
        {step.error && (
          <p className="text-xs text-red-600 dark:text-red-400 mt-1">
            {step.error}
          </p>
        )}
      </div>
    </motion.div>
  );
}

function StepStatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <CheckCircle className="w-4 h-4 text-green-500" />;
    case 'running':
      return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    case 'failed':
      return <XCircle className="w-4 h-4 text-red-500" />;
    default:
      return <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />;
  }
}
