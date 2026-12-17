// Run: node skills/run/scripts/resolve-model.test.js
const assert = require('assert');
const { resolveModel, parseModels, listModels } = require('./resolve-model');

const listing = [
  'Fetching available models...',
  'gemini-4-neon-high\tGemini 4 Neon (High)', 'gemini-4-neon-medium\tGemini 4 Neon (Medium)', 'gemini-4-neon-xhigh\tGemini 4 Neon (XHigh)',
  'gemini-4-carbon-medium\tGemini 4 Carbon (Medium)', 'gemini-4-carbon-low\tGemini 4 Carbon (Low)',
  'gemini-4-hydrogen-medium\tGemini 4 Hydrogen (Medium)',
  'gemini-pro-orchestrator-neon\tOrchestrator (Neon)', 'gemini-pro-orchestrator\tOrchestrator (Carbon)',
  'claude-opus-5-5-high\tClaude Opus 5.5 (High)', 'claude-opus-5-5-medium\tClaude Opus 5.5 (Medium)',
  'claude-sonnet-5-5-medium\tClaude Sonnet 5.5 (Medium)',
].join('\n');
const avail = parseModels(listing);
assert.strictEqual(avail.length, 11);
assert.deepStrictEqual(avail[0], { id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' });
const ids = avail.map((m) => m.id);

// Default: newest Neon at medium.
assert.deepStrictEqual(resolveModel('', '', ids), { id: 'gemini-4-neon-medium' });
// Family + effort; family names are case-insensitive.
assert.deepStrictEqual(resolveModel('Neon', 'xhigh', ids), { id: 'gemini-4-neon-xhigh' });
assert.deepStrictEqual(resolveModel('opus', 'high', ids), { id: 'claude-opus-5-5-high' });
assert.deepStrictEqual(resolveModel('sonnet', '', ids), { id: 'claude-sonnet-5-5-medium' });
// A model with no effort variants is used as is; an effort given for it is reported, not silently dropped.
assert.deepStrictEqual(resolveModel('orchestrator-neon', '', ids), { id: 'gemini-pro-orchestrator-neon' });
assert.match(resolveModel('orchestrator-neon', 'high', ids).warning, /no effort levels/);
// Exact ids and bare bases.
assert.deepStrictEqual(resolveModel('gemini-4-carbon-low', '', ids), { id: 'gemini-4-carbon-low' });
assert.deepStrictEqual(resolveModel('gemini-4-carbon', 'low', ids), { id: 'gemini-4-carbon-low' });
// An effort the model lacks is an error that names the efforts it has.
assert.match(resolveModel('carbon', 'xhigh', ids).error, /gemini-4-carbon has no xhigh.*low, medium/);
// Unknown family: error listing the families.
assert.match(resolveModel('argon', '', ids).error, /no model matches "argon".*neon/s);

// Newer versions win, whatever the version shape: 4.10 > 4.2 > 4.
const newer = [...ids, 'gemini-4.2-neon-medium', 'gemini-4.10-neon-medium', 'gemini-4.10-neon-high', 'claude-opus-5-6-medium', 'claude-opus-6-medium'];
assert.deepStrictEqual(resolveModel('neon', '', newer), { id: 'gemini-4.10-neon-medium' });
assert.deepStrictEqual(resolveModel('', 'high', newer), { id: 'gemini-4.10-neon-high' });
assert.deepStrictEqual(resolveModel('opus', 'medium', newer), { id: 'claude-opus-6-medium' });
// Newest version lacking the effort: error, not a silent drop to an older version.
assert.match(resolveModel('neon', 'xhigh', newer).error, /gemini-4\.10-neon has no xhigh/);

// Plan without Neon (Free/AI Plus): the DEFAULT falls back to newest hydrogen, with a warning.
const plus = ['gemini-4-hydrogen-low', 'gemini-4-hydrogen-medium'];
const fb = resolveModel('', '', plus);
assert.strictEqual(fb.id, 'gemini-4-hydrogen-medium');
assert.match(fb.warning, /neon is not available/);
// Explicit request missing on the plan: error, never a swap.
assert.match(resolveModel('neon', 'high', plus).error, /no model matches "neon"/);
// No listing (agy models failed): trust the request as given.
assert.deepStrictEqual(resolveModel('neon', 'high', []), { id: 'gemini-4-neon-high' });
assert.deepStrictEqual(resolveModel('', '', []), { id: 'gemini-4-neon-medium' });

// The live list groups models by family, newest version first, with their efforts.
const lines = listModels(parseModels(listing + '\ngemini-4.1-neon-medium\tGemini 4.1 Neon (Medium)'));
assert.ok(lines.includes('neon       gemini-4.1-neon  [medium]  (newest; older: gemini-4-neon)'), lines.join('\n'));
assert.ok(lines.includes('opus       claude-opus-5-5  [medium, high]'), lines.join('\n'));
assert.ok(lines.some((l) => /^pro-orchestrator-neon\s+gemini-pro-orchestrator-neon\s+\[no effort levels\]$/.test(l)), lines.join("\n"));
console.log('resolve-model: all passed');
