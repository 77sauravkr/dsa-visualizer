// instrument-java.js — inserts Trace.* hooks into Java source and builds the DsaMain driver for an entry method.
const { getParser, fieldChildren, applyEdits, allIdents } = require('./ts.js');

const HOOKABLE = new Set(['expression_statement', 'local_variable_declaration', 'if_statement', 'for_statement', 'enhanced_for_statement',
  'while_statement', 'do_statement', 'return_statement', 'break_statement', 'continue_statement', 'throw_statement', 'try_statement',
  'try_with_resources_statement', 'switch_expression', 'switch_statement', 'assert_statement']);
const IMPORTS = 'import java.util.*;import java.util.function.*;import java.util.stream.*;';

async function analyzeJava(src, wantInstrument, entryName) {
  const parser = await getParser('java');
  const root = parser.parse(src).rootNode;
  const functions = []; const edits = []; let seq = 0;
  const ins = (pos, text) => edits.push({ pos, text, seq: seq++ });
  const scopes = [];
  let usesList = /\bListNode\b/.test(src), usesTree = /\bTreeNode\b/.test(src);
  let definesList = false, definesTree = false;

  const names = () => [...new Set(scopes.flat())];
  const hook = line => { const n = names(); return n.length ? `Trace.s(${line},"${n.join(',')}",new Object[]{${n.join(',')}});` : `Trace.s(${line},"",null);`; };

  // Arrays.sort(..), Collections.sort(..), list.sort(..) as a statement: add the n log n cost before it runs
  function wrapSort(stmt) {
    const call = stmt.namedChild(0);
    if (!call || call.type !== 'method_invocation') return;
    const name = call.childForFieldName('name'), obj = call.childForFieldName('object'), al = call.childForFieldName('arguments');
    if (!name || name.text !== 'sort' || !obj || !al) return;
    const args = []; for (let i = 0; i < al.namedChildCount; i++) args.push(al.namedChild(i));
    let cost = null;
    if (obj.text === 'Arrays' || obj.text === 'java.util.Arrays') cost = args.length >= 3 ? `Trace.sortCostN((long)(${args[2].text}) - (long)(${args[1].text}))` : args.length ? `Trace.sortCost(${args[0].text})` : null;
    else if (obj.text === 'Collections' || obj.text === 'java.util.Collections') cost = args.length ? `Trace.sortCost(${args[0].text})` : null;
    else cost = `Trace.sortCost(${obj.text})`;
    if (cost) { ins(stmt.startIndex, `{${cost};`); ins(stmt.endIndex, '}'); }
  }

  function stmtList(block) {
    const local = []; scopes.push(local);
    for (let i = 0; i < block.namedChildCount; i++) {
      const c = block.namedChild(i);
      if (!HOOKABLE.has(c.type)) { if (c.type === 'block') visitStmt(c); continue; }
      ins(c.startIndex, hook(c.startPosition.row + 1));
      if (c.type === 'expression_statement') wrapSort(c);
      visitStmt(c);
      if (c.type === 'local_variable_declaration') declNames(c, local);
    }
    scopes.pop();
  }
  function declNames(decl, out) {
    for (const d of fieldChildren(decl, 'declarator')) {
      const nm = d.childForFieldName('name'), val = d.childForFieldName('value');
      if (nm && val) out.push(nm.text);          // only variables that are definitely assigned
    }
  }
  function loopBody(body) {
    if (!body) return;
    if (body.type === 'block') { ins(body.startIndex + 1, 'Trace.it();'); stmtList(body); }
    else { ins(body.startIndex, '{Trace.it();' + hook(body.startPosition.row + 1)); ins(body.endIndex, '}'); visitStmt(body); }
  }
  function branch(stmt) {
    if (!stmt) return;
    if (stmt.type === 'block') { stmtList(stmt); return; }
    if (stmt.type === 'if_statement') { visitStmt(stmt); return; }
    ins(stmt.startIndex, '{' + hook(stmt.startPosition.row + 1)); ins(stmt.endIndex, '}'); visitStmt(stmt);
  }
  function visitStmt(n) {
    switch (n.type) {
      case 'block': stmtList(n); return;
      case 'if_statement': branch(n.childForFieldName('consequence')); branch(n.childForFieldName('alternative')); return;
      case 'for_statement': {
        const local = []; const init = n.childForFieldName('init');
        if (init && init.type === 'local_variable_declaration') declNames(init, local);
        scopes.push(local); loopBody(n.childForFieldName('body')); scopes.pop(); return;
      }
      case 'enhanced_for_statement': {
        const nm = n.childForFieldName('name'); scopes.push(nm ? [nm.text] : []); loopBody(n.childForFieldName('body')); scopes.pop(); return;
      }
      case 'while_statement': case 'do_statement': loopBody(n.childForFieldName('body')); return;
      case 'return_statement': {
        let e = null;
        for (let i = 0; i < n.namedChildCount; i++) { const c = n.namedChild(i); if (c.type !== 'line_comment' && c.type !== 'block_comment') { e = c; break; } }
        if (e) { ins(e.startIndex, 'Trace.ret('); ins(e.endIndex, ')'); }
        return;
      }
      case 'try_statement': {
        const b = n.childForFieldName('body'); if (b) stmtList(b);
        for (let i = 0; i < n.namedChildCount; i++) {
          const c = n.namedChild(i);
          if (c.type === 'catch_clause') {
            const local = []; const p = c.namedChildren.find(x => x.type === 'catch_formal_parameter');
            const nm = p && p.childForFieldName('name'); if (nm) local.push(nm.text);
            scopes.push(local); const body = c.childForFieldName('body'); if (body) stmtList(body); scopes.pop();
          } else if (c.type === 'finally_clause') { const body = c.namedChildren.find(x => x.type === 'block'); if (body) stmtList(body); }
        }
        return;
      }
      default: return;   // switch, lambdas, anonymous classes, expressions: left alone on purpose
    }
  }

  const classes = {};            // class name -> { fields: [{name, isStatic}], ctors: [{params, access}] } for class-design problems
  const accessOf = mods => (mods && /\bprivate\b/.test(mods.text)) ? 'private' : 'public';   // package-private is callable from the driver
  function parseParams(m) {
    const params = [];
    const pl = m.childForFieldName('parameters');
    if (pl) for (let i = 0; i < pl.namedChildCount; i++) {
      const p = pl.namedChild(i);
      if (p.type === 'formal_parameter') {
        const t = p.childForFieldName('type'), n = p.childForFieldName('name'), dim = p.childForFieldName('dimensions');
        params.push({ type: (t ? t.text : '') + (dim ? dim.text : ''), name: n ? n.text : null });
      } else if (p.type === 'spread_parameter') {
        const t = p.namedChildren.find(c => c !== undefined && c.type !== 'modifiers' && c.type !== 'variable_declarator');
        const vd = p.namedChildren.find(c => c.type === 'variable_declarator');
        params.push({ type: (t ? t.text : '') + '[]', name: vd && vd.childForFieldName('name') ? vd.childForFieldName('name').text : null });
      }
    }
    return params;
  }
  function handleMethod(m, cls) {
    const body = m.childForFieldName('body'); const nameNode = m.childForFieldName('name');
    if (!nameNode) return;
    const name = nameNode.text;
    const typeNode = m.childForFieldName('type');
    const mods = m.namedChildren.find(c => c.type === 'modifiers');
    const params = parseParams(m);
    const f = { name, cls, params, access: accessOf(mods), ret: typeNode ? typeNode.text : '', line: m.startPosition.row + 1, isStatic: !!mods && /\bstatic\b/.test(mods.text), isAbstract: !body };
    const isMain = name === 'main' && params.length === 1 && f.isStatic;
    if (isMain) f.program = true;                      // a whole program: runs with the Input box as System.in
    functions.push(f);
    if (!wantInstrument || !body || (isMain && entryName !== 'main')) return;
    const pn = params.filter(p => p.name).map(p => p.name);
    const nParams = pn.length;
    // the object's fields are shown too (they are the state of a design problem); static methods only see static fields
    const fl = cls && classes[cls] ? classes[cls].fields.filter(x => (!f.isStatic || x.isStatic) && !pn.includes(x.name)).map(x => x.name) : [];
    pn.push(...fl);
    scopes.push(pn.slice());
    ins(body.startIndex + 1, `Trace.enter("${name}",${f.line},"${pn.join(',')}",new Object[]{${pn.join(',')}},${nParams});try{`);
    stmtList(body);
    ins(body.endIndex - 1, '}finally{Trace.exit();}');
    scopes.pop();
  }

  function walk(n, cls) {
    switch (n.type) {
      case 'method_declaration': handleMethod(n, cls); return;
      case 'class_declaration': case 'interface_declaration': case 'enum_declaration': case 'record_declaration': {
        const nm = n.childForFieldName('name'); const name = nm ? nm.text : null;
        if (name === 'ListNode') definesList = true; if (name === 'TreeNode') definesTree = true;
        const cbody = n.childForFieldName('body');
        if (name && cbody && n.type === 'class_declaration') {
          const info = classes[name] = { name, fields: [], ctors: [] };
          for (let i = 0; i < cbody.namedChildCount; i++) {
            const c = cbody.namedChild(i);
            if (c.type !== 'field_declaration') continue;
            const mods = c.namedChildren.find(x => x.type === 'modifiers');
            for (const d of c.namedChildren) if (d.type === 'variable_declarator') { const nm = d.childForFieldName('name'); if (nm) info.fields.push({ name: nm.text, isStatic: !!mods && /\bstatic\b/.test(mods.text) }); }
          }
        }
        for (let i = 0; i < n.namedChildCount; i++) walk(n.namedChild(i), name || cls);
        return;
      }
      case 'constructor_declaration': {
        if (cls && classes[cls]) { const mods = n.namedChildren.find(c => c.type === 'modifiers'); classes[cls].ctors.push({ params: parseParams(n), access: accessOf(mods) }); }
        return;
      }
      case 'lambda_expression': case 'object_creation_expression': return;
      default: for (let i = 0; i < n.namedChildCount; i++) walk(n.namedChild(i), cls);
    }
  }
  walk(root, null);

  const idx = {};
  (function scan(n) {
    if (n.type === 'array_access') {
      const p = n.parent;
      const arr = p && p.type === 'array_access' && p.childForFieldName('array');
      if (!(arr && arr.id === n.id)) {
        const props = []; let cur = n;
        while (cur && cur.type === 'array_access') { props.unshift(cur.childForFieldName('index')); cur = cur.childForFieldName('array'); }
        if (cur && cur.type === 'identifier') {
          const dims = idx[cur.text] || (idx[cur.text] = []);
          props.forEach((ix, d) => { const set = dims[d] || (dims[d] = new Set()); if (ix) allIdents(ix, set); set.delete(cur.text); });
        }
      }
    }
    for (let i = 0; i < n.namedChildCount; i++) scan(n.namedChild(i));
  })(root);
  const indexMap = {};
  for (const k in idx) indexMap[k] = idx[k].map(s => (s ? [...s] : []));

  const code = wantInstrument ? applyEdits(src, edits) : src;
  const publicClass = (src.match(/public\s+(?:final\s+|abstract\s+)*(?:class|interface|enum|record)\s+(\w+)/) || [])[1] || null;
  return { code, functions, classes, indexMap, usesList, usesTree, definesList, definesTree, publicClass, hasError: root.hasError };
}

