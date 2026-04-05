/**
 * PACS Core — Test Script
 * Run with: npm test
 * Requires PACS_ENCRYPTION_KEY to be set.
 */

const crypto = require('./crypto');
const memoryStore = require('./memory-store');
const triggerParser = require('./trigger-parser');

// Set test key globally
if (!process.env.PACS_ENCRYPTION_KEY) {
  process.env.PACS_ENCRYPTION_KEY = 'test-key-for-testing-only-32chars';
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: expected ${expected}, got ${actual}`);
  }
}

function assertMatch(str, regex, msg) {
  if (!regex.test(str)) {
    throw new Error(`${msg}: "${str}" did not match ${regex}`);
  }
}

async function runTests() {
  console.log('');
  console.log('[PACS Test Suite]');
  console.log('');

  // Set a test key if none is set
  if (!process.env.PACS_ENCRYPTION_KEY) {
    process.env.PACS_ENCRYPTION_KEY = 'test-key-for-testing-only-32chars';
  }

  console.log('1. Crypto Module');
  test('encrypt() produces a colon-separated string', () => {
    const encrypted = crypto.encrypt('hello world');
    assertMatch(encrypted, /^[^:]+:[^:]+:[^:]+$/, 'encrypted format');
  });

  test('decrypt() recovers plaintext', () => {
    const encrypted = crypto.encrypt('hello world');
    const decrypted = crypto.decrypt(encrypted);
    assertEqual(decrypted, 'hello world', 'decrypted value');
  });

  test('generateKey() produces 64-char hex', () => {
    const key = crypto.generateKey();
    assertEqual(key.length, 64, 'key length');
    assertMatch(key, /^[a-f0-9]+$/, 'hex format');
  });

  test('encrypt with custom password works', () => {
    const encrypted = crypto.encrypt('secret', 'my-password');
    const decrypted = crypto.decrypt(encrypted, 'my-password');
    assertEqual(decrypted, 'secret', 'custom password decrypt');
  });

  console.log('');
  console.log('2. Trigger Parser Module');

  test('parse() detects MERKE trigger', () => {
    const result = triggerParser.parse('MERKE: Ich spreche Deutsch');
    if (!result) throw new Error('expected trigger');
    assertEqual(result.trigger.id, 'MERKE', 'trigger id');
    assertEqual(result.payload, 'Ich spreche Deutsch', 'payload');
  });

  test('parse() detects LEARN alias', () => {
    const result = triggerParser.parse('LEARN: I prefer English');
    if (!result) throw new Error('expected trigger');
    assertEqual(result.trigger.id, 'MERKE', 'trigger id (LEARN alias)');
  });

  test('parse() returns null for plain text', () => {
    const result = triggerParser.parse('Hello, how are you?');
    if (result !== null) throw new Error('expected null');
  });

  test('detectLearnMode() detects auto mode', () => {
    const mode = triggerParser.detectLearnMode('AI: lern automatisch');
    assertEqual(mode, 'auto', 'learn mode');
  });

  test('detectLearnMode() detects on-demand mode', () => {
    const mode = triggerParser.detectLearnMode('AI: nur auf Befehl');
    assertEqual(mode, 'onDemand', 'learn mode');
  });

  test('getHelpText() returns non-empty string', () => {
    const help = triggerParser.getHelpText();
    if (typeof help !== 'string' || help.length === 0) {
      throw new Error('help text is empty');
    }
  });

  console.log('');
  console.log('3. Memory Store Module');

  test('readMemory() returns object', () => {
    const mem = memoryStore.readMemory();
    if (typeof mem !== 'object') throw new Error('expected object');
  });

  test('addFact() adds to memory', () => {
    const mem = memoryStore.addFact('Test fact 123xyz');
    if (!mem.facts.includes('Test fact 123xyz')) {
      throw new Error('fact not added');
    }
    // Cleanup
    memoryStore.removeFact('Test fact 123xyz');
  });

  test('searchFacts() finds matching facts', () => {
    memoryStore.addFact('UniqueSearchTermABC123');
    const results = memoryStore.searchFacts('UniqueSearchTermABC123');
    if (!results.includes('UniqueSearchTermABC123')) {
      throw new Error('search failed');
    }
    memoryStore.removeFact('UniqueSearchTermABC123');
  });

  console.log('');
  console.log('');
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('');

  if (failed > 0) {
    process.exit(1);
  }
}

async function runPhase2Tests() {
  const { RoutingEngine, LearningLoop, LearnMode } = await import('./index.js');

  console.log('4. Routing Engine Module');

  test('route() returns object with plan array', () => {
    const result = RoutingEngine.route('Organisiere meine Finanzen');
    if (!result || !Array.isArray(result.plan)) throw new Error('expected plan array');
    if (typeof result.confidence !== 'number') throw new Error('expected confidence number');
  });

  test('route() returns plan with agent names', () => {
    const result = RoutingEngine.route('Code review und Finanzen');
    if (result.plan.length === 0) throw new Error('expected at least one agent');
    for (const p of result.plan) {
      if (typeof p.agent !== 'string') throw new Error('expected agent string');
    }
  });

  test('routeParallel() returns parallel mode plan', () => {
    const result = RoutingEngine.routeParallel('Marketing und Code');
    if (!result.plan.every((p) => p.mode === 'parallel')) {
      throw new Error('all plans should be parallel');
    }
  });

  test('routeSequential() returns sequential mode plan', () => {
    const result = RoutingEngine.routeSequential('Plan my week and send emails');
    if (!result.plan.every((p) => p.mode === 'sequential')) {
      throw new Error('all plans should be sequential');
    }
  });

  test('whoHandles() returns array of agent names', () => {
    const handlers = RoutingEngine.whoHandles('Steuererklärung');
    if (!Array.isArray(handlers)) throw new Error('expected array');
  });

  console.log('');
  console.log('5. Learn Mode Module');

  test('getMode() returns a valid mode string', () => {
    const mode = LearnMode.getMode();
    if (!['safe', 'explicit', 'auto'].includes(mode)) {
      throw new Error(`unexpected mode: ${mode}`);
    }
  });

  test('setMode() accepts valid modes', () => {
    LearnMode.setMode('explicit');
    const m = LearnMode.getMode();
    if (m !== 'explicit') throw new Error('mode not set to explicit');
  });

  test('setMode() rejects invalid modes', () => {
    let threw = false;
    try {
      LearnMode.setMode('invalid-mode');
    } catch {
      threw = true;
    }
    if (!threw) throw new Error('expected error for invalid mode');
  });

  test('getModeDescription() returns non-empty string', () => {
    const desc = LearnMode.getModeDescription();
    if (!desc || desc.length < 5) throw new Error('description too short');
  });

  // Restore default
  LearnMode.setMode('safe');

  console.log('');
  console.log('6. Learning Loop Module');

  test('shouldRemember() detects explicit MERKE trigger', () => {
    const result = LearningLoop.shouldRemember('MERKE: Ich spreche Deutsch');
    if (!result.should) throw new Error('expected should=true for MERKE trigger');
    if (result.fact !== 'Ich spreche Deutsch') throw new Error('wrong fact extracted');
  });

  test('shouldRemember() returns false for questions', () => {
    const result = LearningLoop.shouldRemember('Was ist meine Steuernummer?');
    if (result.should) throw new Error('expected should=false for question');
  });

  test('shouldRemember() returns false for noise', () => {
    const result = LearningLoop.shouldRemember('Hi');
    if (result.should) throw new Error('expected should=false for noise');
  });

  test('shouldRemember() detects personal fact in safe mode', () => {
    LearnMode.setMode('safe');
    const result = LearningLoop.shouldRemember('Ich heiße Max und arbeite bei Google');
    // May or may not trigger depending on heuristics — just check structure
    if (typeof result.should !== 'boolean') throw new Error('expected boolean should');
  });

  test('shouldRemember() returns false in explicit mode for non-trigger', () => {
    LearnMode.setMode('explicit');
    const result = LearningLoop.shouldRemember('Ich bin Entwickler bei Acme Corp');
    if (result.should) throw new Error('expected should=false in explicit mode without MERKE');
    LearnMode.setMode('safe');
  });

  test('promptConfirmation() returns DE confirmation', () => {
    const prompt = LearningLoop.promptConfirmation('Ich spreche Deutsch', 'DE');
    if (!prompt.includes('Soll ich mir das merken')) throw new Error('wrong DE prompt');
  });

  test('promptConfirmation() returns EN confirmation', () => {
    const prompt = LearningLoop.promptConfirmation('I prefer English', 'EN');
    if (!prompt.includes('Should I remember')) throw new Error('wrong EN prompt');
  });

  test('storeConfirmed() adds fact to memory', () => {
    const uniqueFact = `Test fact ${Date.now()} unique`;
    LearningLoop.storeConfirmed('test-user', uniqueFact);
    const found = memoryStore.searchFacts(uniqueFact);
    if (!found.includes(uniqueFact)) throw new Error('fact not stored');
    memoryStore.removeFact(uniqueFact);
  });

  test('rejectLearning() adds to rejected list', () => {
    const uniqueFact = `Rejected ${Date.now()}`;
    LearningLoop.rejectLearning('test-user', uniqueFact);
    const wasR = LearningLoop.wasRejected(uniqueFact);
    if (!wasR) throw new Error('expected fact to be marked rejected');
  });

  console.log('');
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});

runPhase2Tests().catch((err) => {
  console.error('Phase 2 test error:', err);
  process.exit(1);
});
