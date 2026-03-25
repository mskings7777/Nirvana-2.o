import { jest } from '@jest/globals';
import { OrchestratorAgent } from '../src/agents/orchestrator.agent';
import { SearchAgent } from '../src/agents/search.agent';
import { ComparisonAgent } from '../src/agents/comparison.agent';
import { ActionAgent } from '../src/agents/action.agent';

// Mock ASI-1 service
jest.mock('../src/services/asi1.service', () => ({
  asi1Service: {
    planTask: jest.fn().mockResolvedValue({
      taskId: 'test-task-1',
      originalTask: 'Test task',
      steps: [
        {
          stepNumber: 1,
          action: 'Search',
          agent: 'search',
          description: 'Search for data',
          dependencies: [],
          expectedOutput: 'Search results',
        },
        {
          stepNumber: 2,
          action: 'Compare',
          agent: 'comparison',
          description: 'Compare results',
          dependencies: [1],
          expectedOutput: 'Ranked results',
        },
      ],
      estimatedTime: '5 minutes',
      requiredAgents: ['search', 'comparison'],
    }),
    complete: jest.fn().mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({ queries: [{ query: 'test', type: 'web' }] }),
        },
      }],
    }),
    generateResponse: jest.fn().mockResolvedValue('Task completed successfully'),
  },
}));

describe('Multi-Agent System', () => {
  describe('OrchestratorAgent', () => {
    let orchestrator: OrchestratorAgent;

    beforeEach(() => {
      orchestrator = new OrchestratorAgent();
      orchestrator.registerAgent(new SearchAgent());
      orchestrator.registerAgent(new ComparisonAgent());
      orchestrator.registerAgent(new ActionAgent());
    });

    it('should plan a task using ASI-1', async () => {
      const plan = await orchestrator.planTask('Find me a PG');

      expect(plan).toBeDefined();
      expect(plan.taskId).toBe('test-task-1');
      expect(plan.steps).toHaveLength(2);
    });

    it('should have registered agents', () => {
      const plan = orchestrator.getTaskPlan();
      // After planning, check if agents are registered
      expect(orchestrator['agents'].size).toBe(3);
    });
  });

  describe('SearchAgent', () => {
    let searchAgent: SearchAgent;

    beforeEach(() => {
      searchAgent = new SearchAgent();
    });

    it('should have correct type and name', () => {
      expect(searchAgent.type).toBe('search');
      expect(searchAgent.name).toBe('Search Agent');
    });

    it('should execute search and return results', async () => {
      const context = {
        taskId: 'test-1',
        stepNumber: 1,
        input: {
          step: {
            description: 'Search for PG in Bangalore',
            expectedOutput: 'List of PGs',
          },
        },
        previousResults: new Map(),
        sharedMemory: new Map(),
      };

      const result = await searchAgent.execute(context);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });
  });

  describe('ComparisonAgent', () => {
    let comparisonAgent: ComparisonAgent;

    beforeEach(() => {
      comparisonAgent = new ComparisonAgent();
    });

    it('should have correct type and name', () => {
      expect(comparisonAgent.type).toBe('comparison');
      expect(comparisonAgent.name).toBe('Comparison Agent');
    });
  });

  describe('ActionAgent', () => {
    let actionAgent: ActionAgent;

    beforeEach(() => {
      actionAgent = new ActionAgent();
    });

    it('should have correct type and name', () => {
      expect(actionAgent.type).toBe('action');
      expect(actionAgent.name).toBe('Action Agent');
    });
  });
});