// ---------- type conversion code generation for the driver
function splitTop(s) {
  const out = []; let d = 0, cur = '';
  for (const ch of s) { if (ch === '<') d++; if (ch === '>') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; }
  if (cur) out.push(cur); return out;
}
function makeConv() {
  const methods = []; const memo = {}; let n = 0;
  const PRIM = { int: e => `(int)Trace.lng(${e})`, long: e => `Trace.lng(${e})`, short: e => `(short)Trace.lng(${e})`, byte: e => `(byte)Trace.lng(${e})`,
    float: e => `(float)Trace.dbl(${e})`, double: e => `Trace.dbl(${e})`, boolean: e => `Trace.bool(${e})`, char: e => `Trace.chr(${e})` };
  const BOX = { Integer: 'int', Long: 'long', Short: 'short', Byte: 'byte', Float: 'float', Double: 'double', Boolean: 'boolean', Character: 'char' };
  function conv(type, e) {
    type = type.replace(/\s+/g, '').replace(/\.\.\./g, '[]');
    if (type.endsWith('[]')) {
      const inner = type.slice(0, -2), key = type;
      if (!memo[key]) {
        const name = 'arr' + (n++); memo[key] = name;
        let base = inner, extra = '';
        while (base.endsWith('[]')) { base = base.slice(0, -2); extra += '[]'; }
        if (base.includes('<')) throw new Error('unsupported parameter type: ' + type);
        methods.push(`static ${type} ${name}(Object e) { List<Object> l = Trace.list(e); ${type} r = new ${base}[l.size()]${extra}; for (int i = 0; i < r.length; i++) r[i] = ${conv(inner, 'l.get(i)')}; return r; }`);
      }
      return `${memo[key]}(${e})`;
    }
    const m = type.match(/^([\w.]+)(?:<(.*)>)?$/);
    if (!m) throw new Error('unsupported parameter type: ' + type);
    const base = m[1].split('.').pop(), args = m[2] ? splitTop(m[2]) : [];
    if (PRIM[base]) return PRIM[base](e);
    if (BOX[base]) return `(${e} == null ? null : (${base})${PRIM[BOX[base]](e)})`;
    if (base === 'String') return `((String) ${e})`;
    if (base === 'ListNode') return `listFrom(${e})`;
    if (base === 'TreeNode') return `treeFrom(${e})`;
    if (['List', 'ArrayList', 'LinkedList', 'Collection', 'Iterable', 'Set', 'HashSet', 'TreeSet', 'LinkedHashSet'].includes(base)) {
      const key = type;
      if (!memo[key]) {
        const name = 'col' + (n++); memo[key] = name;
        const isSet = /Set$/.test(base);
        const impl = base === 'LinkedList' ? 'LinkedList' : base === 'TreeSet' ? 'TreeSet' : base === 'LinkedHashSet' ? 'LinkedHashSet' : isSet ? 'HashSet' : 'ArrayList';
        const el = args[0] || 'Object';
        const ret = (['List', 'ArrayList', 'LinkedList', 'Collection', 'Iterable'].includes(base) && base !== 'LinkedList' && base !== 'ArrayList') ? type : type;
        methods.push(`static ${ret} ${name}(Object e) { ${ret} r = new ${impl}<>(); for (Object x : Trace.list(e)) r.add(${el === 'Object' ? 'x' : conv(el, 'x')}); return r; }`);
      }
      return `${memo[key]}(${e})`;
    }
    throw new Error('unsupported parameter type: ' + type + ' (use int, long, double, boolean, char, String, arrays, List, Set, ListNode, TreeNode)');
  }
  return { conv, methods };
}

