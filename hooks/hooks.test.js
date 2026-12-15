// Run: node hooks/hooks.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { isGeminiJob } = require('./job');

const RUN = 'gemini_job="x-job" bash "/p/gemini-yolo/0.1.0/skills/run/scripts/run.sh" p.md p.log';
assert.ok(isGeminiJob(RUN));
assert.ok(isGeminiJob('agy --model x -p="hi"'));
assert.ok(isGeminiJob('"C:/Users/u/AppData/Local/agy/bin/agy.exe" --print hello'));
assert.ok(!isGeminiJob('grep run.sh notes.txt'));
assert.ok(!isGeminiJob('agy usage'));
assert.ok(!isGeminiJob('agy models'));
assert.ok(!isGeminiJob('cat gemini-yolo/skills/run/scripts/run.sh'));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gy-'));
function hook(file, command, bg, skills = []) {
  const t = path.join(tmp, `t${Math.random()}.jsonl`);
  fs.writeFileSync(t, skills.map((s) => s === '|compact|'
    ? JSON.stringify({ type: 'system', subtype: 'compact_boundary' })
    : JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: s } }] } })).join('\n') + '\n');
  const out = execFileSync('node', [path.join(__dirname, file)], {
    input: JSON.stringify({ transcript_path: t, cwd: tmp, tool_input: { command, run_in_background: bg } }) }).toString();
  return out ? JSON.parse(out).hookSpecificOutput.permissionDecisionReason : '';
}
assert.match(hook('require-background.js', RUN, false), /background/);
assert.strictEqual(hook('require-background.js', RUN, true), '');
assert.match(hook('require-background.js', 'bash "/p/gemini-yolo/x/run.sh" p l', true), /job name/);
assert.strictEqual(hook('require-background.js', 'agy usage', false), '');
assert.match(hook('require-skill.js', RUN, true), /gemini-yolo:run/);
assert.strictEqual(hook('require-skill.js', RUN, true, ['gemini-yolo:run']), '');
assert.match(hook('require-skill.js', RUN, true, ['gemini-yolo:run', '|compact|']), /gemini-yolo:run/);
assert.strictEqual(hook('require-skill.js', 'agy models', true), '');
console.log('hooks: all passed');
