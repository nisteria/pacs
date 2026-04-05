/**
 * PACS Core — Agent Registry Module
 * Manages agent definitions with encrypted persistence
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from './crypto.js';
import memoryStore from './memory-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AGENTS_FILE = 'agents.enc';

/**
 * Generate a short unique ID.
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Get the agents store path.
 * @returns {string}
 */
function getAgentsPath() {
  return memoryStore.getFilePath(AGENTS_FILE);
}

/**
 * Read all agents from encrypted store.
 * @returns {object} Agent store
 */
function readAgentsStore() {
  try {
    return memoryStore.read(AGENTS_FILE) || { agents: [] };
  } catch {
    return { agents: [] };
  }
}

/**
 * Write agents to encrypted store.
 * @param {object} store - { agents: [] }
 */
function writeAgentsStore(store) {
  memoryStore.write(AGENTS_FILE, store);
}

/**
 * Register a new agent or update an existing one.
 * @param {string} name - Unique agent name
 * @param {object} definition - Agent definition
 * @returns {object} Registered agent
 */
export function registerAgent(name, definition = {}) {
  const store = readAgentsStore();

  const now = new Date().toISOString();
  const existing = store.agents.find((a) => a.name === name);

  const agent = {
    id: existing ? existing.id : generateId(),
    name,
    domain: definition.domain || 'general',
    capabilities: definition.capabilities || [],
    status: definition.status || 'active',
    lastActive: now,
    createdAt: existing ? existing.createdAt : now,
    description: definition.description || '',
    metadata: definition.metadata || {},
  };

  // Replace or add
  store.agents = store.agents.filter((a) => a.name !== name);
  store.agents.push(agent);
  writeAgentsStore(store);

  return agent;
}

/**
 * Get an agent by name.
 * @param {string} name
 * @returns {object|null}
 */
export function getAgent(name) {
  const store = readAgentsStore();
  const agent = store.agents.find((a) => a.name === name);
  if (agent) {
    // Touch lastActive on access
    agent.lastActive = new Date().toISOString();
    writeAgentsStore(store);
  }
  return agent || null;
}

/**
 * List all agents, optionally filtered.
 * @param {object} [filter] - { status, domain }
 * @returns {object[]}
 */
export function listAgents(filter = {}) {
  const store = readAgentsStore();
  let agents = store.agents;

  if (filter.status) {
    agents = agents.filter((a) => a.status === filter.status);
  }
  if (filter.domain) {
    agents = agents.filter((a) => a.domain === filter.domain);
  }

  return agents;
}

/**
 * Remove an agent by name.
 * @param {string} name
 * @returns {boolean} True if removed
 */
export function removeAgent(name) {
  const store = readAgentsStore();
  const before = store.agents.length;
  store.agents = store.agents.filter((a) => a.name !== name);
  if (store.agents.length < before) {
    writeAgentsStore(store);
    return true;
  }
  return false;
}

/**
 * Update agent fields.
 * @param {string} name
 * @param {object} updates
 * @returns {object|null}
 */
export function updateAgent(name, updates) {
  const store = readAgentsStore();
  const idx = store.agents.findIndex((a) => a.name === name);
  if (idx === -1) return null;

  const agent = store.agents[idx];
  const allowed = ['domain', 'capabilities', 'status', 'description', 'metadata'];
  for (const key of allowed) {
    if (updates[key] !== undefined) {
      agent[key] = updates[key];
    }
  }
  agent.lastActive = new Date().toISOString();

  store.agents[idx] = agent;
  writeAgentsStore(store);
  return agent;
}

export default {
  registerAgent,
  getAgent,
  listAgents,
  removeAgent,
  updateAgent,
};
