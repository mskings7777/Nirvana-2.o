import axios, { AxiosInstance } from 'axios';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export interface ASI1Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ASI1CompletionRequest {
  model?: string;
  messages: ASI1Message[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface ASI1CompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: ASI1Message;
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface TaskPlan {
  taskId: string;
  originalTask: string;
  steps: TaskStep[];
  estimatedTime: string;
  requiredAgents: string[];
}

export interface TaskStep {
  stepNumber: number;
  action: string;
  agent: 'search' | 'comparison' | 'action';
  description: string;
  dependencies: number[];
  expectedOutput: string;
}

/**
 * ASI-1 API Service
 * Core integration layer for ASI-1's reasoning capabilities
 */
export class ASI1Service {
  private client: AxiosInstance;
  private defaultModel = 'asi1-mini'; // ASI-1 model name

  constructor() {
    // Validate API key is configured
    if (!config.asi1.apiKey || config.asi1.apiKey === 'your_asi1_api_key_here') {
      logger.warn('ASI-1 API key not configured! Please set ASI1_API_KEY in .env');
    }

    this.client = axios.create({
      baseURL: config.asi1.endpoint,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.asi1.apiKey}`,
      },
      timeout: 120000, // 120 second timeout for complex reasoning
    });

    // Log requests and responses in development
    if (config.nodeEnv === 'development') {
      this.client.interceptors.request.use((req) => {
        logger.debug('ASI-1 API Request', {
          url: req.url,
          method: req.method,
          model: req.data?.model,
        });
        return req;
      });

      this.client.interceptors.response.use(
        (res) => {
          logger.debug('ASI-1 API Response', {
            status: res.status,
            model: res.data?.model,
          });
          return res;
        },
        (error) => {
          logger.error('ASI-1 API Error Response', {
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data,
            message: error.message,
          });
          return Promise.reject(error);
        }
      );
    }
  }

  /**
   * Send a completion request to ASI-1
   */
  async complete(request: ASI1CompletionRequest): Promise<ASI1CompletionResponse> {
    try {
      const requestBody = {
        model: request.model || this.defaultModel,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.max_tokens ?? 4096,
        stream: request.stream ?? false,
      };

      logger.info('Sending request to ASI-1', { 
        model: requestBody.model,
        messageCount: requestBody.messages.length 
      });

      const response = await this.client.post<ASI1CompletionResponse>(
        '/chat/completions',
        requestBody
      );

      logger.debug('ASI-1 API Response received', {
        id: response.data.id,
        usage: response.data.usage,
      });

      return response.data;
    } catch (error: any) {
      // Extract detailed error information
      const status = error.response?.status;
      const errorData = error.response?.data;
      const errorMessage = errorData?.error?.message || errorData?.message || error.message;

      logger.error('ASI-1 API Error', {
        status,
        errorMessage,
        errorData,
      });

      // Provide specific error messages based on status code
      if (status === 401) {
        throw new Error('ASI-1 API Error: Invalid API key. Please check your ASI1_API_KEY in .env file.');
      } else if (status === 403) {
        throw new Error('ASI-1 API Error: Access forbidden. Your API key may not have permission for this operation.');
      } else if (status === 404) {
        throw new Error(`ASI-1 API Error: Model "${request.model || this.defaultModel}" not found. Please check the model name.`);
      } else if (status === 429) {
        throw new Error('ASI-1 API Error: Rate limit exceeded. Please wait and try again.');
      } else if (status === 500) {
        throw new Error('ASI-1 API Error: Server error. The ASI-1 service is experiencing issues.');
      } else if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        throw new Error('ASI-1 API Error: Cannot connect to ASI-1 service. Please check your internet connection and API endpoint.');
      } else if (error.code === 'ETIMEDOUT' || error.message.includes('timeout')) {
        throw new Error('ASI-1 API Error: Request timed out. The AI is taking too long to respond.');
      }

      throw new Error(`ASI-1 API Error: ${errorMessage}`);
    }
  }

  /**
   * Break down a user task into structured steps using ASI-1 reasoning
   */
  async planTask(userTask: string, context?: string): Promise<TaskPlan> {
    const systemPrompt = `You are Nirvana's Task Planning Engine. Your role is to break down user tasks into structured, executable steps.

You have access to the following agents:
1. Search Agent (search) - Searches the web, databases, and APIs for information
2. Comparison Agent (comparison) - Analyzes and compares multiple options, ranks them
3. Action Agent (action) - Executes actions like sending emails, generating messages, making reservations, creating summaries, and general task completion

IMPORTANT: You MUST respond with valid JSON only. No other text.
IMPORTANT: Only use "search", "comparison", or "action" as agent values. Do NOT use "orchestrator".

Output format:
{
  "steps": [
    {
      "stepNumber": 1,
      "action": "Brief action name",
      "agent": "search|comparison|action",
      "description": "Detailed description of what this step does",
      "dependencies": [], // Array of step numbers this depends on
      "expectedOutput": "What this step should produce"
    }
  ],
  "estimatedTime": "e.g., 5-10 minutes",
  "requiredAgents": ["search", "comparison"]
}`;

    const userPrompt = `Break down this task into executable steps:

Task: ${userTask}
${context ? `\nAdditional Context: ${context}` : ''}

Analyze the task and create a structured plan with clear steps. Consider:
1. What information needs to be gathered?
2. What comparisons or analysis is needed?
3. What actions need to be taken?
4. What is the logical order of operations?`;

    const response = await this.complete({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3, // Lower temperature for more consistent planning
    });

    const content = response.choices[0]?.message?.content || '';
    
    try {
      // Extract JSON from the response (handle potential markdown code blocks)
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || 
                        content.match(/```\n?([\s\S]*?)\n?```/) ||
                        [null, content];
      const jsonStr = jsonMatch[1] || content;
      const plan = JSON.parse(jsonStr.trim());

      return {
        taskId: `task_${Date.now()}`,
        originalTask: userTask,
        steps: plan.steps,
        estimatedTime: plan.estimatedTime,
        requiredAgents: plan.requiredAgents,
      };
    } catch (parseError) {
      logger.error('Failed to parse task plan', { content, error: parseError });
      throw new Error('Failed to parse task plan from ASI-1 response');
    }
  }

  /**
   * Get reasoning for a specific decision
   */
  async reason(
    question: string,
    context: string,
    options?: string[]
  ): Promise<{ reasoning: string; conclusion: string; confidence: number }> {
    const systemPrompt = `You are Nirvana's Reasoning Engine. Analyze the given information and provide clear, logical reasoning.

IMPORTANT: Respond with valid JSON only.

Output format:
{
  "reasoning": "Step-by-step logical analysis",
  "conclusion": "Final conclusion or recommendation",
  "confidence": 0.85 // Confidence score between 0 and 1
}`;

    const userPrompt = `Question: ${question}

Context:
${context}

${options ? `Available Options:\n${options.map((o, i) => `${i + 1}. ${o}`).join('\n')}` : ''}

Provide your reasoning and conclusion.`;

    const response = await this.complete({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
    });

    const content = response.choices[0]?.message?.content || '';
    
    try {
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      return JSON.parse(jsonStr.trim());
    } catch (parseError) {
      logger.error('Failed to parse reasoning response', { content });
      return {
        reasoning: content,
        conclusion: 'Unable to parse structured response',
        confidence: 0.5,
      };
    }
  }

  /**
   * Generate a natural language response for the user
   */
  async generateResponse(
    taskSummary: string,
    results: any[],
    userQuery: string
  ): Promise<string> {
    const systemPrompt = `You are Nirvana, a helpful AI assistant. Summarize task results in a clear, friendly, and actionable way for the user.

Be concise but thorough. Highlight key findings and recommendations.`;

    const userPrompt = `Original User Request: ${userQuery}

Task Summary: ${taskSummary}

Results:
${JSON.stringify(results, null, 2)}

Provide a helpful summary for the user.`;

    const response = await this.complete({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
    });

    return response.choices[0]?.message?.content || 'Task completed successfully.';
  }
}

// Singleton instance
export const asi1Service = new ASI1Service();
