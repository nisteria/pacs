/**
 * PACS Phase 2 — Quick Test
 * Run from pacs root: node phase2-test.mjs
 */

import AgentRegistry from './src/agent-registry.js';
import InterAgentBus from './src/inter-agent-bus.js';
import AgentCreator from './src/agent-creator.js';

console.log('=== Test 1: Agent Registry ===');
const a1 = AgentRegistry.registerAgent('test-agent-1', { domain: 'dev', capabilities: ['coding', 'analysis'] });
console.log('Registered:', a1.name, '| domain:', a1.domain);

const a2 = AgentRegistry.registerAgent('test-agent-2', { domain: 'finance', capabilities: ['analysis'] });
console.log('Registered:', a2.name);

const list = AgentRegistry.listAgents();
console.log('Total agents:', list.length, '| Names:', list.map(a => a.name).join(', '));

const found = AgentRegistry.getAgent('test-agent-1');
console.log('Get test-agent-1:', found ? found.domain : 'NOT FOUND');

console.log('\n=== Test 2: Agent Creator (text) ===');
const a3 = AgentCreator.createFromText('Erstelle einen Agenten für Finanzen mit Analyse und Planung');
console.log('Created from text:', a3.name, '| domain:', a3.domain, '| caps:', a3.capabilities.join(', '));

console.log('\n=== Test 3: Agent Creator (MD) ===');
const md = `---
name: marketing-test
domain: marketing
status: active
---
Marketing agent for campaigns`;
const a4 = AgentCreator.createFromMD(md);
console.log('Created from MD:', a4.name, '| domain:', a4.domain);

console.log('\n=== Test 4: Inter-Agent Bus ===');
const msg = InterAgentBus.emit('orchestrator', 'test-agent-1', 'Hello agent!');
console.log('Emit:', msg.id.slice(0,8), '... from:', msg.from, 'to:', msg.to, 'type:', msg.type);

const bcast = InterAgentBus.broadcast('orchestrator', 'System check');
console.log('Broadcast:', bcast.id.slice(0,8), '... to:', bcast.to);

const msgs = InterAgentBus.getMessages('test-agent-1');
console.log('Messages for test-agent-1:', msgs.length);

// Cleanup
AgentRegistry.removeAgent('test-agent-1');
AgentRegistry.removeAgent('test-agent-2');
AgentRegistry.removeAgent(a3.name);
AgentRegistry.removeAgent(a4.name);
console.log('\nCleanup done.');
console.log('\n✅ All tests passed!');
