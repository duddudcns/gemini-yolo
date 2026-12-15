// Run: node skills/run/scripts/resolve-model.test.js
const assert = require('assert');
const { resolveModel, parseModels } = require('./resolve-model');

const listing = 'Fetching available models...\ngemini-4-hydrogen-high\tGemini 4 Hydrogen (High)\ngemini-4-hydrogen-medium\tGemini 4 Hydrogen (Medium)\ngemini-4-neon-medium\tGemini 4 Neon (Medium)\ngemini-4-neon-xhigh\tGemini 4 Neon (XHigh)\n';
const avail = parseModels(listing);
assert.deepStrictEqual(avail, ['gemini-4-hydrogen-high', 'gemini-4-hydrogen-medium', 'gemini-4-neon-medium', 'gemini-4-neon-xhigh']);

// Default: neon medium.
assert.deepStrictEqual(resolveModel('', '', avail), { id: 'gemini-4-neon-medium' });
// Family + effort.
assert.deepStrictEqual(resolveModel('neon', 'xhigh', avail), { id: 'gemini-4-neon-xhigh' });
assert.deepStrictEqual(resolveModel('Hydrogen', 'high', avail), { id: 'gemini-4-hydrogen-high' });
// Full id, with or without an effort suffix.
assert.deepStrictEqual(resolveModel('gemini-4-neon-xhigh', '', avail), { id: 'gemini-4-neon-xhigh' });
assert.deepStrictEqual(resolveModel('gemini-4-hydrogen', 'medium', avail), { id: 'gemini-4-hydrogen-medium' });

// Plan without Neon (Free/AI Plus): the DEFAULT falls back to hydrogen at the same effort, with a warning.
const plus = ['gemini-4-hydrogen-low', 'gemini-4-hydrogen-medium', 'gemini-4-hydrogen-high', 'gemini-4-hydrogen-xhigh'];
const fb = resolveModel('', '', plus);
assert.strictEqual(fb.id, 'gemini-4-hydrogen-medium');
assert.match(fb.warning, /gemini-4-neon-medium is not available/);
// An explicitly requested model that is missing is an error, never a silent swap.
assert.match(resolveModel('neon', 'high', plus).error, /gemini-4-neon-high is not available.*gemini-4-hydrogen-low/s);
// No listing (agy models failed): trust the request.
assert.deepStrictEqual(resolveModel('neon', 'high', []), { id: 'gemini-4-neon-high' });
console.log('resolve-model: all passed');
