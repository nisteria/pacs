/**
 * PACS Core — Routing Engine
 * Routes incoming user tasks to the correct agent(s) with scoring
 */

import crypto from './crypto.js';
import memoryStore from './memory-store.js';
import agentRegistry from './agent-registry.js';

// Domain keyword maps for zero-config routing
const DOMAIN_KEYWORDS = {
  finance: ['finanzen', 'geld', 'budget', 'kosten', 'einnahmen', 'ausgaben', 'steuer', 'bank', 'investment', 'aktien', 'buchhaltung', 'rechnung', 'lohn', 'gehalt', 'finance', 'money', 'budget', 'cost', 'income', 'expense', 'tax', 'investment', 'stock', 'accounting', 'invoice', 'salary', ' payment'],
  code: ['code', 'programm', 'skript', 'entwickle', 'debug', 'api', 'frontend', 'backend', 'database', 'funktion', 'software', 'github', 'git', 'deploy', 'build', 'compile', 'node', 'javascript', 'python', 'rust', 'java', 'c++', 'sql', 'html', 'css', 'react', 'nextjs', 'vite', 'typescript'],
  social: ['social', 'instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'post', 'posting', 'content', 'marketing', 'kampagne', 'werbung', 'community', '粉丝', '粉丝', 'engagement', 'follower', ' viral'],
  assistant: ['hilf', 'help', 'organisiere', 'organize', 'plane', 'plan', 'todo', 'aufgabe', 'task', 'meeting', 'kalender', 'calendar', 'email', 'termin', 'reminder', 'erinnerung', 'todoist', 'notion'],
  research: ['recherche', 'research', 'suche', 'search', 'analyse', 'analysis', 'studie', 'study', 'wettbewerb', 'competition', 'benchmark', 'vergleich', 'compare', 'trends', 'markt', 'market'],
  health: ['gesundheit', 'health', 'fitness', 'sport', 'ernährung', 'diet', 'arbeit', 'work', 'stress', ' burnout', 'schlaf', 'sleep', 'meditation', 'yoga', 'arzt', 'doctor'],
  home: ['smart home', 'haus', 'home', 'iot', 'automation', 'heizung', 'heating', 'licht', 'light', 'kamera', 'camera', 'tür', 'door', 'alarmanlage', 'alarm'],
  travel: ['reise', 'travel', 'urlaub', 'vacation', 'flug', 'flight', 'hotel', 'booking', 'airbnb', 'restaurant', 'trip', 'planung', 'planning'],
};

const AGENT_ALIASES = {
  finance: ['finance', 'finance-agent', 'buchhaltung', 'accounting', 'finanzen-agent'],
  code: ['code', 'code-agent', 'coder', 'developer', 'dev-agent', 'entwickler'],
  social: ['social', 'social-agent', 'marketing', 'content', 'socialmedia', 'social-media'],
  assistant: ['assistant', 'assistent', 'haushalt', 'organizer', 'todo', 'tasks'],
  research: ['research', 'researcher', 'analyse', 'analyst', 'recherche'],
  health: ['health', 'fitness', 'gesundheit', 'wellness'],
  home: ['home', 'smarthome', 'iot', 'automation'],
  travel: ['travel', 'reise', 'trip', 'planner'],
};

// All-agent trigger patterns
const ALL_AGENTS_PATTERNS = [
  /alle\s+agenten/i,
  /all[ei]\s+agents/i,
  /every\s+agent/i,
  /alle\s*i/i,
  /^alle$/i,
  /^all$/i,
];

/**
 * Score how well an agent matches a user message.
 * @param {object} agent - Agent definition
 * @param {string} message - User message
 * @param {string[]} routingHints - Loaded routing hints
 * @returns {number} Score 0-1
 */
function scoreAgent(agent, message, routingHints = []) {
  const msg = message.toLowerCase();
  let score = 0;
  const domain = (agent.domain || '').toLowerCase();
  const capabilities = (agent.capabilities || []).map((c) => c.toLowerCase());
  const description = (agent.description || '').toLowerCase();

  // 1. Check routing hints (highest weight)
  for (const hint of routingHints) {
    const hintLower = hint.toLowerCase();
    // Hint format: "finance → finance-agent" or "finance" alone
    const [hintTopic, hintTarget] = hintLower.split('→').map((s) => s.trim());
    if (hintTarget && hintTarget.includes(agent.name.toLowerCase())) {
      if (msg.includes(hintTopic)) {
        score += 0.5;
      }
    } else if (hintLower.includes(agent.name.toLowerCase())) {
      // Direct name mention in hint
      score += 0.3;
    }
  }

  // 2. Domain keyword match
  const domainTerms = DOMAIN_KEYWORDS[domain] || [];
  for (const term of domainTerms) {
    if (msg.includes(term)) {
      score += 0.15;
    }
  }

  // 3. Capability match
  for (const cap of capabilities) {
    if (msg.includes(cap)) {
      score += 0.1;
    }
  }

  // 4. Description match
  for (const term of msg.split(/\s+/)) {
    if (term.length > 3 && description.includes(term)) {
      score += 0.05;
    }
  }

  // 5. Exact name/alias mention in message
  const agentTerms = [agent.name, ...(AGENT_ALIASES[domain] || [])];
  for (const term of agentTerms) {
    if (msg.includes(term.toLowerCase())) {
      score += 0.2;
    }
  }

  return Math.min(score, 1.0);
}

/**
 * Route a user message to the best matching agents.
 * @param {string} userMessage - The user's input
 * @returns {object} { task, plan: [{agent, mode, score}], confidence }
 */
export function route(userMessage) {
  if (!userMessage || typeof userMessage !== 'string') {
    return { task: userMessage || '', plan: [], confidence: 0 };
  }

  const routing = memoryStore.readRouting();
  const hints = routing.hints || [];
  const agents = agentRegistry.listAgents({ status: 'active' });

  // Handle "all agents" query
  if (ALL_AGENTS_PATTERNS.some((p) => p.test(userMessage))) {
    return {
      task: userMessage,
      plan: agents.map((a) => ({ agent: a.name, mode: 'parallel', score: 1 })),
      confidence: 1,
    };
  }

  // Handle "who handles X" query
  const whoMatches = userMessage.match(/wer\s+ist\s+(?:für|zuständig|der|die)\s+(.+?)\??$/i);
  if (whoMatches) {
    const topic = whoMatches[1].trim();
    const scores = agents.map((a) => ({
      agent: a.name,
      score: scoreAgent(a, topic, hints),
    }));
    scores.sort((a, b) => b.score - a.score);
    const best = scores[0];
    if (best && best.score > 0) {
      return {
        task: userMessage,
        plan: [{ agent: best.agent, mode: 'single', score: best.score }],
        confidence: best.score,
      };
    }
  }

  // Score all agents
  const scored = agents.map((a) => ({
    agent: a.name,
    score: scoreAgent(a, userMessage, hints),
  }));

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Filter to relevant agents (score > 0.05)
  const relevant = scored.filter((s) => s.score > 0.05);

  if (relevant.length === 0) {
    return { task: userMessage, plan: [], confidence: 0 };
  }

  const topScore = relevant[0].score;
  const confidence = topScore;

  return {
    task: userMessage,
    plan: relevant.map((s) => ({ agent: s.agent, mode: 'parallel', score: s.score })),
    confidence,
  };
}

/**
 * Route for parallel execution — agents that can work simultaneously.
 * @param {string} userMessage
 * @returns {object} { task, plan: [{agent, mode}], confidence }
 */
export function routeParallel(userMessage) {
  const result = route(userMessage);

  // Filter to agents with score >= 0.3 for parallel
  const parallelPlan = result.plan.filter((p) => p.score >= 0.3);

  return {
    task: result.task,
    plan: parallelPlan.length > 0
      ? parallelPlan.map((p) => ({ agent: p.agent, mode: 'parallel' }))
      : result.plan.slice(0, 1).map((p) => ({ agent: p.agent, mode: 'parallel' })),
    confidence: result.confidence,
  };
}

/**
 * Route for sequential execution — agents that must go in order.
 * @param {string} userMessage
 * @returns {object} { task, plan: [{agent, mode}], confidence }
 */
export function routeSequential(userMessage) {
  const result = route(userMessage);

  // For sequential, take top 3 agents ordered by score
  const sequentialPlan = result.plan.slice(0, 3);

  return {
    task: result.task,
    plan: sequentialPlan.map((p) => ({ agent: p.agent, mode: 'sequential' })),
    confidence: result.confidence,
  };
}

/**
 * Get the responsible agent(s) for a specific topic.
 * @param {string} topic
 * @returns {string[]} Agent names
 */
export function whoHandles(topic) {
  const result = route(topic);
  return result.plan.filter((p) => p.score > 0.1).map((p) => p.agent);
}

export default { route, routeParallel, routeSequential, whoHandles };
