// Picks the agy model id for a job. Default: Gemini 4 Neon at medium effort.
// usage: node resolve-model.js [model] [effort]   (reads the `agy models` listing from stdin)
// prints the id on stdout, a fallback warning on stderr; exit 2 when an explicitly requested model is missing.
// model: a family (neon, hydrogen, carbon, ...) or a full id (gemini-4-neon or gemini-4-neon-xhigh).
const EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
const DEFAULT_FAMILY = 'neon';
const DEFAULT_EFFORT = 'medium';
const FALLBACK_FAMILY = 'hydrogen'; // the one family every plan (Free / AI Plus) can use

function parseModels(listing) {
  return String(listing).split(/\r?\n/).map((l) => l.split('\t')[0].trim()).filter((id) => /^gemini-/.test(id));
}

function buildId(model, effort) {
  const m = model.toLowerCase();
  if (!m.startsWith('gemini-')) return `gemini-4-${m}-${effort}`;
  const last = m.split('-').pop();
  return EFFORTS.includes(last) ? m : `${m}-${effort}`;
}

function resolveModel(model, effort, available) {
  const isDefault = !model;
  const eff = (effort || DEFAULT_EFFORT).toLowerCase();
  const id = buildId(model || DEFAULT_FAMILY, eff);
  if (!available.length || available.includes(id)) return { id };
  if (isDefault) {
    const fb = `gemini-4-${FALLBACK_FAMILY}-${eff}`;
    if (available.includes(fb))
      return { id: fb, warning: `${id} is not available on this plan; using ${fb}. Neon needs Google AI Pro or Ultra.` };
  }
  return { error: `${id} is not available. Models on this account: ${available.join(', ')}` };
}

module.exports = { parseModels, resolveModel, buildId };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', (c) => (raw += c));
  process.stdin.on('end', () => {
    const [model = '', effort = ''] = process.argv.slice(2);
    const r = resolveModel(model, effort, parseModels(raw));
    if (r.error) { console.error(r.error); process.exit(2); }
    if (r.warning) console.error(`WARNING: ${r.warning}`);
    console.log(r.id);
  });
}
