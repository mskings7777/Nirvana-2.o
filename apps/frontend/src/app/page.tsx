'use client';

import { useState } from 'react';
import { Header } from '@/components/Header';
import { TaskInput } from '@/components/TaskInput';
import { TaskProgress } from '@/components/TaskProgress';
import { TaskHistory } from '@/components/TaskHistory';
import { useTaskStore } from '@/store/taskStore';

export default function Home() {
  const { currentTask, tasks } = useTaskStore();
  const [showHistory, setShowHistory] = useState(false);

  return (
    <main className="min-h-screen flex flex-col">
      <Header onHistoryClick={() => setShowHistory(!showHistory)} />
      
      <div className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        {/* Welcome Section */}
        {!currentTask && (
          <div className="text-center mb-12 animate-fadeIn">
            <h1 className="text-5xl font-bold mb-4">
              <span className="gradient-text">Nirvana</span>
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-300 mb-2">
              Your AutoPilot AI Agent
            </p>
            <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Tell me what you need, and I'll plan, execute, and deliver results autonomously.
            </p>
          </div>
        )}

        {/* Task Input */}
        <TaskInput />

        {/* Current Task Progress */}
        {currentTask && (
          <div className="mt-8">
            <TaskProgress task={currentTask} />
          </div>
        )}

        {/* Example Tasks */}
        {!currentTask && (
          <div className="mt-12">
            <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4 text-center">
              Try these examples
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ExampleCard
                title="Find a PG in Bangalore"
                description="Search for PG accommodations near Koramangala, compare prices and amenities"
                icon="🏠"
              />
              <ExampleCard
                title="Plan a weekend trip"
                description="Find destinations within 300km, compare options, suggest itinerary"
                icon="✈️"
              />
              <ExampleCard
                title="Compare laptops under 80k"
                description="Search for laptops, compare specs, recommend best value"
                icon="💻"
              />
              <ExampleCard
                title="Draft a follow-up email"
                description="Write a professional follow-up email for job application"
                icon="✉️"
              />
            </div>
          </div>
        )}
      </div>

      {/* Task History Sidebar */}
      {showHistory && (
        <TaskHistory onClose={() => setShowHistory(false)} />
      )}
    </main>
  );
}

function ExampleCard({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: string;
}) {
  const { submitTask } = useTaskStore();

  return (
    <button
      onClick={() => submitTask(title)}
      className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 
                 bg-white dark:bg-slate-800 hover:border-primary-500 dark:hover:border-primary-400
                 hover:shadow-lg transition-all duration-200 group"
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl group-hover:scale-110 transition-transform">{icon}</span>
        <div>
          <h4 className="font-medium text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
            {title}
          </h4>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {description}
          </p>
        </div>
      </div>
    </button>
  );
}