function buildDriver(entry, a) {
  const { conv, methods } = makeConv();
  const ps = entry.params;
  const convs = ps.map((p, i) => `final ${p.type} p${i} = ${conv(p.type, `jargs.get(${i})`)};`).join(' ');
  const args = ps.map((_, i) => 'p' + i).join(', ');
  const isVoid = entry.ret.trim() === 'void';
  const target = entry.isStatic ? entry.cls : 'obj';
  const callBody = isVoid ? `${target}.${entry.name}(${args}); return Trace.VOID;` : `return ${target}.${entry.name}(${args});`;
  let helpers = '';
  if (a.usesList && !a.definesList) helpers += 'class ListNode { int val; ListNode next; ListNode() {} ListNode(int val) { this.val = val; } ListNode(int val, ListNode next) { this.val = val; this.next = next; } }\n';
  if (a.usesTree && !a.definesTree) helpers += 'class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int val) { this.val = val; } TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }\n';
  let lt = '';
  if (a.usesList) lt += 'static ListNode listFrom(Object e) { ListNode d = new ListNode(0), t = d; for (Object x : Trace.list(e)) { t.next = new ListNode((int) Trace.lng(x)); t = t.next; } return d.next; }\n';
  else lt += 'static Object listFrom(Object e) { return null; }\n';
  if (a.usesTree) lt += `static TreeNode treeFrom(Object e) {
    List<Object> j = Trace.list(e); if (j.isEmpty() || j.get(0) == null) return null;
    TreeNode root = new TreeNode((int) Trace.lng(j.get(0))); ArrayDeque<TreeNode> q = new ArrayDeque<>(); q.add(root); int i = 1;
    while (!q.isEmpty() && i < j.size()) { TreeNode n = q.poll();
      if (i < j.size() && j.get(i) != null) { n.left = new TreeNode((int) Trace.lng(j.get(i))); q.add(n.left); } i++;
      if (i < j.size() && j.get(i) != null) { n.right = new TreeNode((int) Trace.lng(j.get(i))); q.add(n.right); } i++; }
    return root; }\n`;
  else lt += 'static Object treeFrom(Object e) { return null; }\n';
  const ctor = entry.isStatic ? '' : `final ${entry.cls} obj = new ${entry.cls}();`;
  return `import java.util.*;
${helpers}public class DsaMain {
${lt}${methods.join('\n')}
  public static void main(String[] argv) throws Exception {
    Trace.drive(argv, (jargs) -> {
      if (jargs.size() < ${ps.length}) throw new RuntimeException("this method takes ${ps.length} argument(s) but " + jargs.size() + " were given");
      ${convs}
      ${ps.length ? `Trace.setBaseline(${args});` : ''}
      ${ctor}
      return new Trace.Prepared() {
        public Object call() throws Throwable { ${callBody} }
        public Object[] args() { return new Object[]{${args}}; }
      };
    });
  }
}
`;
}

