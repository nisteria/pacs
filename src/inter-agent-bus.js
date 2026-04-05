/**
 * PACS Core — Inter-Agent Bus Module
 * Message passing between agents with encrypted persistence
 */

import crypto from './crypto.js';
import memoryStore from './memory-store.js';

const MESSAGES_FILE = 'messages.enc';

/**
 * Generate a short unique message ID.
 * @returns {string}
 */
function generateMsgId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Read messages store.
 * @returns {object}
 */
function readMessagesStore() {
  try {
    return memoryStore.read(MESSAGES_FILE) || { messages: [], pendingRequests: {} };
  } catch {
    return { messages: [], pendingRequests: {} };
  }
}

/**
 * Write messages store.
 * @param {object} store
 */
function writeMessagesStore(store) {
  memoryStore.write(MESSAGES_FILE, store);
}

/**
 * Send a message from one agent to another.
 * @param {string} fromAgent - Sender name
 * @param {string} toAgent - Recipient name (or '*' for broadcast)
 * @param {string|object} message - Message content
 * @returns {object} The stored message
 */
export function emit(fromAgent, toAgent, message) {
  const store = readMessagesStore();
  const msg = {
    id: generateMsgId(),
    from: fromAgent,
    to: toAgent,
    type: 'message',
    payload: typeof message === 'string' ? message : JSON.stringify(message),
    timestamp: new Date().toISOString(),
  };
  store.messages.push(msg);
  writeMessagesStore(store);
  return msg;
}

/**
 * Broadcast a message to all agents.
 * @param {string} fromAgent - Sender name
 * @param {string|object} message - Message content
 * @returns {object} The stored broadcast message
 */
export function broadcast(fromAgent, message) {
  return emit(fromAgent, '*', message);
}

/**
 * Send a request that expects a response.
 * Returns a promise that resolves with the response.
 * @param {string} fromAgent - Sender name
 * @param {string} toAgent - Recipient name
 * @param {string|object} question - Request payload
 * @param {number} [timeoutMs=30000] - Timeout in milliseconds
 * @returns {Promise<object>} Resolves to the response message
 */
export function request(fromAgent, toAgent, question, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const store = readMessagesStore();
    const requestId = generateMsgId();

    const msg = {
      id: requestId,
      from: fromAgent,
      to: toAgent,
      type: 'request',
      payload: typeof question === 'string' ? question : JSON.stringify(question),
      timestamp: new Date().toISOString(),
    };

    // Track pending request
    store.pendingRequests[requestId] = { resolve, reject, expires: Date.now() + timeoutMs };
    store.messages.push(msg);
    writeMessagesStore(store);

    // Timeout
    setTimeout(() => {
      const s = readMessagesStore();
      if (s.pendingRequests[requestId]) {
        delete s.pendingRequests[requestId];
        writeMessagesStore(s);
        reject(new Error(`Request timeout after ${timeoutMs}ms`));
      }
    }, timeoutMs);
  });
}

/**
 * Respond to a request.
 * @param {string} requestId - Original request ID
 * @param {string} fromAgent - Responder name
 * @param {string|object} response - Response payload
 * @returns {object|null} The response message or null if request not found
 */
export function respond(requestId, fromAgent, response) {
  const store = readMessagesStore();

  if (!store.pendingRequests[requestId]) {
    return null;
  }

  const msg = {
    id: generateMsgId(),
    from: fromAgent,
    to: store.messages.find((m) => m.id === requestId)?.from || 'unknown',
    type: 'response',
    inReplyTo: requestId,
    payload: typeof response === 'string' ? response : JSON.stringify(response),
    timestamp: new Date().toISOString(),
  };

  store.messages.push(msg);

  const pending = store.pendingRequests[requestId];
  pending.resolve(msg);
  delete store.pendingRequests[requestId];
  writeMessagesStore(store);

  return msg;
}

/**
 * Get messages for a specific agent.
 * @param {string} agentName
 * @param {object} [options] - { since, type, limit }
 * @returns {object[]}
 */
export function getMessages(agentName, options = {}) {
  const store = readMessagesStore();
  let msgs = store.messages.filter(
    (m) => m.to === agentName || m.to === '*' || m.from === agentName
  );

  if (options.since) {
    msgs = msgs.filter((m) => new Date(m.timestamp) >= new Date(options.since));
  }
  if (options.type) {
    msgs = msgs.filter((m) => m.type === options.type);
  }
  if (options.limit) {
    msgs = msgs.slice(-options.limit);
  }

  return msgs;
}

/**
 * Clear old messages (keep last N messages per agent pair).
 * @param {number} [keepLast=1000]
 */
export function pruneMessages(keepLast = 1000) {
  const store = readMessagesStore();
  store.messages = store.messages.slice(-keepLast);
  writeMessagesStore(store);
}

export default {
  emit,
  broadcast,
  request,
  respond,
  getMessages,
  pruneMessages,
};
