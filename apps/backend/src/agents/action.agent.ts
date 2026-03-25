import { BaseAgent, AgentContext, AgentResult } from './base.agent.js';
import { asi1Service } from '../services/asi1.service.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export type ActionType = 'email' | 'message' | 'notification' | 'api_call' | 'generate_content';

export interface ActionRequest {
  type: ActionType;
  recipient?: string;
  subject?: string;
  content?: string;
  template?: string;
  data?: Record<string, any>;
}

export interface ActionResponse {
  type: ActionType;
  success: boolean;
  output: any;
  preview?: string;
  simulatedOnly: boolean;
}

/**
 * Action Agent
 * Executes actions like sending emails, generating messages, making reservations
 */
export class ActionAgent extends BaseAgent {
  readonly type = 'action' as const;
  readonly name = 'Action Agent';
  readonly description = 'Executes actions like sending emails, generating messages, and performing tasks';

  async execute(context: AgentContext): Promise<AgentResult> {
    return this.executeWithLogging(context, 'execute_action', async () => {
      const step = context.input.step;
      const dependencyResults = context.input.dependencyResults || [];

      // Use ASI-1 to determine what action to take
      const actionPlan = await this.planAction(step, dependencyResults);

      // Execute the action(s)
      const results: ActionResponse[] = [];

      for (const action of actionPlan.actions) {
        const result = await this.executeAction(action, context);
        results.push(result);
      }

      return {
        actions: results,
        summary: actionPlan.summary,
        allSuccessful: results.every(r => r.success),
      };
    });
  }

  /**
   * Use ASI-1 to plan what actions to take
   */
  private async planAction(
    step: any,
    dependencyResults: any[]
  ): Promise<{ actions: ActionRequest[]; summary: string }> {
    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are an action planning assistant. Based on the task step and previous results, determine what actions need to be taken.

Available action types:
- email: Send an email
- message: Generate a message (WhatsApp, SMS, etc.)
- notification: Create a notification
- api_call: Make an API call
- generate_content: Generate content (report, summary, etc.)

Output JSON format:
{
  "actions": [
    {
      "type": "email|message|notification|api_call|generate_content",
      "recipient": "optional recipient",
      "subject": "optional subject",
      "content": "content or null if needs generation",
      "template": "optional template name",
      "data": {}
    }
  ],
  "summary": "Brief summary of planned actions"
}`,
        },
        {
          role: 'user',
          content: `Task step: ${step.description}
Expected output: ${step.expectedOutput}

Previous results:
${JSON.stringify(dependencyResults, null, 2)}

Plan the necessary actions.`,
        },
      ],
      temperature: 0.4,
    });

    try {
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || [null, content];
      const jsonStr = jsonMatch[1] || content;
      return JSON.parse(jsonStr.trim());
    } catch (error) {
      // Default action: generate content
      return {
        actions: [
          {
            type: 'generate_content',
            data: { step, dependencyResults },
          },
        ],
        summary: 'Generating content based on task requirements',
      };
    }
  }

  /**
   * Execute a specific action
   */
  private async executeAction(
    action: ActionRequest,
    context: AgentContext
  ): Promise<ActionResponse> {
    switch (action.type) {
      case 'email':
        return this.sendEmail(action);
      case 'message':
        return this.generateMessage(action);
      case 'notification':
        return this.createNotification(action);
      case 'api_call':
        return this.makeApiCall(action);
      case 'generate_content':
        return this.generateContent(action, context);
      default:
        return {
          type: action.type,
          success: false,
          output: null,
          simulatedOnly: true,
        };
    }
  }

  /**
   * Send an email (simulated or real)
   */
  private async sendEmail(action: ActionRequest): Promise<ActionResponse> {
    // Generate email content using ASI-1 if not provided
    let emailContent = action.content;
    
    if (!emailContent && action.data) {
      const response = await asi1Service.complete({
        messages: [
          {
            role: 'system',
            content: 'You are an email writing assistant. Write a professional, clear, and friendly email.',
          },
          {
            role: 'user',
            content: `Write an email with the following details:
Subject: ${action.subject || 'Inquiry'}
Recipient context: ${action.recipient || 'Unknown'}
Purpose: ${JSON.stringify(action.data)}`,
          },
        ],
        temperature: 0.7,
      });
      emailContent = response.choices[0]?.message?.content || '';
    }

    // In production, integrate with email API (SendGrid, SES, etc.)
    const isSimulated = !config.externalApis.emailApiKey;

    if (isSimulated) {
      logger.info('Email simulated (no API key configured)', {
        to: action.recipient,
        subject: action.subject,
      });
    }

    return {
      type: 'email',
      success: true,
      output: {
        to: action.recipient,
        subject: action.subject,
        body: emailContent,
        sentAt: new Date().toISOString(),
      },
      preview: emailContent,
      simulatedOnly: isSimulated,
    };
  }

  /**
   * Generate a message (WhatsApp, SMS, etc.)
   */
  private async generateMessage(action: ActionRequest): Promise<ActionResponse> {
    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: 'You are a message writing assistant. Write concise, friendly messages suitable for instant messaging.',
        },
        {
          role: 'user',
          content: `Generate a message for:
Recipient: ${action.recipient || 'Unknown'}
Context: ${JSON.stringify(action.data || {})}
Template: ${action.template || 'general'}`,
        },
      ],
      temperature: 0.7,
    });

    const messageContent = response.choices[0]?.message?.content || '';

    return {
      type: 'message',
      success: true,
      output: {
        to: action.recipient,
        message: messageContent,
        generatedAt: new Date().toISOString(),
      },
      preview: messageContent,
      simulatedOnly: true, // Always simulated for now
    };
  }

  /**
   * Create a notification
   */
  private async createNotification(action: ActionRequest): Promise<ActionResponse> {
    const notification = {
      title: action.subject || 'Nirvana Notification',
      body: action.content || 'Task completed',
      data: action.data,
      createdAt: new Date().toISOString(),
    };

    // Store notification in shared memory for frontend
    return {
      type: 'notification',
      success: true,
      output: notification,
      preview: `${notification.title}: ${notification.body}`,
      simulatedOnly: false,
    };
  }

  /**
   * Make an external API call
   */
  private async makeApiCall(action: ActionRequest): Promise<ActionResponse> {
    // This would integrate with external APIs
    logger.info('API call requested', { data: action.data });

    return {
      type: 'api_call',
      success: true,
      output: {
        message: 'API call would be made here',
        data: action.data,
      },
      simulatedOnly: true,
    };
  }

  /**
   * Generate content (reports, summaries, etc.)
   */
  private async generateContent(
    action: ActionRequest,
    context: AgentContext
  ): Promise<ActionResponse> {
    const previousResults = context.input.dependencyResults || [];

    const response = await asi1Service.complete({
      messages: [
        {
          role: 'system',
          content: `You are a content generation assistant. Create well-structured, informative content based on the provided data.`,
        },
        {
          role: 'user',
          content: `Generate content based on:

Task context: ${JSON.stringify(action.data || {})}

Previous results:
${JSON.stringify(previousResults, null, 2)}

Create a comprehensive, well-formatted output.`,
        },
      ],
      temperature: 0.7,
    });

    const generatedContent = response.choices[0]?.message?.content || '';

    return {
      type: 'generate_content',
      success: true,
      output: {
        content: generatedContent,
        generatedAt: new Date().toISOString(),
      },
      preview: generatedContent.substring(0, 200) + '...',
      simulatedOnly: false,
    };
  }
}

// Export singleton
export const actionAgent = new ActionAgent();
