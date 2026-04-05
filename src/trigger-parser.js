/**
 * PACS Core — Trigger Parser Module
 * Parses plaintext trigger commands from triggers.json
 */

const fs = require('fs');
const path = require('path');

let triggersCache = null;

/**
 * Load triggers from triggers.json.
 * Cached after first load.
 * @returns {object} Parsed triggers.json
 */
function loadTriggers() {
  if (triggersCache) {
    return triggersCache;
  }

  const triggerPath = path.join(__dirname, 'triggers.json');

  if (!fs.existsSync(triggerPath)) {
    throw new Error(`triggers.json not found at ${triggerPath}`);
  }

  const raw = fs.readFileSync(triggerPath, 'utf8');
  triggersCache = JSON.parse(raw);
  return triggersCache;
}

/**
 * Get all trigger definitions.
 * @returns {object[]} Array of trigger objects
 */
function getAllTriggers() {
  return loadTriggers().triggers;
}

/**
 * Get learn mode configurations.
 * @returns {object} Learn modes
 */
function getLearnModes() {
  return loadTriggers().learnModes;
}

/**
 * Find a trigger by its ID or alias.
 * @param {string} input - The command string (e.g. "MERKE:", "LEARN:")
 * @returns {object|null} Trigger object or null
 */
function findTrigger(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.trim().toUpperCase().replace(/^:\s*/, '').replace(/:$/, '');
  const triggers = getAllTriggers();

  for (const trigger of triggers) {
    // Check main ID
    if (trigger.id.toUpperCase() === normalized) {
      return trigger;
    }
    // Check aliases
    for (const alias of trigger.aliases) {
      if (alias.toUpperCase() === normalized) {
        return trigger;
      }
    }
  }

  return null;
}

/**
 * Parse a trigger command from a message.
 * Extracts the trigger type and its payload.
 * @param {string} message - The full message text
 * @returns {object|null} { trigger: object, payload: string } or null
 */
function parse(message) {
  if (!message || typeof message !== 'string') {
    return null;
  }

  // Find which trigger matches the start of the message
  const triggers = getAllTriggers();
  const upperMessage = message.toUpperCase().trim();

  for (const trigger of triggers) {
    const ids = [trigger.id, ...trigger.aliases].map((id) => id.toUpperCase());

    for (const id of ids) {
      // Match "ID:" or "ID: " or "ID " at the start
      const escapedId = id.replace(/[.+*?^${}()|[\]\\]/g, '\\$&');
      const patterns = [
        new RegExp(`^${escapedId}:?\\s*`),
        new RegExp(`^${escapedId}\\s+`),
      ];

      for (const pattern of patterns) {
        const match = upperMessage.match(pattern);
        if (match) {
          // Extract payload after the trigger
          const payload = message.slice(match[0].length).trim();
          return {
            trigger,
            payload,
            raw: message,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Check if a message contains any trigger command.
 * @param {string} message - The message to check
 * @returns {boolean}
 */
function containsTrigger(message) {
  return parse(message) !== null;
}

/**
 * Detect learn mode from a message.
 * @param {string} message - The message to check
 * @returns {string|null} 'auto', 'onDemand', or null
 */
function detectLearnMode(message) {
  if (!message) return null;

  const modes = getLearnModes();
  const upperMessage = message.toUpperCase();

  for (const [modeKey, mode] of Object.entries(modes)) {
    for (const keyword of mode.keywords) {
      if (upperMessage.includes(keyword.toUpperCase())) {
        return modeKey;
      }
    }
  }

  return null;
}

/**
 * Get a formatted help string for all triggers.
 * @returns {string} Formatted help text
 */
function getHelpText() {
  const triggers = getAllTriggers();
  const lines = ['📋 PACS Commands (Phase 1):', ''];

  for (const trigger of triggers) {
    const aliasList = trigger.aliases.slice(0, 2).join('/');
    const aliasStr = aliasList ? ` (${aliasList})` : '';
    lines.push(`  ${trigger.id}${aliasStr}: ${trigger.description}`);
    if (trigger.examples && trigger.examples.length > 0) {
      lines.push(`    → ${trigger.examples[0]}`);
    }
  }

  lines.push('');
  lines.push('Learn Modes:');
  for (const [key, mode] of Object.entries(getLearnModes())) {
    lines.push(`  ${mode.name}: ${mode.keywords[0]}`);
  }

  return lines.join('\n');
}

module.exports = {
  loadTriggers,
  getAllTriggers,
  getLearnModes,
  findTrigger,
  parse,
  containsTrigger,
  detectLearnMode,
  getHelpText,
};
