import { jest } from '@jest/globals';
import { ASI1Service } from '../src/services/asi1.service';

// Mock axios
jest.mock('axios', () => ({
  create: jest.fn(() => ({
    post: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
    },
  })),
}));

describe('ASI1Service', () => {
  let service: ASI1Service;

  beforeEach(() => {
    service = new ASI1Service();
  });

  describe('planTask', () => {
    it('should break down a task into steps', async () => {
      const mockResponse = {
        data: {
          id: 'test-id',
          choices: [{
            message: {
              content: JSON.stringify({
                steps: [
                  {
                    stepNumber: 1,
                    action: 'Search for options',
                    agent: 'search',
                    description: 'Search for relevant options',
                    dependencies: [],
                    expectedOutput: 'List of options',
                  },
                ],
                estimatedTime: '5 minutes',
                requiredAgents: ['search'],
              }),
            },
          }],
          usage: { total_tokens: 100 },
        },
      };

      // @ts-ignore
      service['client'].post = jest.fn().mockResolvedValue(mockResponse);

      const plan = await service.planTask('Find me a PG in Bangalore');

      expect(plan).toBeDefined();
      expect(plan.steps).toHaveLength(1);
      expect(plan.steps[0].agent).toBe('search');
      expect(plan.requiredAgents).toContain('search');
    });
  });

  describe('reason', () => {
    it('should provide reasoning for a question', async () => {
      const mockResponse = {
        data: {
          id: 'test-id',
          choices: [{
            message: {
              content: JSON.stringify({
                reasoning: 'Based on the analysis...',
                conclusion: 'Option A is best',
                confidence: 0.85,
              }),
            },
          }],
          usage: { total_tokens: 50 },
        },
      };

      // @ts-ignore
      service['client'].post = jest.fn().mockResolvedValue(mockResponse);

      const result = await service.reason(
        'Which option is best?',
        'Context about options',
        ['Option A', 'Option B']
      );

      expect(result).toBeDefined();
      expect(result.reasoning).toBe('Based on the analysis...');
      expect(result.conclusion).toBe('Option A is best');
      expect(result.confidence).toBe(0.85);
    });
  });
});
