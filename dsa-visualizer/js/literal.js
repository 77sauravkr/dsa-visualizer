/* literal.js — reads test-input literals without ever executing them.
   Input and "expected" text can arrive inside a share link, so eval / new Function must not touch it.
   Accepts JSON plus what people actually type: 'single quotes', trailing commas, list([..]) / tree([..]), None / True / False. */
(function (root) {
  'use strict';
  const WORDS = { true: true, false: false, null: null, True: true, False: false, None: null, undefined: undefined, Infinity: Infinity, NaN: NaN };
  const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', 0: '\0' };

  function parse(text) {
    const s = String(text);
    let i = 0, depth = 0;
    const fail = () => { throw new SyntaxError('not a value: ' + s.slice(0, 40)); };
    const ws = () => { while (/\s/.test(s[i] || '')) i++; };
    const eat = c => { ws(); if (s[i] !== c) fail(); i++; };

    function string(q) {
      let out = '';
      while (i < s.length && s[i] !== q) {
        let c = s[i++];
        if (c === '\\') {
          c = s[i++];
          const hex = c === 'u' ? 4 : c === 'x' ? 2 : 0;
          if (hex) {
            const h = s.slice(i, i + hex);
            if (h.length !== hex || /[^0-9a-f]/i.test(h)) fail();
            c = String.fromCharCode(parseInt(h, 16)); i += hex;
          } else if (c in ESC) c = ESC[c];
        }
        out += c;
      }
      if (s[i++] !== q) fail();
      return out;
    }
    function items(close) {                          // the values after an opening bracket, up to `close`
      const out = [];
      for (;;) {
        ws();
        if (s[i] === close) { i++; return out; }
        out.push(value());
        ws();
        if (s[i] === ',') i++; else if (s[i] !== close) fail();
      }
    }
    function object() {
      const out = {};
      for (;;) {
        ws();
        if (s[i] === '}') { i++; return out; }
        let key;
        if (s[i] === '"' || s[i] === "'") key = string(s[i++]);
        else {
          const m = /^[A-Za-z0-9_$]+/.exec(s.slice(i));
          if (!m) fail();
          key = m[0]; i += key.length;
        }
        eat(':');
        Object.defineProperty(out, key, { value: value(), enumerable: true, writable: true, configurable: true });
        ws();
        if (s[i] === ',') i++; else if (s[i] !== '}') fail();
      }
    }
    function value() {
      ws();
      if (++depth > 100) fail();
      let v;
      const c = s[i];
      if (c === '[') { i++; v = items(']'); }
      else if (c === '{') { i++; v = object(); }
      else if (c === '"' || c === "'") { i++; v = string(c); }
      else {
        const rest = s.slice(i);
        const num = /^-?(?:0[xX][0-9a-fA-F]+|Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/.exec(rest);
        const word = /^[A-Za-z_]\w*/.exec(rest);
        if (num) { i += num[0].length; v = num[0][0] === '-' ? -Number(num[0].slice(1)) : Number(num[0]); }
        else if (word && (word[0] === 'list' || word[0] === 'tree')) { i += word[0].length; eat('('); v = value(); eat(')'); }
        else if (word && Object.prototype.hasOwnProperty.call(WORDS, word[0])) { i += word[0].length; v = WORDS[word[0]]; }
        else fail();
      }
      depth--;
      return v;
    }

    const v = value();
    ws();
    if (i < s.length) fail();
    return v;
  }

  const api = { parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSALiteral = api;
})(this);
