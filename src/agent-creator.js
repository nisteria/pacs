/**
 * PACS Core — Agent Creator Module
 * Creates agents from natural language text or MD definitions
 */

import { registerAgent } from './agent-registry.js';
import triggerParser from './trigger-parser.js';

/**
 * Map of domain keywords to domain names.
 * @type {Record<string, string>}
 */
const DOMAIN_KEYWORDS = {
  finance: ['finanz', 'geld', 'budget', 'invest', 'kosten', 'rechnung', 'bank', 'steuer', 'bilanz', 'cashflow', 'buchhalt'],
  marketing: ['marketing', 'werbung', 'seo', 'social media', 'content', 'kampagne', 'crm', 'kunde', 'conversion'],
  dev: ['code', 'programmier', 'entwickl', 'api', 'database', 'backend', 'frontend', 'test', 'deploy', 'git'],
  design: ['design', 'ui', 'ux', 'grafik', 'logo', 'farbe', 'layout', 'figma'],
  hr: ['personal', 'mitarbeiter', 'recruit', 'lohn', 'urlaub', 'team'],
  legal: ['recht', 'vertrag', 'agb', 'dsgvo', 'gesetz', 'jurist'],
  operations: ['oper', 'prozess', 'workflow', 'automatis', 'integration'],
  strategy: ['strateg', 'vision', 'planning', 'roadmap', 'ziele'],
};

/**
 * Capability keywords mapping.
 * @type {Record<string, string[]>}
 */
const CAPABILITY_KEYWORDS = {
  research: ['recherchier', 'such', 'analysier', 'find'],
  writing: ['schreib', 'text', 'dokument', 'artikel', 'blog'],
  coding: ['code', 'programmier', 'implementier', 'entwickl'],
  analysis: ['analysier', 'auswert', 'bewert', 'pruef'],
  planning: ['plan', 'organisier', 'koordinier'],
  communication: ['kommunizier', 'schreib', 'antworte', 'pr\u00e4sentier'],
  automation: ['automatisier', 'skript', 'workflow'],
  data: ['daten', 'tabelle', 'statistik', 'csv', 'excel'],
};

/**
 * Extract domain from natural language text.
 * @param {string} text
 * @returns {string}
 */
function extractDomain(text) {
  const lower = text.toLowerCase();
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return domain;
    }
  }
  return 'general';
}

/**
 * Extract capabilities from natural language text.
 * @param {string} text
 * @returns {string[]}
 */
function extractCapabilities(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (const [cap, keywords] of Object.entries(CAPABILITY_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      found.push(cap);
    }
  }
  return found;
}

/**
 * Infer agent name from text.
 * @param {string} text
 * @returns {string}
 */
function inferName(text) {
  // Try to find "Agent name" or similar patterns
  const namePatterns = [
    /(?:agent[ey]?|bot|helfer)\s+(?:f[ü|u]r|named?|called?)\s+"?([^",\n.]+)"?/i,
    /(?:erstelle|kreiere|baue)\s+(?:einen|eine|ein)?\s*(?:agent|bot|helfer)\s*(?:f[ü|u]r|named?)?\s*"?([^",\n.]+)"?/i,
    /(?:finanz|marketing|dev|hr|legal)\s*(?:agent|bot|helfer)/i,
  ];

  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim().replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
    }
  }

  // Fall back to domain-based name
  const domain = extractDomain(text);
  return `${domain}-agent-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Create an agent from natural language text.
 * @param {string} text - e.g. "Erstelle einen Agenten für Finanzen"
 * @returns {object} The registered agent
 */
export function createFromText(text) {
  const domain = extractDomain(text);
  const capabilities = extractCapabilities(text);
  const name = inferName(text);

  // Check if trigger parser finds any intent
  const parsed = triggerParser.parse(text);

  const agent = registerAgent(name, {
    domain,
    capabilities,
    description: text.slice(0, 200),
    metadata: {
      source: 'text',
      originalText: text,
      parsedTrigger: parsed ? parsed.trigger.id : null,
    },
  });

  return agent;
}

/**
 * Parse a markdown agent definition and register it.
 * Supports a simple structured MD format:
 * ---
 * name: agent-name
 * domain: finance
 * status: active
 * ---
 * Optional description text here.
 * @param {string} mdContent
 * @returns {object} The registered agent
 */
export function createFromMD(mdContent) {
  // Split on --- frontmatter
  const fmMatch = mdContent.match(/^---\s*\n([\s\S]*?)\n---/);
  let metadata = {};
  let description = '';

  if (fmMatch) {
    // Parse frontmatter
    const fmLines = fmMatch[1].split('\n');
    for (const line of fmLines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const key = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).trim();
        metadata[key] = value;
      }
    }
    description = mdContent.slice(fmMatch[0].length).trim();
  } else {
    description = mdContent;
  }

  const name = metadata.name || inferName(description);

  const agent = registerAgent(name, {
    domain: metadata.domain || extractDomain(description),
    capabilities: metadata.capabilities
      ? metadata.capabilities.split(',').map((c) => c.trim())
      : extractCapabilities(description),
    status: metadata.status || 'active',
    description: description.slice(0, 500),
    metadata: {
      source: 'markdown',
      originalMD: mdContent,
      ...metadata,
    },
  });

  return agent;
}

export default {
  createFromText,
  createFromMD,
};
