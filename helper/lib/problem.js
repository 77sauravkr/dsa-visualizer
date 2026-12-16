// problem.js — turns a problem link into {title, statement, examples, starter code, function name}.
// LeetCode links use LeetCode's public GraphQL endpoint (exact inputs, function name and C++/Java starter code).
// Any other link is fetched as a web page and the "Input: … Output: …" examples are read from its text (best effort).
// Runs in the helper, never in the page: browsers cannot read other sites (CORS), and this lets us refuse private addresses.
const dns = require('dns').promises;
const net = require('net');

const MAX_BYTES = 2 * 1024 * 1024;
const UA = 'Mozilla/5.0 (compatible; DSA-Visualizer)';

function entities(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&le;/g, '<=').replace(/&ge;/g, '>=').replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}
function htmlToText(html) {
  return entities(String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(p|div|pre|li|h\d|tr)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
}
async function assertPublic(u) {
  if (u.protocol !== 'https:') throw new Error('Only https:// links are supported.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error('That address is private.'); return; }
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('That address is private.');
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error('That address is private.');
}

async function getPage(url) {
  let u = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(u);
    const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' }, signal: AbortSignal.timeout(12000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    if (!r.ok) throw new Error('The site answered ' + r.status + '. It may block automated requests — paste the input by hand.');
    const reader = r.body.getReader(); const chunks = []; let n = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX_BYTES) { reader.cancel(); break; } chunks.push(value); }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('Too many redirects.');
}

// ---- turn "nums = [2,7], target = 9" into ["[2,7]", "9"] -------------------------------------------------------------
function splitTop(s) {
  const out = []; let depth = 0, q = null, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') cur += s[++i] || ''; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if ('[({'.includes(c)) depth++; else if ('])}'.includes(c)) depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function parseInputLine(text) {
  const parts = splitTop(text.trim());
  const vals = parts.map(p => { const m = p.match(/^[A-Za-z_]\w*(?:\[\])*\s*=\s*([\s\S]+)$/); return m ? m[1].trim() : p; });
  return vals.length && vals.every(v => { try { new Function('return (' + v + ')'); return true; } catch (e) { return false; } }) ? vals : null;
}
function extractExamples(text) {
  const out = [];
  const re = /Input\s*:?\s*([\s\S]*?)\n?\s*Output\s*:?\s*([^\n]+)/gi;
  let m;
  while ((m = re.exec(text)) && out.length < 8) {
    const vals = parseInputLine(m[1].replace(/\s*\n\s*/g, ' '));
    if (vals) out.push({ args: vals, expected: m[2].trim() });
  }
  return out;
}

// ---- LeetCode ----------------------------------------------------------------------------------------------------------
const GQL = 'query q($titleSlug:String!){question(titleSlug:$titleSlug){title difficulty content exampleTestcaseList metaData codeSnippets{langSlug code}}}';
function leetSlug(u) {
  if (!/(^|\.)leetcode\.com$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/problems\/([a-z0-9-]+)/i);
  return m ? m[1].toLowerCase() : null;
}

// a size-n input for the complexity probe, derived from LeetCode's parameter types
function genFor(params) {
  const g = [];
  for (const p of params) {
    const t = p.type;
    if (t === 'integer[]') g.push('Array.from({length: n}, (_, i) => (i * 7919 + 13) % 1000)');
    else if (t === 'string') g.push("Array.from({length: n}, (_, i) => String.fromCharCode(97 + (i * 7) % 26)).join('')");
    else if (t === 'integer') g.push('n');
    else if (t === 'string[]') g.push("Array.from({length: n}, (_, i) => 'w' + (i % 50))");
    else if (t === 'integer[][]') g.push('Array.from({length: Math.max(2, Math.floor(Math.sqrt(n)))}, (_, i) => Array.from({length: Math.max(2, Math.floor(Math.sqrt(n)))}, (_, j) => (i * 3 + j * 5) % 7))');
    else return '';
  }
  return 'n => [' + g.join(', ') + ']';
}

async function fromLeetCode(slug, url) {
  const r = await fetch('https://leetcode.com/graphql', {
    method: 'POST', signal: AbortSignal.timeout(12000),
    headers: { 'content-type': 'application/json', referer: url, 'user-agent': UA },
    body: JSON.stringify({ query: GQL, variables: { titleSlug: slug } })
  });
  if (!r.ok) throw new Error('LeetCode answered ' + r.status + '.');
  const j = await r.json();
  const q = j.data && j.data.question;
  if (!q) throw new Error('LeetCode has no problem called "' + slug + '". Check the link.');
  let meta = null; try { meta = JSON.parse(q.metaData); } catch (e) { /* design problems have no usable meta */ }
  const text = htmlToText(q.content || '');
  const outs = []; const re = /(?:^|\n)Output\s*:?[ \t]*(?:\n\s*)?([^\n]+)/g; let m;  // "Output: 3" and the design form "Output\n[null, 1]"
  while ((m = re.exec(text))) outs.push(m[1].trim());
  const per = meta && meta.params ? meta.params.length : 0;
  const cases = (q.exampleTestcaseList || []).map((t, i) => ({ args: t.split('\n').slice(0, per || undefined), expected: outs[i] || '' }));
  const snip = l => ((q.codeSnippets || []).find(c => c.langSlug === l) || {}).code || '';
  const isDesign = !!(meta && meta.classname);           // LRU Cache, MinStack, Trie ...: operations on one object
  const design = !meta || (!isDesign && (meta.manual || !meta.name));
  return {
    source: 'leetcode', title: q.title, difficulty: q.difficulty, url, statement: text.slice(0, 6000),
    entry: meta && (meta.name || meta.classname) || '', params: meta && meta.params || [], returns: meta && meta.return && meta.return.type || '',
    examples: cases, starter: { cpp: snip('cpp'), java: snip('java'), py: snip('python3') }, gen: meta && meta.params ? genFor(meta.params) : '',
    note: design ? 'This looks like a class-design problem (several operations on one object). Only a single function call can be visualized, so paste a function-style solution.' : ''
  };
}


