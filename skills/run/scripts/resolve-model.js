// Picks the agy model id for a job from the LIVE `agy models` listing, always the newest version of a family.
// usage: agy models | node resolve-model.js [model] [effort]   -> prints the id (warning on stderr, exit 2 on error)
//        agy models | node resolve-model.js --list             -> prints families, newest version and efforts
// model: a family ("neon", "opus", "orchestrator-neon"), a base ("gemini-4-neon") or a full id ("gemini-4-neon-xhigh").
// Default: the newest Neon at medium. Why families: when gemini-4.1-neon ships, "neon" must pick it with no edit here.
const EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
const DEFAULT_FAMILY = 'neon';
const DEFAULT_EFFORT = 'medium';
const FALLBACK_FAMILY = 'hydrogen'; // the one family every plan (Free / AI Plus) has

function parseModels(listing) {
  return String(listing).split(/\r?\n/)
    .map((l) => { const [id, label = ''] = l.split('\t'); return { id: id.trim(), label: label.trim() }; })
    .filter((m) => /^[a-z][a-z0-9.]*-[a-z0-9.-]+$/.test(m.id) && !/\s/.test(m.id) && m.id.includes('-') && !/^fetching/i.test(m.id));
}

const isVersion = (seg) => /^\d+(\.\d+)*$/.test(seg);

// gemini-4.10-neon-high -> { base: gemini-4.10-neon, effort: high, name: neon, version: [4, 10] }
function parseId(id) {
  const segs = id.toLowerCase().split('-');
  const effort = segs.length > 2 && EFFORTS.includes(segs[segs.length - 1]) ? segs.pop() : null;
  const words = segs.filter((s) => !isVersion(s));
  return {
    id, effort, base: segs.join('-'),
    name: words.slice(1).join('-') || words.join('-'), // the vendor word (gemini, claude) is not part of the family
    version: segs.filter(isVersion).flatMap((s) => s.split('.').map(Number)),
  };
}

function newer(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d > 0;
  }
  return false;
}

/** Families on the account: name -> { bases: newest first, efforts per base }. */
function families(ids) {
  const fams = new Map();
  for (const p of ids.map(parseId)) {
    if (!fams.has(p.name)) fams.set(p.name, new Map());
    const bases = fams.get(p.name);
    if (!bases.has(p.base)) bases.set(p.base, { base: p.base, version: p.version, efforts: [] });
    if (p.effort) bases.get(p.base).efforts.push(p.effort);
  }
  const out = new Map();
  for (const [name, bases] of fams) {
    const list = [...bases.values()].sort((x, y) => (newer(x.version, y.version) ? -1 : newer(y.version, x.version) ? 1 : 0));
    for (const b of list) b.efforts.sort((x, y) => EFFORTS.indexOf(x) - EFFORTS.indexOf(y));
    out.set(name, list);
  }
  return out;
}

function findFamily(query, fams) {
  const q = parseId(query);
  const names = [...fams.keys()];
  const full = query.toLowerCase().split('-').filter((s) => !isVersion(s)).join('-');
  // Drop the vendor word only when the query names one ("claude-opus"); "orchestrator-neon" keeps every word.
  const hasVendor = /^(gemini|claude|gpt)-/.test(query.toLowerCase());
  const exact = names.find((n) => n === full || (hasVendor && n === q.name));
  if (exact) return { name: exact };
  const suffix = names.filter((n) => n.endsWith('-' + full));
  if (suffix.length === 1) return { name: suffix[0] };
  if (suffix.length > 1) return { error: `"${query}" matches several models: ${suffix.join(', ')}. Name one of them.` };
  return { error: `no model matches "${query}". Families on this account: ${names.join(', ')}` };
}

function pickEffort(entry, effort) {
  if (!entry.efforts.length) {
    return effort
      ? { id: entry.base, warning: `${entry.base} has no effort levels; ignoring effort "${effort}".` }
      : { id: entry.base };
  }
  const eff = (effort || DEFAULT_EFFORT).toLowerCase();
  if (entry.efforts.includes(eff)) return { id: `${entry.base}-${eff}` };
  return { error: `${entry.base} has no ${eff} effort (it has: ${entry.efforts.join(', ')})` };
}

function resolveModel(model, effort, ids) {
  const isDefault = !model;
  const query = (model || DEFAULT_FAMILY).toLowerCase();
  if (!ids.length) { // listing failed: trust the request as given
    const p = parseId(query);
    if (p.effort) return { id: query };
    const base = query.startsWith('gemini-') || query.startsWith('claude-') ? query : `gemini-4-${query}`;
    return { id: `${base}-${(effort || DEFAULT_EFFORT).toLowerCase()}` };
  }
  if (ids.includes(query)) return { id: query };
  const fams = families(ids);
  // A bare base (gemini-4-carbon) pins that version; a family name takes the newest.
  for (const list of fams.values()) {
    const pinned = list.find((b) => b.base === query);
    if (pinned) return pickEffort(pinned, effort);
  }
  let found = findFamily(query, fams);
  let warning;
  if (found.error && isDefault) {
    const fb = findFamily(FALLBACK_FAMILY, fams);
    if (!fb.error) {
      found = fb;
      warning = `${DEFAULT_FAMILY} is not available on this plan; using the newest ${FALLBACK_FAMILY}. Neon needs Google AI Pro or Ultra.`;
    }
  }
  if (found.error) return { error: found.error };
  const r = pickEffort(fams.get(found.name)[0], effort);
  if (warning && !r.error) r.warning = r.warning ? `${warning} ${r.warning}` : warning;
  return r;
}

function listModels(models) {
  const lines = [];
  for (const [name, list] of families(models.map((m) => m.id))) {
    const [top, ...older] = list;
    const eff = top.efforts.length ? top.efforts.join(', ') : 'no effort levels';
    const tail = older.length ? `  (newest; older: ${older.map((b) => b.base).join(', ')})` : '';
    lines.push(`${name.padEnd(10)} ${top.base}  [${eff}]${tail}`);
  }
  return lines;
}

module.exports = { parseModels, parseId, resolveModel, listModels };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', (c) => (raw += c));
  process.stdin.on('end', () => {
    const args = process.argv.slice(2);
    const models = parseModels(raw);
    if (args[0] === '--list') {
      if (!models.length) { console.error('agy models returned nothing (signed in? online?)'); process.exit(2); }
      console.log(listModels(models).join('\n'));
      return;
    }
    const [model = '', effort = ''] = args;
    const r = resolveModel(model, effort, models.map((m) => m.id));
    if (r.error) { console.error(r.error); process.exit(2); }
    if (r.warning) console.error(`WARNING: ${r.warning}`);
    console.log(r.id);
  });
}
