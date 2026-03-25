// Export all agents
export { BaseAgent, AgentContext, AgentResult, AgentLog, AgentType, AgentStatus } from './base.agent.js';
export { OrchestratorAgent, orchestratorAgent } from './orchestrator.agent.js';
export { SearchAgent, searchAgent, SearchQuery, SearchResult } from './search.agent.js';
export { ComparisonAgent, comparisonAgent, ComparisonItem, ComparisonCriteria, RankedItem } from './comparison.agent.js';
export { ActionAgent, actionAgent, ActionType, ActionRequest, ActionResponse } from './action.agent.js';

// Agent registry
import { orchestratorAgent } from './orchestrator.agent.js';
import { searchAgent } from './search.agent.js';
import { comparisonAgent } from './comparison.agent.js';
import { actionAgent } from './action.agent.js';

// Register all agents with orchestrator
orchestratorAgent.registerAgent(searchAgent);
orchestratorAgent.registerAgent(comparisonAgent);
orchestratorAgent.registerAgent(actionAgent);

export const agents = {
  orchestrator: orchestratorAgent,
  search: searchAgent,
  comparison: comparisonAgent,
  action: actionAgent,
};
