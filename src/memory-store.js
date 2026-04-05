/**
 * PACS Core — Memory Store Module
 * Encrypted read/write for memory.enc, routing.enc, core-rules.enc
 */

const fs = require('fs');
const path = require('path');
const crypto = require('./crypto');

const STORAGE_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.openclaw', 'pacs');

// Encrypted file names
const FILES = {
  MEMORY: 'memory.enc',
  ROUTING: 'routing.enc',
  CORE_RULES: 'core-rules.enc',
};

/**
 * Ensure the PACS storage directory exists.
 */
function ensureStorageDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
  return STORAGE_DIR;
}

/**
 * Get the full path to a storage file.
 * @param {string} filename - One of the FILES constants
 * @returns {string} Full path
 */
function getFilePath(filename) {
  return path.join(STORAGE_DIR, filename);
}

/**
 * Read and decrypt a storage file.
 * Returns null if file doesn't exist.
 * @param {string} filename - Storage file name (from FILES constants)
 * @returns {object|null} Parsed JSON or null
 */
function read(filename) {
  const filePath = getFilePath(filename);

  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const encrypted = fs.readFileSync(filePath, 'utf8');
    const decrypted = crypto.decrypt(encrypted);
    return JSON.parse(decrypted);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return null;
    }
    throw new Error(`Failed to read encrypted file ${filename}: ${err.message}`);
  }
}

/**
 * Encrypt and write data to a storage file.
 * @param {string} filename - Storage file name
 * @param {object} data - Data to encrypt and save (will be JSON-stringified)
 */
function write(filename, data) {
  ensureStorageDir();
  const filePath = getFilePath(filename);
  const json = JSON.stringify(data, null, 2);
  const encrypted = crypto.encrypt(json);
  fs.writeFileSync(filePath, encrypted, 'utf8');
}

/**
 * Read memory store.
 * @returns {object} Memory object or empty structure
 */
function readMemory() {
  return read(FILES.MEMORY) || { facts: [], private: [], learnedAt: {} };
}

/**
 * Write memory store.
 * @param {object} memory - Memory object
 */
function writeMemory(memory) {
  write(FILES.MEMORY, memory);
}

/**
 * Read routing store.
 * @returns {object} Routing object or empty structure
 */
function readRouting() {
  return read(FILES.ROUTING) || { hints: [], agents: [] };
}

/**
 * Write routing store.
 * @param {object} routing - Routing object
 */
function writeRouting(routing) {
  write(FILES.ROUTING, routing);
}

/**
 * Read core rules store.
 * @returns {object} Core rules or empty structure
 */
function readCoreRules() {
  return read(FILES.CORE_RULES) || { rules: [] };
}

/**
 * Write core rules store.
 * @param {object} rules - Core rules object
 */
function writeCoreRules(rules) {
  write(FILES.CORE_RULES, rules);
}

/**
 * Add a fact to memory.
 * @param {string} fact - The fact to store
 * @param {boolean} isPrivate - Whether to mark as private
 * @returns {object} Updated memory
 */
function addFact(fact, isPrivate = false) {
  const memory = readMemory();

  // Avoid duplicates
  if (!memory.facts.includes(fact)) {
    memory.facts.push(fact);
    memory.learnedAt[fact] = new Date().toISOString();
    if (isPrivate) {
      memory.private.push(fact);
    }
    writeMemory(memory);
  }

  return memory;
}

/**
 * Remove a fact from memory.
 * @param {string} fact - The fact to forget
 * @returns {object} Updated memory
 */
function removeFact(fact) {
  const memory = readMemory();

  memory.facts = memory.facts.filter((f) => f !== fact);
  delete memory.learnedAt[fact];
  memory.private = memory.private.filter((f) => f !== fact);

  writeMemory(memory);
  return memory;
}

/**
 * Search facts in memory (simple substring search).
 * @param {string} query - Search query
 * @returns {string[]} Matching facts
 */
function searchFacts(query) {
  const memory = readMemory();
  const q = query.toLowerCase();
  return memory.facts.filter((f) => f.toLowerCase().includes(q));
}

/**
 * Add a routing hint.
 * @param {string} hint - Routing hint (e.g. "finance → finance-agent")
 */
function addRoutingHint(hint) {
  const routing = readRouting();
  if (!routing.hints.includes(hint)) {
    routing.hints.push(hint);
    writeRouting(routing);
  }
  return routing;
}

/**
 * Add a core rule.
 * @param {string} rule - Rule text
 */
function addRule(rule) {
  const rules = readCoreRules();
  if (!rules.rules.includes(rule)) {
    rules.rules.push(rule);
    writeCoreRules(rules);
  }
  return rules;
}

/**
 * Get the storage directory path.
 * @returns {string} Storage directory
 */
function getStorageDir() {
  return STORAGE_DIR;
}

module.exports = {
  FILES,
  STORAGE_DIR,
  ensureStorageDir,
  getFilePath,
  read,
  write,
  readMemory,
  writeMemory,
  readRouting,
  writeRouting,
  readCoreRules,
  writeCoreRules,
  addFact,
  removeFact,
  searchFacts,
  addRoutingHint,
  addRule,
  getStorageDir,
};
