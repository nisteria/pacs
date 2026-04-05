/**
 * PACS Core — Learn Mode Manager
 * Manages the learn mode setting: "safe" | "explicit" | "auto"
 * Settings stored in ~/.openclaw/pacs/settings.enc
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from './crypto.js';
import memoryStore from './memory-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SETTINGS_FILE = 'settings.enc';
const DEFAULT_MODE = 'safe';

const VALID_MODES = ['safe', 'explicit', 'auto'];

/**
 * Get the settings file path.
 * @returns {string}
 */
function getSettingsPath() {
  return memoryStore.getFilePath(SETTINGS_FILE);
}

/**
 * Read the settings file.
 * @returns {object}
 */
function readSettings() {
  const filePath = getSettingsPath();
  if (!fs.existsSync(filePath)) {
    return { learnMode: DEFAULT_MODE };
  }
  try {
    const encrypted = fs.readFileSync(filePath, 'utf8');
    const decrypted = crypto.decrypt(encrypted);
    return JSON.parse(decrypted);
  } catch {
    return { learnMode: DEFAULT_MODE };
  }
}

/**
 * Write the settings file.
 * @param {object} settings
 */
function writeSettings(settings) {
  memoryStore.ensureStorageDir
    ? memoryStore.ensureStorageDir()
    : void 0;
  const filePath = getSettingsPath();
  const json = JSON.stringify(settings, null, 2);
  const encrypted = crypto.encrypt(json);
  fs.writeFileSync(filePath, encrypted, 'utf8');
}

/**
 * Get the current learn mode.
 * @returns {string} "safe" | "explicit" | "auto"
 */
export function getMode() {
  const settings = readSettings();
  return VALID_MODES.includes(settings.learnMode) ? settings.learnMode : DEFAULT_MODE;
}

/**
 * Set the learn mode.
 * @param {string} mode - "safe" | "explicit" | "auto"
 * @returns {string} The mode that was set
 */
export function setMode(mode) {
  if (!VALID_MODES.includes(mode)) {
    throw new Error(`Invalid learn mode: ${mode}. Must be one of: ${VALID_MODES.join(', ')}`);
  }
  const settings = readSettings();
  settings.learnMode = mode;
  writeSettings(settings);
  return mode;
}

/**
 * Get a human-readable description of the current mode.
 * @returns {string}
 */
export function getModeDescription() {
  const mode = getMode();
  const descriptions = {
    safe: 'AI asks before storing anything ("Soll ich mir das merken?")',
    explicit: 'AI only learns when explicitly commanded via MERKE:/LEARN:',
    auto: 'AI auto-confirms after storing and reminds you what was learned',
  };
  return descriptions[mode] || descriptions.safe;
}

export default { getMode, setMode, getModeDescription };
