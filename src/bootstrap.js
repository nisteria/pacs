/**
 * PACS Core — Bootstrap Module
 * Creates ~/.openclaw/pacs/ directory structure with sample encrypted files.
 * Run with: npm run bootstrap
 */

const fs = require('fs');
const path = require('path');
const crypto = require('./crypto');
const memoryStore = require('./memory-store');
const triggerParser = require('./trigger-parser');

const PACS_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.openclaw', 'pacs');

/**
 * Print colored console output.
 */
function log(msg, color = 'INFO') {
  const colors = {
    INFO: '\x1b[36m',
    OK: '\x1b[32m',
    WARN: '\x1b[33m',
    ERROR: '\x1b[31m',
    RESET: '\x1b[0m',
  };
  console.log(`${colors[color] || ''}[PACS Bootstrap]${colors.RESET} ${msg}`);
}

/**
 * Check if PACS_ENCRYPTION_KEY is set.
 */
function checkEncryptionKey() {
  if (!process.env.PACS_ENCRYPTION_KEY) {
    log('PACS_ENCRYPTION_KEY is not set.', 'WARN');
    log('Generating a temporary key for bootstrap only.', 'WARN');
    log('IMPORTANT: Set your own key for production use:', 'WARN');
    const key = crypto.generateKey();
    console.log(`  export PACS_ENCRYPTION_KEY=\"${key}\"`);
    console.log('');
    // Set for this session only
    process.env.PACS_ENCRYPTION_KEY = key;
  } else {
    log(`Encryption key: ✓ (${process.env.PACS_ENCRYPTION_KEY.slice(0, 8)}...)`, 'OK');
  }
}

/**
 * Create the PACS directory structure.
 */
function createDirectories() {
  if (!fs.existsSync(PACS_DIR)) {
    fs.mkdirSync(PACS_DIR, { recursive: true });
    log(`Created: ${PACS_DIR}`, 'OK');
  } else {
    log(`Directory exists: ${PACS_DIR}`, 'INFO');
  }

  // Create subdirectories
  const subdirs = ['triggers', 'backups'];
  for (const subdir of subdirs) {
    const dir = path.join(PACS_DIR, subdir);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      log(`Created: ${dir}`, 'OK');
    }
  }
}

/**
 * Copy triggers.json to PACS directory.
 */
function installTriggers() {
  const source = path.join(__dirname, 'triggers.json');
  const target = path.join(PACS_DIR, 'triggers', 'triggers.json');

  if (fs.existsSync(target)) {
    log(`triggers.json already installed`, 'INFO');
  } else {
    fs.copyFileSync(source, target);
    log(`Installed: ${target}`, 'OK');
  }
}

/**
 * Create sample encrypted memory file.
 */
function createSampleMemory() {
  const memory = {
    facts: [
      'Ich spreche am liebsten Deutsch',
      'Arbeite gerne mit klaren Strukturen',
      'Wichtig: Datenschutz bei privaten Daten',
    ],
    private: [],
    learnedAt: {},
    _bootstrap: true,
    _created: new Date().toISOString(),
  };

  try {
    memoryStore.writeMemory(memory);
    log(`Created sample memory`, 'OK');
  } catch (err) {
    if (err.message.includes('environment variable')) {
      log(`Skipped memory creation (no encryption key)`, 'WARN');
    } else {
      throw err;
    }
  }
}

/**
 * Create sample routing file.
 */
function createSampleRouting() {
  const routing = {
    hints: [
      'finance → finance-agent',
      'code → code-agent',
      'quick → fast-agent',
    ],
    agents: [],
    _bootstrap: true,
    _created: new Date().toISOString(),
  };

  try {
    memoryStore.writeRouting(routing);
    log(`Created sample routing`, 'OK');
  } catch (err) {
    if (err.message.includes('environment variable')) {
      log(`Skipped routing creation (no encryption key)`, 'WARN');
    } else {
      throw err;
    }
  }
}

/**
 * Create sample core rules file.
 */
function createSampleCoreRules() {
  const rules = {
    rules: [
      'Antworte in der Sprache des Users',
      ' Sei präzise und strukturiert',
      'Private Daten niemals weitergeben oder exportieren',
    ],
    _bootstrap: true,
    _created: new Date().toISOString(),
  };

  try {
    memoryStore.writeCoreRules(rules);
    log(`Created sample core rules`, 'OK');
  } catch (err) {
    if (err.message.includes('environment variable')) {
      log(`Skipped rules creation (no encryption key)`, 'WARN');
    } else {
      throw err;
    }
  }
}

/**
 * Create a README in the PACS directory.
 */
function createPacsReadme() {
  const readme = `# PACS — Personal AI Control System

## Directory Structure
\`\`\`
~/.openclaw/pacs/
├── memory.enc       # Encrypted user facts
├── routing.enc      # Encrypted routing hints
├── core-rules.enc   # Encrypted AI behavior rules
└── triggers/
    └── triggers.json  # Plaintext trigger definitions
\`\`\`

## Security
- All .enc files are encrypted with AES-256-GCM
- Key is in PACS_ENCRYPTION_KEY env variable only
- Never share your encryption key
- Private facts are excluded from exports

## Commands
Run: \`node src/trigger-parser.js\` to test parsing.
Run: \`node src/memory-store.js\` to test storage.

## Learn More
See: README.md (project root)
`;

  const readmePath = path.join(PACS_DIR, 'README.md');
  fs.writeFileSync(readmePath, readme, 'utf8');
  log(`Created: ${readmePath}`, 'OK');
}

/**
 * Print setup instructions.
 */
function printInstructions() {
  console.log('');
  log('=== Bootstrap Complete ===', 'OK');
  console.log('');
  console.log('Next steps:');
  console.log('  1. Set your encryption key:');
  console.log(`     export PACS_ENCRYPTION_KEY="$(openssl rand -hex 32)"`);
  console.log('');
  console.log('  2. Test the module:');
  console.log('     npm test');
  console.log('');
  console.log(`  3. PACS home: ${PACS_DIR}`);
  console.log('');
  console.log('Phase 1 complete. Phase 2 will add:');
  console.log('  - Agent routing engine');
  console.log('  - Learning loop with confirmation prompts');
  console.log('  - OpenClaw integration bridge');
}

/**
 * Main bootstrap function.
 */
function bootstrap() {
  console.log('');
  log('PACS Core — Bootstrap (Phase 1)', 'INFO');
  console.log('');

  checkEncryptionKey();
  createDirectories();
  installTriggers();
  createSampleMemory();
  createSampleRouting();
  createSampleCoreRules();
  createPacsReadme();
  printInstructions();
}

// Run if called directly
if (require.main === module) {
  bootstrap();
}

module.exports = { bootstrap, PACS_DIR };
