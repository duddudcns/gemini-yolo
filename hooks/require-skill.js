// An agy job may only start after `gemini-yolo:run` was loaded since the last compaction: the skill holds the
// safety rules the prompt must carry (no permission prompts means no other guard).
const fs = require('fs');
const { isGeminiJob } = require('./job');
const RUN_SKILL = 'gemini-yolo:run';

function loadedSkills(transcriptPath) {
  const found = new Set();
  let text;
  try { text = fs.readFileSync(transcriptPath, 'utf8'); } catch { return found; }
  for (const line of text.split('\n')) {
    if (line.includes('"compact_boundary"')) { found.clear(); continue; }
    if (!line.includes('"Skill"')) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    const content = entry && entry.message && entry.message.content;
    if (!Array.isArray(content)) continue;
    for (const part of content)
      if (part && part.type === 'tool_use' && part.name === 'Skill' && part.input && part.input.skill)
        found.add(String(part.input.skill).replace(/^\//, ''));
  }
  return found;
}

module.exports = { loadedSkills };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', (c) => (raw += c));
  process.stdin.on('end', () => {
    let input;
    try { input = JSON.parse(raw); } catch { return; }
    if (!isGeminiJob(String((input.tool_input || {}).command || ''))) return;
    if (loadedSkills(input.transcript_path || '').has(RUN_SKILL)) return;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
      permissionDecisionReason: `gemini-yolo: load the skill ${RUN_SKILL} with the Skill tool first, then write the prompt with its safety rules.` } }));
  });
}
