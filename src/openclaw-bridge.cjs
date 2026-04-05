/**
 * PACS Core — OpenClaw Bridge Module (CJS wrapper)
 * Integrates PACS with the OpenClaw agent framework
 *
 * Modes:
 *   - "standalone": PACS runs independently, OpenClaw is just the UI
 *   - "integrated":  PACS and OpenClaw agents coexist, PACS gets first pick
 */

'use strict';

const { containsTrigger, detectLearnMode } = require('./trigger-parser.js');
const memoryStore = require('./memory-store.js');

/** @type {object|null} */
let _openClawConfig = null;

/** @type {object|null} OpenClaw agent API (when available) */
let _openClawAgents = null;

/**
 * PACS keywords / command prefixes that indicate a PACS query.
 * @type {string[]}
 */
const PACS_TRIGGERS = ['MERKE', 'SUCHE', 'LERNE', 'AGENT', 'ROUTING', 'REGELN', 'MEMORY'];

/**
 * Detect whether a user message is a PACS command or a general OpenClaw task.
 * @param {string} message
 * @returns {boolean}
 */
function isPACSQuery(message) {
  if (!message || typeof message !== 'string') return false;
  const upper = message.trim().toUpperCase();
  if (PACS_TRIGGERS.some((t) => upper.startsWith(t))) return true;
  if (containsTrigger(message)) return true;
  if (detectLearnMode(message)) return true;
  return false;
}

/**
 * Initialize PACS inside OpenClaw.
 * @param {object} openClawConfig - { pacs: { enabled, mode } }
 * @param {object} [openClawAgentApi] - Optional OpenClaw agent API for fallback
 */
function init(openClawConfig = {}, openClawAgentApi = null) {
  _openClawConfig = openClawConfig;
  _openClawAgents = openClawAgentApi;
  const pacsConfig = openClawConfig.pacs || {};
  const mode = pacsConfig.mode || 'integrated';
  const enabled = pacsConfig.enabled !== false;
  if (!enabled) {
    console.warn('[PACS Bridge] PACS is disabled in config.');
    return { ok: false, reason: 'disabled' };
  }
  console.log(`[PACS Bridge] Initialized in "${mode}" mode.`);
  return { ok: true, mode };
}

/**
 * Main entry — PACS processes the user message, routes to agents, returns response.
 * @param {string} userMessage
 * @returns {Promise<object>} { response, routedTo, fallback }
 */
async function query(userMessage) {
  if (!isPACSQuery(userMessage)) {
    return fallbackToOpenClawAgents(userMessage);
  }

  const mode = (_openClawConfig?.pacs?.mode) || 'integrated';

  try {
    const upper = userMessage.trim().toUpperCase();

    // --- MERKE / learn a fact ---
    if (upper.startsWith('MERKE') || upper.startsWith('LERNE')) {
      const fact = userMessage
        .replace(/^(MERKE|LERNE)\s*/i, '')
        .trim();
      if (fact) {
        memoryStore.addFact(fact);
        return { response: `✓ Merke: ${fact}`, routedTo: 'PACS-memory', fallback: false };
      }
    }

    // --- SUCHE / search memory ---
    if (upper.startsWith('SUCHE')) {
      const q = userMessage.replace(/^(SUCHE|SUCH)\s*/i, '').trim();
      const results = memoryStore.searchFacts(q);
      if (results.length === 0) {
        return { response: `Keine Ergebnisse für "${q}".`, routedTo: 'PACS-memory', fallback: false };
      }
      return {
        response: `Gefunden:\n${results.map((r, i) => `${i + 1}. ${r}`).join('\n')}`,
        routedTo: 'PACS-memory',
        fallback: false,
      };
    }

    // --- AGENT commands (basic) ---
    if (upper.startsWith('AGENT')) {
      return handleAgentCommand(userMessage);
    }

    // --- Learn mode ---
    if (detectLearnMode(userMessage)) {
      return handleLearnModeCommand(userMessage);
    }

    return {
      response: 'PACS verstanden, aber keine passende Aktion gefunden.',
      routedTo: null,
      fallback: false,
    };
  } catch (err) {
    console.error('[PACS Bridge] query error:', err);
    return { response: `Fehler: ${err.message}`, routedTo: null, fallback: false };
  }
}

