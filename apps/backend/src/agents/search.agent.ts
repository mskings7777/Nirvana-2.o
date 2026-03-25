import axios from 'axios';
import { BaseAgent, AgentContext, AgentResult } from './base.agent.js';
import { asi1Service } from '../services/asi1.service.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export interface SearchQuery {
  query: string;
  type: 'web' | 'local' | 'api';
  filters?: Record<string, any>;
  maxResults?: number;
}

export interface SearchResult {
  title: string;
  description: string;
  url?: string;
  source: string;
  relevanceScore: number;
  data?: any;
}

/**
 * Search Agent
 * Searches the web, databases, and APIs for information
 */
export class SearchAgent extends BaseAgent {
  readonly type = 'search' as const;
  readonly name = 'Search Agent';
  readonly description = 'Searches the web, databases, and APIs for information';

  async execute(context: AgentContext): Promise<AgentResult> {
    return this.executeWithLogging(context, 'search', async () => {
      const step = context.input.step;
      
      // Use ASI-1 to understand what to search for
      const searchPlan = await this.planSearch(step.description, context);
      
      // Execute searches
      const results: SearchResult[] = [];
      
      for (const query of searchPlan.queries) {
        const searchResults = await this.executeSearch(query);
        results.push(...searchResults);
      }

      // Use ASI-1 to rank and filter results
      const rankedResults = await this.rankResults(results, step.expectedOutput);

      return {
        queries: searchPlan.queries,
        results: rankedResults,
        totalResults: results.length,
        relevantResults: rankedResults.length,
      };
    });
  }

  /**
   * Use ASI-1 to plan what searches to perform
   */
  private async planSearch(
    description: string,
    context: AgentContext
  ): Promise<{ queries: SearchQuery[] }> {
    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are a search planning assistant. Based on the task description, generate search queries.
          
Output JSON format:
{
  "queries": [
    {
      "query": "search query string",
      "type": "web",
      "filters": {},
      "maxResults": 10
    }
  ]
}`,
        },
        {
          role: 'user',
          content: `Task: ${description}\n\nGenerate appropriate search queries to find the required information.`,
        },
      ],
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content || '';
    
    try {
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      return JSON.parse(jsonStr.trim());
    } catch (error) {
      // Fallback to a simple query
      return {
        queries: [
          {
            query: description,
            type: 'web',
            maxResults: 10,
          },
        ],
      };
    }
  }

  /**
   * Execute a search query
   */
  private async executeSearch(query: SearchQuery): Promise<SearchResult[]> {
    try {
      switch (query.type) {
        case 'web':
          return await this.webSearch(query);
        case 'local':
          return await this.localSearch(query);
        case 'api':
          return await this.apiSearch(query);
        default:
          return await this.webSearch(query);
      }
    } catch (error: any) {
      logger.error('Search failed', { query, error: error.message });
      return [];
    }
  }

  /**
   * Web search using Serper API (or mock)
   */
  private async webSearch(query: SearchQuery): Promise<SearchResult[]> {
    if (!config.externalApis.serperApiKey) {
      // Return mock results for development
      logger.warn('No Serper API key configured, returning mock results');
      return this.getMockWebResults(query.query);
    }

    try {
      const response = await axios.post(
        'https://google.serper.dev/search',
        {
          q: query.query,
          num: query.maxResults || 10,
        },
        {
          headers: {
            'X-API-KEY': config.externalApis.serperApiKey,
            'Content-Type': 'application/json',
          },
        }
      );

      const organic = response.data.organic || [];
      
      return organic.map((result: any, index: number) => ({
        title: result.title,
        description: result.snippet,
        url: result.link,
        source: 'web',
        relevanceScore: 1 - index * 0.1,
        data: result,
      }));
    } catch (error: any) {
      logger.error('Serper API error', { error: error.message });
      return this.getMockWebResults(query.query);
    }
  }

  /**
   * Local database search (placeholder)
   */
  private async localSearch(query: SearchQuery): Promise<SearchResult[]> {
    // Implement local database search logic here
    logger.info('Local search', { query: query.query });
    return [];
  }

  /**
   * API search (placeholder for external APIs)
   */
  private async apiSearch(query: SearchQuery): Promise<SearchResult[]> {
    // Implement external API search logic here
    logger.info('API search', { query: query.query });
    return [];
  }

  /**
   * Mock web results for development
   */
  private getMockWebResults(query: string): SearchResult[] {
    return [
      {
        title: `Result 1 for "${query}"`,
        description: `This is a mock search result for the query: ${query}. In production, this would be real web search data.`,
        url: 'https://example.com/result1',
        source: 'web (mock)',
        relevanceScore: 0.95,
        data: { mock: true },
      },
      {
        title: `Result 2 for "${query}"`,
        description: `Another mock result containing relevant information about ${query}.`,
        url: 'https://example.com/result2',
        source: 'web (mock)',
        relevanceScore: 0.85,
        data: { mock: true },
      },
      {
        title: `Result 3 for "${query}"`,
        description: `Additional information and details related to ${query}.`,
        url: 'https://example.com/result3',
        source: 'web (mock)',
        relevanceScore: 0.75,
        data: { mock: true },
      },
    ];
  }

  /**
   * Use ASI-1 to rank and filter results
   */
  private async rankResults(
    results: SearchResult[],
    expectedOutput: string
  ): Promise<SearchResult[]> {
    if (results.length === 0) return [];

    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are a search result ranking assistant. Rank the given search results by relevance to the expected output.

Output JSON format:
{
  "rankedIndices": [0, 2, 1],  // Indices in order of relevance
  "relevanceScores": [0.95, 0.8, 0.7]  // Corresponding relevance scores
}`,
        },
        {
          role: 'user',
          content: `Expected output: ${expectedOutput}

Search results:
${results.map((r, i) => `[${i}] ${r.title}: ${r.description}`).join('\n')}

Rank these results by relevance.`,
        },
      ],
      temperature: 0.2,
    });

    try {
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      const ranking = JSON.parse(jsonStr.trim());

      return ranking.rankedIndices.map((idx: number, i: number) => ({
        ...results[idx],
        relevanceScore: ranking.relevanceScores[i] || 0.5,
      }));
    } catch (error) {
      // Return results as-is if ranking fails
      return results;
    }
  }
}

// Export singleton
export const searchAgent = new SearchAgent();
