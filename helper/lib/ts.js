// ts.js — shared tree-sitter loader + small helpers for the C++ / Java instrumenters.
const path = require('path');
const Parser = require('../vendor/tree-sitter.js');

let ready = null;
const langs = {};
async function getParser(lang) {
  if (!ready) ready = Parser.init();
  await ready;
  if (!langs[lang]) langs[lang] = await Parser.Language.load(path.join(__dirname, '../vendor/tree-sitter-' + lang + '.wasm'));
  const p = new Parser();
  p.setLanguage(langs[lang]);
  return p;
}

function fieldChildren(node, field) {
  const out = [];
  for (let i = 0; i < node.childCount; i++) if (node.fieldNameForChild(i) === field) out.push(node.child(i));
  return out;
}

// Applies insert-only edits ({pos,text,seq}) so original line numbers are preserved.
function applyEdits(src, edits) {
  edits.sort((a, b) => a.pos - b.pos || a.seq - b.seq);
  let out = '', last = 0;
  for (const e of edits) { out += src.slice(last, e.pos) + e.text; last = e.pos; }
  return out + src.slice(last);
}

function firstIdent(node) {
  if (!node) return null;
  if (node.type === 'identifier') return node;
  for (let i = 0; i < node.namedChildCount; i++) {
    const r = firstIdent(node.namedChild(i));
    if (r) return r;
  }
  return null;
}
function allIdents(node, out) {
  if (!node) return out;
  if (node.type === 'identifier') out.add(node.text);
  for (let i = 0; i < node.namedChildCount; i++) allIdents(node.namedChild(i), out);
  return out;
}

module.exports = { getParser, fieldChildren, applyEdits, firstIdent, allIdents };