/**
 * Fallback: delegate to OpenClaw's built-in agents when PACS has no match.
 * @param {string} message
 * @returns {Promise<object>}
 */
async function fallbackToOpenClawAgents(message) {
  if (!_openClawAgents) {
    return {
      response: 'Kein OpenClaw-Agent verfügbar (Bridge nicht mit OpenClaw-API verbunden).',
      routedTo: null,
      fallback: true,
    };
  }
  try {
    const result = await _openClawAgents.dispatch(message);
    return {
      response: result.response || result,
      routedTo: result.agent || 'openclaw-default',
      fallback: true,
    };
  } catch (err) {
    return { response: `OpenClaw-Fallback fehlgeschlagen: ${err.message}`, routedTo: null, fallback: true };
  }
}

async function handleAgentCommand(message) {
  const upper = message.trim().toUpperCase();
  const AgentRegistry = (await import('./agent-registry.js')).default;

  if (upper === 'AGENT LIST' || upper === 'AGENT LISTE') {
    const agents = AgentRegistry.listAgents();
    if (agents.length === 0) {
      return { response: 'Keine Agenten registriert.', routedTo: 'PACS-registry', fallback: false };
    }
    const lines = agents.map((a) => `• ${a.name} (${a.domain}) — ${a.status}`);
    return { response: `Agenten:\n${lines.join('\n')}`, routedTo: 'PACS-registry', fallback: false };
  }

  const addMatch = message.match(/^AGENT\s+ADD\s+(\w+)\s*(.*)/i);
  if (addMatch) {
    const [, name, rest] = addMatch;
    const agent = AgentRegistry.registerAgent(name, { domain: 'custom', description: rest.trim() });
    return { response: `✓ Agent "${name}" registriert.`, routedTo: 'PACS-registry', fallback: false };
  }

  const removeMatch = message.match(/^AGENT\s+REMOVE\s+(\w+)/i);
  if (removeMatch) {
    const removed = AgentRegistry.removeAgent(removeMatch[1]);
    return {
      response: removed ? `✓ Agent "${removeMatch[1]}" entfernt.` : `Agent "${removeMatch[1]}" nicht gefunden.`,
      routedTo: 'PACS-registry',
      fallback: false,
    };
  }

  return {
    response: 'Unbekannter AGENT-Befehl. Verfügbar: AGENT LIST, AGENT ADD <name>, AGENT REMOVE <name>',
    routedTo: 'PACS-registry',
    fallback: false,
  };
}

async function handleLearnModeCommand(message) {
  const LearnMode = (await import('./learn-mode.js')).default;
  const upper = message.trim().toUpperCase();

  if (upper.includes('GET') || upper === 'LERNE MODUS') {
    return { response: `Learn-Mode: ${LearnMode.getLearnMode()}`, routedTo: 'PACS-learn-mode', fallback: false };
  }

  const setMatch = message.match(/SET\s+(SAFE|EXPLICIT|AUTO)/i);
  if (setMatch) {
    const newMode = setMatch[1].toLowerCase();
    LearnMode.setLearnMode(newMode);
    return { response: `✓ Learn-Mode gesetzt auf: ${newMode}`, routedTo: 'PACS-learn-mode', fallback: false };
  }

  return {
    response: 'Unbekannter LERNE-Befehl. Nutze: LERNE MODUS GET oder LERNE MODUS SET <safe|explicit|auto>',
    routedTo: 'PACS-learn-mode',
    fallback: false,
  };
}

function status() {
  return {
    initialized: _openClawConfig !== null,
    mode: _openClawConfig?.pacs?.mode || 'integrated',
    enabled: _openClawConfig?.pacs?.enabled !== false,
    openClawConnected: _openClawAgents !== null,
  };
}

module.exports = { init, query, isPACSQuery, fallbackToOpenClawAgents, status };
