/* instrument.js — turns user JS into traced JS by INSERTING text only (line numbers never change). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('acorn'));
  else root.DSAInstrument = factory(root.acorn);
})(typeof self !== 'undefined' ? self : this, function (acorn) {
  'use strict';

  const FUNC = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
  const SKIP_KEYS = new Set(['type', 'start', 'end', 'loc', 'range']);

  function patternNames(p, out) {
    if (!p) return;
    switch (p.type) {
      case 'Identifier': out.add(p.name); break;
      case 'AssignmentPattern': patternNames(p.left, out); break;
      case 'RestElement': patternNames(p.argument, out); break;
      case 'ArrayPattern': p.elements.forEach(e => patternNames(e, out)); break;
      case 'ObjectPattern': p.properties.forEach(pr => patternNames(pr.type === 'RestElement' ? pr.argument : pr.value, out)); break;
    }
  }

  // `var` declarations hoist to the function; collect without entering nested functions
  function collectVars(node, out) {
    if (!node || typeof node.type !== 'string' || FUNC.has(node.type)) return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') node.declarations.forEach(d => patternNames(d.id, out));
    for (const k in node) {
      if (SKIP_KEYS.has(k)) continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && collectVars(c, out));
      else if (v && typeof v.type === 'string') collectVars(v, out);
    }
  }

  function lexicalNames(list) {
    const out = new Set();
    for (const s of list) {
      if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach(d => patternNames(d.id, out));
      else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) out.add(s.id.name);
    }
    return out;
  }

  function identsIn(node, out) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Identifier') { out.add(node.name); return; }
    if (FUNC.has(node.type)) return;
    if (node.type === 'MemberExpression') {
      identsIn(node.object, out);
      if (node.computed) identsIn(node.property, out);
      return;
    }
    for (const k in node) {
      if (SKIP_KEYS.has(k)) continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && identsIn(c, out));
      else if (v && typeof v.type === 'string') identsIn(v, out);
    }
  }

  function instrument(src) {
    const ast = acorn.parse(src, { ecmaVersion: 'latest', locations: true, sourceType: 'script' });
    const edits = [];
    let seq = 0;
    const ins = (pos, text) => edits.push({ pos, text, seq: seq++ });

    const scopes = [];
    const wrapStack = [];
    const functions = [];
    const indexMap = {};
    const seenMember = new WeakSet();

    const visibleNames = () => {
      const s = new Set();
      scopes.forEach(sc => sc.forEach(n => s.add(n)));
      return [...s];
    };
    const hookArgs = line => {
      const names = visibleNames();
      return `${line},${JSON.stringify(names)},[${names.map(n => `()=>${n}`).join(',')}]`;
    };
    const stepHook = line => `__s(${hookArgs(line)});`;

    function statementList(list) {
      for (const s of list) {
        const hookable = s.type !== 'FunctionDeclaration' && s.type !== 'ClassDeclaration' &&
          s.type !== 'EmptyStatement' && !s.directive;
        if (hookable) ins(s.start, stepHook(s.loc.start.line));
        visit(s);
      }
    }

    function loopBody(body, line) {
      if (body.type === 'BlockStatement') {
        scopes.push(lexicalNames(body.body));
        ins(body.start + 1, `__it(${line});`);
        statementList(body.body);
        scopes.pop();
      } else {
        ins(body.start, `{__it(${line});` + stepHook(body.loc.start.line));
        ins(body.end, '}');
        visit(body);
      }
    }

    function branch(stmt) {
      if (stmt.type === 'BlockStatement') { visit(stmt); return; }
      ins(stmt.start, '{' + stepHook(stmt.loc.start.line));
      ins(stmt.end, '}');
      visit(stmt);
    }

    function children(n) {
      for (const k in n) {
        if (SKIP_KEYS.has(k) || k.startsWith('__')) continue;
        const v = n[k];
        if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && visit(c));
        else if (v && typeof v.type === 'string') visit(v);
      }
    }

    function nameHint(fnNode, name) {
      if (fnNode && FUNC.has(fnNode.type) && !fnNode.__name && name) fnNode.__name = name;
    }

    function recordMember(n) {
      const props = [];
      let cur = n;
      while (cur.type === 'MemberExpression') {
        seenMember.add(cur);
        props.unshift(cur.computed ? cur.property : null);
        cur = cur.object;
      }
      if (cur.type !== 'Identifier') return;
      const dims = indexMap[cur.name] || (indexMap[cur.name] = []);
      props.forEach((p, d) => {
        if (!p) return;
        const set = new Set();
        identsIn(p, set);
        set.delete(cur.name);
        (dims[d] || (dims[d] = new Set()));
        set.forEach(x => dims[d].add(x));
      });
    }

    function visit(n) {
      if (!n || typeof n.type !== 'string') return;
      switch (n.type) {
        case 'Program': {
          const sc = lexicalNames(n.body);
          collectVars(n, sc);
          scopes.push(sc);
          n.body.forEach(visit);
          scopes.pop();
          return;
        }
        case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
          const sc = new Set();
          n.params.forEach(p => patternNames(p, sc));
          if (n.type === 'FunctionExpression' && n.id) sc.add(n.id.name);
          const isBlock = n.body.type === 'BlockStatement';
          if (isBlock) { collectVars(n.body, sc); lexicalNames(n.body.body).forEach(x => sc.add(x)); }
          scopes.push(sc);
          n.params.forEach(visit);
          if (isBlock) {
            const name = (n.id && n.id.name) || n.__name || 'anonymous';
            const pnames = [];
            n.params.forEach(p => {
              if (p.type === 'Identifier') pnames.push(p.name);
              else if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') pnames.push(p.left.name);
              else if (p.type === 'RestElement' && p.argument.type === 'Identifier') pnames.push(p.argument.name);
            });
            const wrap = !n.async && !n.generator;
            if (wrap) {
              ins(n.body.start + 1,
                `__enter(${JSON.stringify(name)},${n.loc.start.line},${JSON.stringify(pnames)},[${pnames.map(p => `()=>${p}`).join(',')}]);try{`);
            }
            wrapStack.push(wrap);
            statementList(n.body.body);
            wrapStack.pop();
            if (wrap) ins(n.body.end - 1, '}finally{__exit();}');
            functions.push({ name, line: n.loc.start.line, params: pnames, topLevel: scopes.length === 2 });
          } else {
            wrapStack.push(false);
            visit(n.body);
            wrapStack.pop();
          }
          scopes.pop();
          return;
        }
        case 'BlockStatement':
          scopes.push(lexicalNames(n.body));
          statementList(n.body);
          scopes.pop();
          return;
        case 'SwitchStatement': {
          visit(n.discriminant);
          const sc = new Set();
          n.cases.forEach(c => lexicalNames(c.consequent).forEach(x => sc.add(x)));
          scopes.push(sc);
          n.cases.forEach(c => { visit(c.test); statementList(c.consequent); });
          scopes.pop();
          return;
        }
        case 'ForStatement': {
          const sc = new Set();
          if (n.init && n.init.type === 'VariableDeclaration' && n.init.kind !== 'var') n.init.declarations.forEach(d => patternNames(d.id, sc));
          scopes.push(sc);
          visit(n.init); visit(n.test); visit(n.update);
          loopBody(n.body, n.loc.start.line);
          scopes.pop();
          return;
        }
        case 'ForInStatement': case 'ForOfStatement': {
          const sc = new Set();
          if (n.left.type === 'VariableDeclaration' && n.left.kind !== 'var') n.left.declarations.forEach(d => patternNames(d.id, sc));
          scopes.push(sc);
          visit(n.left); visit(n.right);
          loopBody(n.body, n.loc.start.line);
          scopes.pop();
          return;
        }
        case 'WhileStatement':
          visit(n.test); loopBody(n.body, n.loc.start.line); return;
        case 'DoWhileStatement':
          loopBody(n.body, n.loc.start.line); visit(n.test); return;
        case 'IfStatement':
          visit(n.test);
          branch(n.consequent);
          if (n.alternate) { if (n.alternate.type === 'IfStatement') visit(n.alternate); else branch(n.alternate); }
          return;
        case 'CatchClause': {
          const sc = new Set();
          patternNames(n.param, sc);
          scopes.push(sc);
          visit(n.body);
          scopes.pop();
          return;
        }
        case 'ReturnStatement':
          if (n.argument && wrapStack.length && wrapStack[wrapStack.length - 1]) {
            ins(n.argument.start, '__ret(');
            ins(n.argument.end, ')');
          }
          visit(n.argument);
          return;
        case 'MemberExpression':
          if (!seenMember.has(n)) recordMember(n);
          children(n);
          return;
        case 'VariableDeclarator':
          if (n.id.type === 'Identifier') nameHint(n.init, n.id.name);
          children(n);
          return;
        case 'AssignmentExpression':
          if (n.left.type === 'Identifier') nameHint(n.right, n.left.name);
          else if (n.left.type === 'MemberExpression' && !n.left.computed && n.left.property.type === 'Identifier') nameHint(n.right, n.left.property.name);
          children(n);
          return;
        case 'Property': case 'MethodDefinition': case 'PropertyDefinition':
          if (n.key && n.key.type === 'Identifier' && !n.computed) nameHint(n.value, n.key.name);
          children(n);
          return;
        default:
          children(n);
      }
    }

    visit(ast);

    edits.sort((a, b) => a.pos - b.pos || a.seq - b.seq);
    let out = '', last = 0;
    for (const e of edits) { out += src.slice(last, e.pos) + e.text; last = e.pos; }
    out += src.slice(last);

    const im = {};
    for (const k in indexMap) im[k] = indexMap[k].map(s => (s ? [...s] : []));
    return { code: out, meta: { indexMap: im, functions } };
  }

  return { instrument };
});