// Whole programs that read System.in: the Input box is their keyboard, the printed output is the result.
function buildProgramDriver(entry, a) {
  return `import java.util.*;
public class DsaMain {
  public static void main(String[] argv) throws Exception {
    Trace.drive(argv, (jargs) -> {
      final String input = jargs.size() > 0 && jargs.get(0) != null ? String.valueOf(jargs.get(0)) : "";
      return new Trace.Prepared() {
        public Object call() throws Throwable {
          java.io.InputStream oldIn = System.in; java.io.PrintStream oldOut = System.out;
          java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
          System.setIn(new java.io.ByteArrayInputStream(input.getBytes("UTF-8")));
          System.setOut(new java.io.PrintStream(bos, true, "UTF-8"));
          try { ${entry.cls}.main(new String[0]); } finally { System.out.flush(); System.setIn(oldIn); System.setOut(oldOut); }
          String out = bos.toString("UTF-8"); System.out.print(out); System.out.flush();
          return out;
        }
        public Object[] args() { return new Object[]{}; }
      };
    });
  }
}
`;
}

// Class-design problems: [ops, args] in, list of return values out (see the C++ driver).
function buildDesignDriver(info, a) {
  const { conv, methods } = makeConv();
  const cls = info.name;
  const tryBranch = (params, build) => {
    try { return build(params.map((p, i) => ({ decl: `final ${p.type} p${i} = ${conv(p.type, `a.get(${i})`)};`, name: 'p' + i }))); } catch (e) { return ''; }
  };
  const ctorBranches = (info.ctors.length ? info.ctors.filter(c => c.access === 'public') : [{ params: [] }]).map(c => tryBranch(c.params, ps =>
    `if (!done && a.size() == ${c.params.length}) { ${ps.map(x => x.decl).join(' ')} obj = new ${cls}(${ps.map(x => x.name).join(', ')}); done = true; }`)).filter(Boolean);
  const seen = new Set();
  const calls = a.functions.filter(f => f.cls === cls && f.access === 'public' && !f.isStatic && !f.isAbstract).filter(f => { const k = f.name + '/' + f.params.length; if (seen.has(k)) return false; seen.add(k); return true; })
    .map(f => tryBranch(f.params, ps => {
      const call = `obj.${f.name}(${ps.map(x => x.name).join(', ')})`;
      return `if (!done && op.equals("${f.name}") && a.size() == ${f.params.length}) { ${ps.map(x => x.decl).join(' ')} ${f.ret.trim() === 'void' ? `${call}; out.add(null);` : `out.add(${call});`} done = true; }`;
    })).filter(Boolean);
  let helpers = '';
  if (a.usesList && !a.definesList) helpers += 'class ListNode { int val; ListNode next; ListNode() {} ListNode(int val) { this.val = val; } ListNode(int val, ListNode next) { this.val = val; this.next = next; } }\n';
  if (a.usesTree && !a.definesTree) helpers += 'class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int val) { this.val = val; } TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }\n';
  const lt = 'static Object listFrom(Object e) { return null; }\nstatic Object treeFrom(Object e) { return null; }\n';
  return `import java.util.*;
${helpers}public class DsaMain {
${a.usesList || a.usesTree ? '' : lt}${methods.join('\n')}
  public static void main(String[] argv) throws Exception {
    Trace.drive(argv, (jargs) -> {
      if (jargs.size() < 2) throw new RuntimeException("a design problem takes two inputs: the list of operations, then the list of their arguments");
      final List<Object> ops = Trace.list(jargs.get(0)); final List<Object> al = Trace.list(jargs.get(1));
      if (ops.size() != al.size()) throw new RuntimeException("the operations list and the arguments list must have the same length");
      return new Trace.Prepared() {
        public Object call() throws Throwable {
          List<Object> out = new ArrayList<>(); ${cls} obj = null;
          for (int i = 0; i < ops.size(); i++) {
            String op = String.valueOf(ops.get(i)); List<Object> a = Trace.list(al.get(i)); boolean done = false;
            if (i == 0) {
              ${ctorBranches.join(' ')}
              if (!done) throw new RuntimeException("no public constructor of ${cls} takes " + a.size() + " argument(s)");
              out.add(null);
            } else {
              ${calls.join(' ')}
              if (!done) throw new RuntimeException("${cls} has no public method \\"" + op + "\\" taking " + a.size() + " argument(s)");
            }
          }
          return out;
        }
        public Object[] args() { return new Object[]{}; }
      };
    });
  }
}
`;
}

