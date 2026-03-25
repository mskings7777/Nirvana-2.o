import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getAgentIcon(agent: string): string {
  switch (agent) {
    case 'search':
      return '🔍';
    case 'comparison':
      return '📊';
    case 'action':
      return '✉️';
    case 'orchestrator':
      return '🎯';
    default:
      return '⚡';
  }
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'completed':
      return 'text-green-500';
    case 'running':
    case 'executing':
      return 'text-blue-500';
    case 'failed':
      return 'text-red-500';
    case 'cancelled':
      return 'text-slate-400';
    case 'pending':
    case 'planning':
    default:
      return 'text-yellow-500';
  }
}

export function getStatusBgColor(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-green-100 dark:bg-green-900/30';
    case 'running':
    case 'executing':
      return 'bg-blue-100 dark:bg-blue-900/30';
    case 'failed':
      return 'bg-red-100 dark:bg-red-900/30';
    case 'cancelled':
      return 'bg-slate-100 dark:bg-slate-800';
    case 'pending':
    case 'planning':
    default:
      return 'bg-yellow-100 dark:bg-yellow-900/30';
  }
}
