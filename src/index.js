/**
 * PACS Core — Main Entry Point
 * Personal AI Control System
 */

const crypto = require('./crypto');
const memoryStore = require('./memory-store');
const triggerParser = require('./trigger-parser');

// Default export object
const pacs = {
  // Crypto utilities
  crypto: {
    encrypt: crypto.encrypt,
    decrypt: crypto.decrypt,
    generateKey: crypto.generateKey,
  },

  // Memory store
  memory: {
    read: memoryStore.readMemory,
    write: memoryStore.writeMemory,
    addFact: memoryStore.addFact,
    removeFact: memoryStore.removeFact,
    search: memoryStore.searchFacts,
  },

  // Routing store
  routing: {
    read: memoryStore.readRouting,
    write: memoryStore.writeRouting,
    addHint: memoryStore.addRoutingHint,
  },

  // Core rules
  rules: {
    read: memoryStore.readCoreRules,
    write: memoryStore.writeCoreRules,
    addRule: memoryStore.addRule,
  },

  // Trigger parsing
  triggers: {
    parse: triggerParser.parse,
    find: triggerParser.findTrigger,
    contains: triggerParser.containsTrigger,
    detectLearnMode: triggerParser.detectLearnMode,
    getHelp: triggerParser.getHelpText,
    getAll: triggerParser.getAllTriggers,
  },

  // Storage info
  getStorageDir: memoryStore.getStorageDir,
  FILES: memoryStore.FILES,
};

module.exports = pacs;
module.exports.AgentRegistry = require('./agent-registry.js').default;
module.exports.InterAgentBus = require('./inter-agent-bus.js').default;
module.exports.AgentCreator = require('./agent-creator.js').default;
module.exports.RoutingEngine = require('./routing-engine.js').default;
module.exports.LearningLoop = require('./learning-loop.js').default;
module.exports.LearnMode = require('./learn-mode.js').default;

// ES Module re-exports (for ESM consumers)
module.exports.AgentRegistryESM = () => import('./agent-registry.js');
module.exports.InterAgentBusESM = () => import('./inter-agent-bus.js');
module.exports.AgentCreatorESM = () => import('./agent-creator.js');
module.exports.RoutingEngineESM = () => import('./routing-engine.js');
module.exports.LearningLoopESM = () => import('./learning-loop.js');
module.exports.LearnModeESM = () => import('./learn-mode.js');

// OpenClaw Bridge
module.exports.OpenClawBridge = require('./openclaw-bridge.cjs');
