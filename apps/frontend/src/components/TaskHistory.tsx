'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { useTaskStore } from '@/store/taskStore';
import { cn, formatDate, getStatusColor, getStatusBgColor } from '@/lib/utils';

interface TaskHistoryProps {
  onClose: () => void;
}

export function TaskHistory({ onClose }: TaskHistoryProps) {
  const { tasks, fetchTasks, fetchTask } = useTaskStore();

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleTaskClick = (taskId: string) => {
    fetchTask(taskId);
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="absolute right-0 top-0 h-full w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Task History
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>

          {/* Task List */}
          <div className="h-[calc(100%-64px)] overflow-y-auto p-4 space-y-3">
            {tasks.length === 0 ? (
              <div className="text-center py-12">
                <Clock className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
                <p className="text-slate-500 dark:text-slate-400">
                  No tasks yet. Start by creating a new task!
                </p>
              </div>
            ) : (
              tasks.map((task) => (
                <button
                  key={task._id}
                  onClick={() => handleTaskClick(task._id)}
                  className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-500 dark:hover:border-primary-400 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">
                        {task.originalInput}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {formatDate(task.createdAt)}
                      </p>
                    </div>
                    <StatusIcon status={task.status} />
                  </div>
                  
                  {/* Progress bar for in-progress tasks */}
                  {['planning', 'executing'].includes(task.status) && (
                    <div className="mt-3">
                      <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary-500 rounded-full transition-all duration-300"
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />;
    case 'failed':
      return <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />;
    case 'cancelled':
      return <AlertCircle className="w-5 h-5 text-slate-400 flex-shrink-0" />;
    case 'planning':
    case 'executing':
      return (
        <div className="w-5 h-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin flex-shrink-0" />
      );
    default:
      return <Clock className="w-5 h-5 text-yellow-500 flex-shrink-0" />;
  }
}
