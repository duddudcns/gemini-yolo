// Turns an `agy --output-format stream-json` log into short readable lines.
// usage: node format-log.js <log-file> [--tail N] [--final]
//   --final prints only the final response (empty output and exit 1 while the job is still running).
const fs = require('fs');

const MAX = 200;
const oneLine = (s) => String(s).replace(/\s+/g, ' ').trim();
const cut = (s) => (s.length > MAX ? s.slice(0, MAX - 1) + '…' : s);

function toolSummary(u) {
  const params = (u.tool_info && u.tool_info.parameters) || {};
  // The most telling parameter first: a command line, a path, or a query.
  const key = ['CommandLine', 'Path', 'AbsolutePath', 'TargetFile', 'Query', 'Url'].find((k) => params[k] != null);
  const detail = key ? params[key] : JSON.stringify(params);
  return cut(`[tool] ${u.tool_name || (u.tool_info && u.tool_info.name) || '?'}: ${oneLine(detail)}`);
}

function formatLines(text) {
  const out = [];
  let pending = ''; // agent text streamed so far for the current response step
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw.trim()) continue;
    let e;
    try { e = JSON.parse(raw); } catch { out.push(cut(oneLine(raw))); continue; }
    if (e.event === 'init') {
      const i = e.init || {};
      out.push(`[init] model=${i.model} cwd=${i.cwd}`);
    } else if (e.event === 'step_update') {
      const u = e.step_update || {};
      if (u.step_type === 'tool' && u.state === 'ACTIVE') out.push(toolSummary(u));
      if (u.step_type === 'agent_response') {
        pending += u.text_delta || '';
        if (u.state === 'DONE') {
          if (pending.trim()) out.push(cut(`[text] ${oneLine(pending)}`));
          pending = '';
        }
      }
    } else if (e.event === 'result') {
      const r = e.result || {};
      const tokens = (r.usage && r.usage.total_tokens) || '?';
      const err = r.error ? ` ${oneLine(typeof r.error === 'string' ? r.error : JSON.stringify(r.error))}` : '';
      out.push(cut(`[result] ${r.status} ${r.duration_seconds}s tokens=${tokens}${err}`));
    }
  }
  if (pending.trim()) out.push(cut(`[text…] ${oneLine(pending)}`));
  return out;
}

function finalResult(text) {
  let last = null;
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw.includes('"event":"result"')) continue;
    try { const e = JSON.parse(raw); if (e.event === 'result') last = e.result; } catch { /* partial line */ }
  }
  if (!last) return null;
  return String(last.response != null ? last.response : last.error || '').trim();
}

module.exports = { formatLines, finalResult };

if (require.main === module) {
  const [file, ...rest] = process.argv.slice(2);
  const text = fs.readFileSync(file, 'utf8');
  if (rest.includes('--final')) {
    const r = finalResult(text);
    if (r == null) process.exit(1);
    console.log(r);
  } else {
    const i = rest.indexOf('--tail');
    const n = i >= 0 ? Number(rest[i + 1]) : 0;
    const lines = formatLines(text);
    console.log((n > 0 ? lines.slice(-n) : lines).join('\n'));
  }
}