// ---- GeeksforGeeks (public practice API) ---------------------------------------------------------------------------------
function gfgSlug(u) {
  if (!/(^|\.)geeksforgeeks\.org$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/problems\/([a-z0-9-]+)/i);
  return m ? m[1] : null;
}
async function fromGfg(slug, url) {
  const r = await fetch('https://practiceapi.geeksforgeeks.org/api/latest/problems/' + slug + '/', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('GeeksforGeeks answered ' + r.status + '. Check the link.');
  const q = (await r.json()).results;
  if (!q) throw new Error('GeeksforGeeks has no such problem.');
  const text = htmlToText(q.problem_question || '');
  return {
    source: 'gfg', title: q.problem_name, difficulty: q.difficulty || q.problem_level_text || '', url, statement: text.slice(0, 6000),
    entry: '', params: [], returns: '', examples: extractExamples(text), starter: { cpp: '', java: '' }, gen: '',
    expected: { time: q.expected_time_complexity || '', space: q.expected_auxiliary_space || '' },
    note: 'GeeksforGeeks does not publish starter code or the function name, so write or paste your solution; the input is filled from the first example.'
  };
}

// ---- Coding Ninjas / Naukri Code360 (public problem API) ---------------------------------------------------------------
function ninjaSlug(u) {
  if (!/(^|\.)(naukri\.com|codingninjas\.com)$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/problems\/([a-z0-9_-]+)/i);
  return m ? m[1] : null;
}
async function fromNinjas(slug, url) {
  const r = await fetch('https://api.codingninjas.com/api/v3/public_section/problem_detail?slug=' + encodeURIComponent(slug), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Coding Ninjas answered ' + r.status + '. Check the link.');
  const p = (((await r.json()).data || {}).offerable || {}).problem;
  if (!p) throw new Error('Coding Ninjas has no such problem.');
  const sample = htmlToText(p.sample_testcase || '');
  const examples = []; const re = /Sample Input\s*\d*\s*:?\s*\n([\s\S]*?)\n\s*Sample Output\s*\d*\s*:?\s*\n([\s\S]*?)(?=\n\s*(?:Explanation|Sample Input|Constraints)|$)/gi; let m;
  while ((m = re.exec(sample)) && examples.length < 6) examples.push({ args: [], stdin: m[1].trim(), expected: m[2].trim().replace(/\n+/g, ' ') });
  return {
    source: 'ninjas', title: p.name, difficulty: p.difficulty ? p.difficulty[0] + p.difficulty.slice(1).toLowerCase() : '', url,
    statement: (htmlToText(p.description || '') + '\n\n' + sample).slice(0, 6000), entry: '', params: [], returns: '', examples,
    starter: { cpp: '', java: '' }, gen: '', topics: p.practice_topics || [],
    note: 'Coding Ninjas samples are keyboard input (n, then the numbers). A program that reads them with cin / Scanner runs as a whole program; a function gets them converted to its arguments.'
  };
}

async function fetchProblem(url, opts = {}) {
  let u;
  try { u = new URL(String(url).trim()); } catch (e) { throw new Error('That is not a valid link.'); }
  if (u.protocol !== 'https:') throw new Error('Only https:// links are supported.');
  const slug = leetSlug(u);
  if (slug) return fromLeetCode(slug, 'https://leetcode.com/problems/' + slug + '/');
  const gs = gfgSlug(u); if (gs) return fromGfg(gs, 'https://www.geeksforgeeks.org/problems/' + gs + '/1');
  const ns = ninjaSlug(u); if (ns) return fromNinjas(ns, 'https://www.naukri.com/code360/problems/' + ns);
  if (opts.leetcodeOnly) throw new Error('The online runner reads LeetCode, GeeksforGeeks and Coding Ninjas (Code360) links. For other sites, paste the input yourself.');
  const html = await getPage(u.href);
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || u.hostname).replace(/\s+/g, ' ').trim();
  const text = htmlToText(html);
  const examples = extractExamples(text);
  return {
    source: 'web', title: entities(title), url: u.href, statement: text.slice(0, 4000), entry: '', params: [], returns: '', examples,
    starter: { cpp: '', java: '' }, gen: '',
    note: examples.length ? '' : 'Could not read an "Input: … Output: …" example from this page. Paste the input yourself.'
  };
}

module.exports = { fetchProblem, parseInputLine, extractExamples, htmlToText };
