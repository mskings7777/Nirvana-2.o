import { BaseAgent, AgentContext, AgentResult } from './base.agent.js';
import { asi1Service } from '../services/asi1.service.js';
import { logger } from '../utils/logger.js';

export interface ComparisonItem {
  id: string;
  name: string;
  attributes: Record<string, any>;
  source?: string;
}

export interface ComparisonCriteria {
  name: string;
  weight: number;
  type: 'numeric' | 'boolean' | 'categorical' | 'text';
  preference?: 'higher' | 'lower' | 'specific';
  targetValue?: any;
}

export interface RankedItem {
  item: ComparisonItem;
  score: number;
  rank: number;
  reasoning: string;
  strengths: string[];
  weaknesses: string[];
}

/**
 * Comparison Agent
 * Analyzes and compares multiple options, ranks them based on criteria
 */
export class ComparisonAgent extends BaseAgent {
  readonly type = 'comparison' as const;
  readonly name = 'Comparison Agent';
  readonly description = 'Analyzes and compares multiple options, providing rankings and recommendations';

  async execute(context: AgentContext): Promise<AgentResult> {
    return this.executeWithLogging(context, 'compare', async () => {
      const step = context.input.step;
      const dependencyResults = context.input.dependencyResults || [];

      // Extract items to compare from dependency results (typically from search)
      const items = this.extractComparisonItems(dependencyResults);
      
      if (items.length === 0) {
        return {
          message: 'No items to compare',
          rankedItems: [],
          recommendation: null,
        };
      }

      // Use ASI-1 to determine comparison criteria
      const criteria = await this.determineCriteria(step.description, items);

      // Perform comparison using ASI-1 reasoning
      const rankedItems = await this.compareItems(items, criteria, step.expectedOutput);

      // Generate recommendation
      const recommendation = await this.generateRecommendation(rankedItems, step.expectedOutput);

      return {
        items: items.length,
        criteria,
        rankedItems,
        recommendation,
        topChoice: rankedItems[0] || null,
      };
    });
  }

  /**
   * Extract comparison items from previous step results
   */
  private extractComparisonItems(dependencyResults: any[]): ComparisonItem[] {
    const items: ComparisonItem[] = [];

    for (const result of dependencyResults) {
      if (!result) continue;

      // Handle search results
      if (result.results && Array.isArray(result.results)) {
        for (const searchResult of result.results) {
          items.push({
            id: `item_${items.length + 1}`,
            name: searchResult.title || searchResult.name || `Item ${items.length + 1}`,
            attributes: {
              description: searchResult.description,
              url: searchResult.url,
              relevanceScore: searchResult.relevanceScore,
              ...searchResult.data,
            },
            source: searchResult.source,
          });
        }
      }

      // Handle direct item arrays
      if (Array.isArray(result)) {
        for (const item of result) {
          if (item.name || item.title) {
            items.push({
              id: item.id || `item_${items.length + 1}`,
              name: item.name || item.title,
              attributes: item,
              source: item.source,
            });
          }
        }
      }
    }

    return items;
  }

  /**
   * Use ASI-1 to determine comparison criteria
   */
  private async determineCriteria(
    taskDescription: string,
    items: ComparisonItem[]
  ): Promise<ComparisonCriteria[]> {
    const sampleItem = items[0];
    const availableAttributes = Object.keys(sampleItem?.attributes || {});

    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are a comparison criteria expert. Based on the task and available data, determine the best criteria for comparison.

Output JSON format:
{
  "criteria": [
    {
      "name": "criterion name",
      "weight": 0.3,
      "type": "numeric|boolean|categorical|text",
      "preference": "higher|lower|specific",
      "targetValue": null
    }
  ]
}

Weights should sum to 1.0.`,
        },
        {
          role: 'user',
          content: `Task: ${taskDescription}

Available attributes in items: ${availableAttributes.join(', ')}

Sample item:
${JSON.stringify(sampleItem, null, 2)}

Determine the best criteria for comparing these items.`,
        },
      ],
      temperature: 0.3,
    });

    try {
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      const result = JSON.parse(jsonStr.trim());
      return result.criteria;
    } catch (error) {
      // Default criteria
      return [
        { name: 'relevance', weight: 0.5, type: 'numeric', preference: 'higher' },
        { name: 'quality', weight: 0.3, type: 'numeric', preference: 'higher' },
        { name: 'value', weight: 0.2, type: 'numeric', preference: 'higher' },
      ];
    }
  }

  /**
   * Compare items using ASI-1 reasoning
   */
  private async compareItems(
    items: ComparisonItem[],
    criteria: ComparisonCriteria[],
    expectedOutput: string
  ): Promise<RankedItem[]> {
    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are an expert analyst. Compare the given items based on the criteria and provide rankings.

Output JSON format:
{
  "rankings": [
    {
      "itemId": "item_1",
      "score": 0.85,
      "reasoning": "Why this item ranks here",
      "strengths": ["strength 1", "strength 2"],
      "weaknesses": ["weakness 1"]
    }
  ]
}

Rankings should be in order from best to worst.`,
        },
        {
          role: 'user',
          content: `Expected outcome: ${expectedOutput}

Comparison criteria:
${criteria.map(c => `- ${c.name} (weight: ${c.weight}, preference: ${c.preference || 'higher'})`).join('\n')}

Items to compare:
${items.map(item => `
[${item.id}] ${item.name}
${JSON.stringify(item.attributes, null, 2)}
`).join('\n---\n')}

Compare these items and provide rankings.`,
        },
      ],
      temperature: 0.4,
    });

    try {
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      const result = JSON.parse(jsonStr.trim());

      return result.rankings.map((r: any, index: number) => {
        const item = items.find(i => i.id === r.itemId) || items[index];
        return {
          item,
          score: r.score,
          rank: index + 1,
          reasoning: r.reasoning,
          strengths: r.strengths || [],
          weaknesses: r.weaknesses || [],
        };
      });
    } catch (error) {
      logger.error('Failed to parse comparison results', { error });
      // Return items with default ranking
      return items.map((item, index) => ({
        item,
        score: 1 - index * 0.1,
        rank: index + 1,
        reasoning: 'Default ranking based on order',
        strengths: [],
        weaknesses: [],
      }));
    }
  }

  /**
   * Generate a recommendation based on comparison results
   */
  private async generateRecommendation(
    rankedItems: RankedItem[],
    expectedOutput: string
  ): Promise<string> {
    if (rankedItems.length === 0) {
      return 'No items available for recommendation.';
    }

    const topItem = rankedItems[0];

    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: 'You are a helpful recommendation assistant. Provide a clear, concise recommendation based on the comparison results.',
        },
        {
          role: 'user',
          content: `Based on the comparison for: ${expectedOutput}

Top ranked item: ${topItem.item.name}
Score: ${topItem.score}
Reasoning: ${topItem.reasoning}
Strengths: ${topItem.strengths.join(', ')}
Weaknesses: ${topItem.weaknesses.join(', ')}

Other options:
${rankedItems.slice(1, 3).map(r => `- ${r.item.name} (score: ${r.score})`).join('\n')}

Provide a brief recommendation.`,
        },
      ],
      temperature: 0.7,
    });

    return response.choices[0]?.message?.content || `Recommended: ${topItem.item.name}`;
  }
}

// Export singleton
export const comparisonAgent = new ComparisonAgent();