async function buildJava(src, entryName, instrument) {
  const a = await analyzeJava(src, instrument, entryName);
  const entry = a.functions.find(f => f.name === entryName && !f.isAbstract);
  const design = !entry && a.classes[entryName] ? a.classes[entryName] : null;
  if (!entry && !design) throw new Error(`Method "${entryName}" was not found in your Java code.`);
  const driver = design ? buildDesignDriver(design, a) : entry.program ? buildProgramDriver(entry, a) : buildDriver(entry, a);
  const userFile = (a.publicClass || 'UserCode') + '.java';
  return { userFile, user: IMPORTS + a.code, driver, entry: entry || { name: entryName, design: true }, functions: a.functions, indexMap: a.indexMap };
}
async function listJava(src) {
  const a = await analyzeJava(src, false);
  const fns = a.functions.filter(f => !f.isAbstract);
  const designs = Object.values(a.classes).filter(c => !/^(ListNode|TreeNode)$/.test(c.name) && fns.some(f => f.cls === c.name && f.access === 'public' && !f.isStatic))
    .map(c => ({ name: c.name, cls: c.name, params: [], design: true, ret: '', line: 0 }));
  return { functions: fns.concat(designs), indexMap: a.indexMap, hasError: a.hasError };
}

module.exports = { buildJava, listJava };
