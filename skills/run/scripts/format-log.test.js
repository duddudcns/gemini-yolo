// Run: node skills/run/scripts/format-log.test.js
const assert = require('assert');
const { formatLines, finalResult } = require('./format-log');

const ev = (o) => JSON.stringify(o);
const log = [
  ev({ event: 'init', conversation_id: 'c1', init: { model: 'gemini-4-neon-medium', cwd: 'C:\\w', tools: ['a', 'b'] } }),
  ev({ event: 'step_update', step_update: { step_index: 0, state: 'DONE', step_type: 'user_input' } }),
  ev({ event: 'step_update', step_update: { step_index: 2, state: 'ACTIVE', step_type: 'tool', tool_name: 'run_command', tool_info: { name: 'run_command', parameters: { CommandLine: 'echo hi' } } } }),
  ev({ event: 'step_update', step_update: { step_index: 2, state: 'DONE', step_type: 'tool', tool_name: 'run_command', duration_seconds: 1.34, tool_info: { name: 'run_command', parameters: { CommandLine: 'echo hi' }, output: 'hi' } } }),
  ev({ event: 'step_update', step_update: { step_index: 3, state: 'ACTIVE', step_type: 'agent_response', text_delta: 'PO' } }),
  ev({ event: 'step_update', step_update: { step_index: 3, state: 'DONE', step_type: 'agent_response', text_delta: 'NG\n', duration_seconds: 2 } }),
  'WARNING: plain text line',
  ev({ event: 'result', result: { status: 'SUCCESS', response: 'PONG\n', duration_seconds: 18.1, num_turns: 1, usage: { total_tokens: 15603 } } }),
].join('\n');

const out = formatLines(log);
assert.deepStrictEqual(out, [
  '[init] model=gemini-4-neon-medium cwd=C:\\w',
  '[tool] run_command: echo hi',
  '[text] PONG',
  'WARNING: plain text line',
  '[result] SUCCESS 18.1s tokens=15603',
]);
assert.strictEqual(finalResult(log), 'PONG');

// A run still going: no result event, partial text is shown with a marker.
const running = log.split('\n').slice(0, 5).join('\n');
assert.deepStrictEqual(formatLines(running).slice(-1), ['[text…] PO']);
assert.strictEqual(finalResult(running), null);

// Long tool parameters are cut to one line.
const long = ev({ event: 'step_update', step_update: { state: 'ACTIVE', step_type: 'tool', tool_name: 'write_file', tool_info: { parameters: { Path: 'a.txt', Content: 'x'.repeat(500) + '\nmore' } } } });
const line = formatLines(long)[0];
assert.ok(line.startsWith('[tool] write_file: '), line);
assert.ok(line.length <= 200 && !line.includes('\n'), line);

// An error result is reported with its status.
assert.deepStrictEqual(formatLines(ev({ event: 'result', result: { status: 'ERROR', error: 'quota exceeded', duration_seconds: 1 } })),
  ['[result] ERROR 1s tokens=? quota exceeded']);
console.log('format-log: all passed');
