// instrument-cpp.js — inserts dsa:: hooks into C++ source and builds the driver (main) for an entry function.
const { getParser, fieldChildren, applyEdits, firstIdent, allIdents } = require('./ts.js');

const SKIP_NAMES = new Set(['main']);
const HOOKABLE = new Set(['expression_statement', 'declaration', 'if_statement', 'for_statement', 'for_range_loop', 'while_statement',
  'do_statement', 'return_statement', 'break_statement', 'continue_statement', 'throw_statement', 'try_statement', 'switch_statement', 'goto_statement']);

function unwrapDeclarator(d) {
  const info = { ptr: 0, ref: false, rref: false, array: false, node: d };
  while (d) {
    if (d.type === 'pointer_declarator') { info.ptr++; d = d.childForFieldName('declarator') || d.namedChild(d.namedChildCount - 1); }
    else if (d.type === 'reference_declarator') { info.ref = true; if (d.text.startsWith('&&')) info.rref = true; d = d.namedChild(0); }
    else if (d.type === 'array_declarator') { info.array = true; d = d.childForFieldName('declarator'); }
    else if (d.type === 'init_declarator' || d.type === 'optional_parameter_declaration') d = d.childForFieldName('declarator');
    else break;
  }
  info.node = d;
  return info;
}

function declNames(declNode, out) {
  // names introduced by a declaration / for-init / range-for (local scope: a "function declarator" is really a variable)
  for (const d of fieldChildren(declNode, 'declarator')) {
    if (d.type === 'structured_binding_declarator') { allIdents(d, new Set()).forEach(n => out.push(n)); continue; }
    const i = unwrapDeclarator(d);
    let n = i.node;
    if (n && n.type === 'init_declarator') n = n.childForFieldName('declarator');
    if (n && n.type === 'structured_binding_declarator') { allIdents(n, new Set()).forEach(x => out.push(x)); continue; }
    const id = firstIdent(n);
    if (id) out.push(id.text);
  }
}

async function analyzeCpp(src, wantInstrument, entryName) {
  const parser = await getParser('cpp');
  const tree = parser.parse(src);
  const root = tree.rootNode;
  const functions = [];
  const edits = []; let seq = 0;
  const ins = (pos, text) => edits.push({ pos, text, seq: seq++ });
  const scopes = [];
  let curRet = '';
  let hasMain = false;
  let usesList = /\bListNode\b/.test(src), usesTree = /\bTreeNode\b/.test(src);
  let definesList = false, definesTree = false;

  const hookNames = () => [...new Set(scopes.flat())].filter(n => !/^__dsa/.test(n));
  const hook = line => `dsa::S(${line},[&](dsa::Snap& __dsa_s){${hookNames().map(n => `__dsa_s.v("${n}",${n});`).join('')}});`;

  // sort(a, b) / std::stable_sort(a, b, cmp) / list.sort() as a statement: add its n log n cost before it runs
  function wrapSort(stmt) {
    const call = stmt.namedChild(0);
    if (!call || call.type !== 'call_expression') return;
    const fn = call.childForFieldName('function'), al = call.childForFieldName('arguments');
    if (!fn || !al) return;
    const args = []; for (let i = 0; i < al.namedChildCount; i++) args.push(al.namedChild(i));
    const nm = fn.type === 'qualified_identifier' ? fn.text.split('::').pop() : fn.type === 'identifier' ? fn.text : null;
    if (nm && /^(sort|stable_sort)$/.test(nm) && args.length >= 2) { ins(stmt.startIndex, `{dsa::sort_cost(${args[0].text}, ${args[1].text});`); ins(stmt.endIndex, '}'); }
    else if (fn.type === 'field_expression' && args.length === 0) {
      const f = fn.childForFieldName('field'), obj = fn.childForFieldName('argument');
      if (f && f.text === 'sort' && obj) { ins(stmt.startIndex, `{dsa::sort_cost_c(${obj.text});`); ins(stmt.endIndex, '}'); }
    }
  }

  function stmtList(block) {
    const names = []; scopes.push(names);
    for (let i = 0; i < block.namedChildCount; i++) {
      const c = block.namedChild(i);
      if (!HOOKABLE.has(c.type)) { if (c.type === 'compound_statement') visitStmt(c); continue; }
      let hookable = true;
      if (c.type === 'declaration' && fieldChildren(c, 'declarator').length === 0) hookable = false;
      if (hookable) ins(c.startIndex, hook(c.startPosition.row + 1));
      if (c.type === 'expression_statement') wrapSort(c);
      visitStmt(c);
      if (c.type === 'declaration') declNames(c, names);
    }
    scopes.pop();
  }
  function loopBody(body) {
    if (!body) return;
    if (body.type === 'compound_statement') { ins(body.startIndex + 1, 'dsa::It();'); stmtList(body); }
    else {
      ins(body.startIndex, '{dsa::It();' + hook(body.startPosition.row + 1));
      ins(body.endIndex, '}');
      visitStmt(body);
    }
  }
  function branch(stmt) {
    if (!stmt) return;
    if (stmt.type === 'else_clause') stmt = stmt.namedChild(0);
    if (!stmt) return;
    if (stmt.type === 'compound_statement') { stmtList(stmt); return; }
    if (stmt.type === 'if_statement') { visitStmt(stmt); return; }
    ins(stmt.startIndex, '{' + hook(stmt.startPosition.row + 1));
    ins(stmt.endIndex, '}');
    visitStmt(stmt);
  }
  function visitStmt(n) {
    switch (n.type) {
      case 'compound_statement': stmtList(n); return;
      case 'if_statement': branch(n.childForFieldName('consequence')); branch(n.childForFieldName('alternative')); return;
      case 'for_statement': {
        const names = []; const init = n.childForFieldName('initializer');
        if (init && init.type === 'declaration') declNames(init, names);
        scopes.push(names); loopBody(n.childForFieldName('body')); scopes.pop(); return;
      }
      case 'for_range_loop': {
        const names = []; declNames(n, names);
        scopes.push(names); loopBody(n.childForFieldName('body')); scopes.pop(); return;
      }
      case 'while_statement': case 'do_statement': loopBody(n.childForFieldName('body')); return;
      case 'return_statement': {
        let e = null;
        for (let i = 0; i < n.namedChildCount; i++) { const c = n.namedChild(i); if (c.type !== 'comment') { e = c; break; } }
        if (e && e.type !== 'initializer_list') { ins(e.startIndex, 'dsa::ret('); ins(e.endIndex, ')'); }
        else if (e && curRet && !/\bauto\b|\bvoid\b|decltype/.test(curRet) && !/&/.test(curRet)) { ins(e.startIndex, `dsa::retv<${curRet}>(`); ins(e.endIndex, ')'); }
        return;
      }
      case 'try_statement': {
        const b = n.childForFieldName('body'); if (b) stmtList(b);
        for (let i = 0; i < n.namedChildCount; i++) {
          const c = n.namedChild(i);
          if (c.type === 'catch_clause') {
            const names = []; const ps = c.childForFieldName('parameters');
            if (ps) for (let k = 0; k < ps.namedChildCount; k++) declNames2(ps.namedChild(k), names);
            scopes.push(names); const body = c.childForFieldName('body'); if (body) stmtList(body); scopes.pop();
          }
        }
        return;
      }
      default: return;  // switch bodies, lambdas, expressions: left alone on purpose
    }
  }
  function declNames2(param, out) {
    const d = param.childForFieldName('declarator'); if (!d) return;
    const id = firstIdent(unwrapDeclarator(d).node); if (id) out.push(id.text);
  }

  const classes = {};            // class name -> { fields, ctors, struct } : used to drive class-design problems (LRUCache, MinStack, ...)
  function parseParams(d) {
    const params = [];
    const pl = d.childForFieldName('parameters');
    if (pl) for (let i = 0; i < pl.namedChildCount; i++) {
      const p = pl.namedChild(i);
      if (p.type !== 'parameter_declaration' && p.type !== 'optional_parameter_declaration') continue;
      const t = p.childForFieldName('type'); const dd = p.childForFieldName('declarator');
      const info = dd ? unwrapDeclarator(dd) : { ptr: 0, ref: false, rref: false, array: false, node: null };
      const id = info.node ? firstIdent(info.node) : null;
      const isConst = p.namedChildren.some(c => c.type === 'type_qualifier' && c.text === 'const');
      params.push({ type: t ? t.text : '', name: id ? id.text : null, ptr: info.ptr, ref: info.ref, rref: info.rref, isConst, array: info.array });
    }
    return params;
  }
  function handleFunction(fn, cls, access) {
    let d = fn.childForFieldName('declarator');
    const wrap = unwrapDeclarator(d); d = wrap.node;
    if (!d || d.type !== 'function_declarator') return;
    const nameNode = d.childForFieldName('declarator');
    if (!nameNode) return;
    let name = nameNode.text;
    if (nameNode.type === 'qualified_identifier') name = nameNode.text.split('::').pop();
    if (nameNode.type === 'operator_name' || nameNode.type === 'destructor_name' || name.startsWith('~') || name.startsWith('operator')) return;
    if (cls && name === cls) {                                        // constructor
      if (classes[cls]) classes[cls].ctors.push({ params: parseParams(d), access: access || 'public' });
      return;
    }
    if (SKIP_NAMES.has(name)) { hasMain = true; if (entryName !== 'main') return; }
    const body = fn.childForFieldName('body');
    if (!body || body.type !== 'compound_statement') return;
    const ctor = fn.namedChildren.some(c => c.type === 'field_initializer_list');
    if (ctor) return;
    const typeNode = fn.childForFieldName('type');
    const quals = fn.namedChildren.filter(c => c.type === 'type_qualifier' || c.type === 'storage_class_specifier').map(c => c.text);
    const params = parseParams(d);
    const f = { name, cls: cls || null, params, access: access || 'public', ret: typeNode ? typeNode.text + '*'.repeat(wrap.ptr) : '', line: fn.startPosition.row + 1,
      isStatic: quals.includes('static'), constexpr: quals.includes('constexpr') || quals.includes('consteval') };
    functions.push(f);
    if (!wantInstrument || f.constexpr) return;
    const names = f.params.filter(p => p.name).map(p => p.name);
    // member functions also show the object's fields (that is the whole point of a design problem)
    const fields = cls && classes[cls] && !f.isStatic ? classes[cls].fields.filter(x => !names.includes(x)) : [];
    names.push(...fields);
    scopes.push(names.slice());
    curRet = f.ret;
    ins(body.startIndex + 1, `dsa::Frame __dsa_f("${name}",${f.line},${f.params.filter(p => p.name).length},[&](dsa::Snap& __dsa_s){${names.map(n => `__dsa_s.v("${n}",${n});`).join('')}});`);
    stmtList(body);
    scopes.pop();
  }

  function walk(n, cls) {
    switch (n.type) {
      case 'function_definition': handleFunction(n, cls); return;
      case 'class_specifier': case 'struct_specifier': {
        const nm = n.childForFieldName('name'); const name = nm ? nm.text : null;
        const body = n.childForFieldName('body');
        if (body) { if (name === 'ListNode') definesList = true; if (name === 'TreeNode') definesTree = true; }
        if (body && name) {
          const info = classes[name] = { name, struct: n.type === 'struct_specifier', fields: [], ctors: [] };
          for (let i = 0; i < body.namedChildCount; i++) {
            const c = body.namedChild(i);
            if (c.type !== 'field_declaration') continue;
            // a "static const int" never changes and has no address to read, so showing it would break the build
            if (/^\s*(?:(?:inline|const|constexpr)\s+)*static\b[^=;(]*\bconst/.test(c.text) || /^\s*(?:static\s+)?(?:const|constexpr)\s+static\b/.test(c.text)) continue;
            for (const dcl of fieldChildren(c, 'declarator')) {
              const u = unwrapDeclarator(dcl).node;
              if (!u || u.type === 'function_declarator') continue;
              let id = u.type === 'field_identifier' ? u : null;
              if (!id) (function f(x) { if (!id && x) { if (x.type === 'field_identifier') id = x; else for (let k = 0; k < x.namedChildCount; k++) f(x.namedChild(k)); } })(u);
              if (id) info.fields.push(id.text);
            }
          }
          let access = info.struct ? 'public' : 'private';
          for (let i = 0; i < body.namedChildCount; i++) {
            const c = body.namedChild(i);
            if (c.type === 'access_specifier') { access = c.text.replace(':', '').trim(); continue; }
            if (c.type === 'function_definition') handleFunction(c, name, access); else walk(c, name);
          }
          return;
        }
        for (let i = 0; i < n.namedChildCount; i++) walk(n.namedChild(i), name || cls);
        return;
      }
      case 'lambda_expression': return;
      default: for (let i = 0; i < n.namedChildCount; i++) walk(n.namedChild(i), cls);
    }
  }
  walk(root, null);

  // which variables index which arrays (pointer arrows in the UI)
  const idx = {};
  (function scan(n) {
    if (n.type === 'subscript_expression') {
      const p = n.parent;
      const inner = p && p.type === 'subscript_expression' && p.childForFieldName('argument') && p.childForFieldName('argument').id === n.id;
      if (!inner) {
        const props = []; let cur = n;
        while (cur && cur.type === 'subscript_expression') {
          const ix = cur.childForFieldName('indices') || cur.childForFieldName('index') || cur.namedChild(1);
          props.unshift(ix); cur = cur.childForFieldName('argument');
        }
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

  const hasError = root.hasError;
  const code = wantInstrument ? applyEdits(src, edits) : src;
  return { code, functions, classes, hasMain, indexMap, usesList, usesTree, definesList, definesTree, hasError };
}

function pickEntry(functions, entryName) {
  const cands = functions.filter(f => f.name === entryName);
  return cands.length ? cands[0] : null;
}

const LIST_DEF = 'struct ListNode { int val; ListNode *next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode *next) : val(x), next(next) {} };\n';
const TREE_DEF = 'struct TreeNode { int val; TreeNode *left; TreeNode *right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode *left, TreeNode *right) : val(x), left(left), right(right) {} };\n';

function listTreeHelpers(info) {
  let s = 'namespace dsa {\n';
  if (info.usesList) s += `
ListNode* list_from(const J& j) { ListNode* head = nullptr; ListNode* tail = nullptr; for (auto& e : j.a) { ListNode* n = new ListNode((int)e.i); if (!head) head = tail = n; else { tail->next = n; tail = n; } } return head; }
string ser_list(ListNode* p) { if (!p) return "null"; string o = "{\\"t\\":\\"a\\",\\"c\\":\\"list\\",\\"v\\":["; size_t n = 0, total = 0; for (ListNode* q = p; q && total < 100000; q = q->next) { total++; if (n < 64) { if (n++) o += ','; o += std::to_string(q->val); } } return o + "],\\"n\\":" + std::to_string(total) + "}"; }
size_t cells_list(ListNode* p) { size_t c = 0; for (ListNode* q = p; q && c < 200000; q = q->next) c += 2; return c; }
`;
  else s += 'ListNode* list_from(const J&) { return nullptr; } string ser_list(ListNode*) { return "null"; } size_t cells_list(ListNode*) { return 0; }\n';
  if (info.usesTree) s += `
TreeNode* tree_from(const J& j) {
  if (j.a.empty() || j.a[0].k == J::Null) return nullptr;
  TreeNode* root = new TreeNode((int)j.a[0].i); std::deque<TreeNode*> q{root}; size_t i = 1;
  while (!q.empty() && i < j.a.size()) {
    TreeNode* n = q.front(); q.pop_front();
    if (i < j.a.size() && j.a[i].k != J::Null) { n->left = new TreeNode((int)j.a[i].i); q.push_back(n->left); } i++;
    if (i < j.a.size() && j.a[i].k != J::Null) { n->right = new TreeNode((int)j.a[i].i); q.push_back(n->right); } i++;
  }
  return root;
}
string ser_tree(TreeNode* p) {
  if (!p) return "null";
  string o = "{\\"t\\":\\"a\\",\\"c\\":\\"tree\\",\\"v\\":["; vector<string> vals; size_t total = 0;
  std::deque<TreeNode*> q{p}; while (!q.empty() && vals.size() < 63 && total < 100000) { TreeNode* n = q.front(); q.pop_front(); if (!n) { vals.push_back("null"); continue; } total++; vals.push_back(std::to_string(n->val)); q.push_back(n->left); q.push_back(n->right); }
  while (!vals.empty() && vals.back() == "null") vals.pop_back();
  for (size_t i = 0; i < vals.size(); i++) { if (i) o += ','; o += vals[i]; }
  return o + "],\\"n\\":" + std::to_string(vals.size()) + "}"; }
size_t cells_tree(TreeNode* p) { size_t c = 0; std::vector<TreeNode*> st{p}; while (!st.empty() && c < 300000) { TreeNode* n = st.back(); st.pop_back(); if (!n) continue; c += 3; st.push_back(n->left); st.push_back(n->right); } return c; }
`;
  else s += 'TreeNode* tree_from(const J&) { return nullptr; } string ser_tree(TreeNode*) { return "null"; } size_t cells_tree(TreeNode*) { return 0; }\n';
  return s + '}\n';
}

// Class-design problems: input is [ops, args] like LeetCode ("LRUCache","put","get" / [[2],[1,1],[1]]); the first op builds the object,
// every other op calls the public method of that name, and the output is the list of return values (null for void).
const supportedParam = p => !(p.ptr > 0 && !/^(ListNode|TreeNode)$/.test(p.type.trim())) && !p.rref;
function buildDesignDriver(info, methods) {
  const cls = info.name;
  const branch = (params, body) => {
    const conv = params.map((p, i) => `auto a${i} = dsa::from<${p.type + '*'.repeat(p.ptr)}>(a[${i}]);`).join(' ');
    return `{ ${conv} ${body(params.map((_, i) => 'a' + i).join(', '))} done = true; }`;
  };
  const pubCtors = info.ctors.filter(c => c.access === 'public' && c.params.every(supportedParam));
  const ctorBranches = pubCtors.map(c => `if (!done && a.size() == ${c.params.length}) ${branch(c.params, args => `obj.reset(new ${cls}(${args}));`)}`);
  if (!info.ctors.length) ctorBranches.push(`if (!done && a.empty()) { obj.reset(new ${cls}()); done = true; }`);
  const seen = new Set();
  const ms = methods.filter(f => f.cls === cls && f.access === 'public' && !f.isStatic && f.params.every(supportedParam)).filter(f => { const k = f.name + '/' + f.params.length; if (seen.has(k)) return false; seen.add(k); return true; });
  const callBranches = ms.map(f => `if (!done && op == "${f.name}" && a.size() == ${f.params.length}) ` + branch(f.params, args =>
    f.ret.trim() === 'void' ? `obj->${f.name}(${args});` : `auto r = obj->${f.name}(${args}); if (ser) { piece.clear(); dsa::ser(piece, r, 0); }`));
  return `
static void dsa_run(const std::vector<dsa::J>& args, bool ser, std::string& res, std::string& after) {
  if (args.size() < 2) throw std::runtime_error("a design problem takes two inputs: the list of operations, then the list of their arguments");
  const auto& ops = args[0].a; const auto& al = args[1].a;
  if (ops.size() != al.size()) throw std::runtime_error("the operations list and the arguments list must have the same length");
  std::unique_ptr<${cls}> obj; std::string out = "{\\"t\\":\\"a\\",\\"n\\":" + std::to_string(ops.size()) + ",\\"v\\":[";
  for (size_t i = 0; i < ops.size(); i++) {
    const std::string& op = ops[i].s; const auto& a = al[i].a;
    std::string piece = "null"; bool done = false;
    if (i == 0) {
      ${ctorBranches.join(' ')}
      if (!done) throw std::runtime_error("no public constructor of ${cls} takes " + std::to_string(a.size()) + " argument(s)");
    } else {
      ${callBranches.join(' ')}
      if (!done) throw std::runtime_error("${cls} has no public method \"" + op + "\" taking " + std::to_string(a.size()) + " argument(s)");
    }
    if (i) out += ','; out += piece;
  }
  out += "]}";
  if (ser) { res = out; after = "null"; }
}
static double dsa_time(const std::vector<dsa::J>& args) {
  auto t0 = std::chrono::steady_clock::now();
  std::string r, af; dsa_run(args, false, r, af);
  return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
}
int main(int argc, char** argv) { return dsa::drive(argc, argv, dsa_run, dsa_time); }
`;
}

// Whole programs that read the keyboard (cin / scanf / getline): the Input box is the program's stdin, its output is the result.
function buildProgramDriver(entry) {
  const call = entry.params.length ? '__dsa_user_main(1, av)' : '__dsa_user_main()';
  return `
#include <unistd.h>
#include <fcntl.h>
static void dsa_run(const std::vector<dsa::J>& args, bool ser, std::string& res, std::string& after) {
  std::string input = args.empty() ? std::string() : args[0].s;
  char tin[] = "/tmp/dsa-in-XXXXXX"; int fi = mkstemp(tin); if (fi >= 0) { if (write(fi, input.data(), input.size()) < 0) {} close(fi); }
  if (!freopen(tin, "r", stdin)) throw std::runtime_error("could not prepare the program's input");
  unlink(tin); std::cin.clear();
  char tout[] = "/tmp/dsa-out-XXXXXX"; int fo = mkstemp(tout);
  fflush(stdout); std::cout.flush(); int saved = dup(1); dup2(fo, 1); close(fo);
  auto restore = [&]() { std::cout.flush(); fflush(stdout); dup2(saved, 1); close(saved); };
  char* av[] = {(char*)"prog", nullptr}; (void)av;
  try { ${call}; } catch (...) { restore(); unlink(tout); throw; }
  restore();
  std::string output; { FILE* f = fopen(tout, "rb"); if (f) { char buf[4096]; size_t n; while ((n = fread(buf, 1, sizeof buf, f)) > 0 && output.size() < 200000) output.append(buf, n); fclose(f); } }
  unlink(tout);
  fwrite(output.data(), 1, output.size(), stdout); fflush(stdout);     // keep it in the program-output panel too
  if (ser) { res.clear(); dsa::jstr(res, output, 100000); after = "null"; }
}
static double dsa_time(const std::vector<dsa::J>&) { return 0; }
int main(int argc, char** argv) { return dsa::drive(argc, argv, dsa_run, dsa_time); }
`;
}

function buildDriver(entry) {
  const ps = entry.params;
  const types = ps.map(p => p.type + '*'.repeat(p.ptr));
  // C arrays and raw pointers to numbers ("int arr[]", "int* a") are backed by a vector the driver owns
  const PRIM = /^(?:unsigned\s+|signed\s+)?(?:int|long|long long|short|double|float|bool|size_t|int64_t|int32_t|uint64_t|uint32_t)$/;
  const raw = ps.map(p => PRIM.test(p.type.trim()) && ((p.array && p.ptr === 0) || p.ptr === 1));
  const v = i => (raw[i] ? 'buf' + i : 'a' + i);
  const conv = ps.map((p, i) => raw[i]
    ? `auto buf${i} = dsa::from<std::vector<${p.type}>>(args[${i}]); ${p.type}* a${i} = buf${i}.data();`
    : `auto a${i} = dsa::from<${types[i]}>(args[${i}]);`).join(' ');
  const callArgs = ps.map((p, i) => p.rref ? `std::move(a${i})` : `a${i}`).join(', ');
  const ctor = entry.cls ? `${entry.cls} obj;` : '';
  const call = (entry.cls ? `obj.${entry.name}(${callArgs})` : `${entry.name}(${callArgs})`);
  const isVoid = entry.ret.trim() === 'void';
  const check = `if (args.size() < ${ps.length}) throw std::runtime_error("this function takes ${ps.length} argument(s) but ${'"'} + std::to_string(args.size()) + ${'"'} were given");`;
  const afterSer = `after = "["; ${ps.map((p, i) => `${i ? 'after += ","; ' : ''}dsa::ser(after, ${v(i)}, 0);`).join(' ')} after += "]";`;
  const baseline = ps.length ? `dsa::set_baseline(dsa::cells_sum(${ps.map((_, i) => v(i)).join(', ')}));` : '';
  const callStmt = isVoid ? `${ctor} ${call};` : `${ctor} auto r = ${call};`;
  const resSer = isVoid ? (ps.length ? `dsa::ser(res, ${v(0)}, 0);` : 'res = "{\\"t\\":\\"u\\"}";') : 'dsa::ser(res, r, 0);';
  return `
static void dsa_run(const std::vector<dsa::J>& args, bool ser, std::string& res, std::string& after) {
  ${check}
  ${conv}
  ${baseline}
  ${callStmt}
  if (ser) { res.clear(); ${resSer} ${afterSer} }
}
static double dsa_time(const std::vector<dsa::J>& args) {
  ${conv}
  auto t0 = std::chrono::steady_clock::now();
  ${callStmt}
  return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
}
int main(int argc, char** argv) { return dsa::drive(argc, argv, dsa_run, dsa_time); }
`;
}

// Full translation unit. Line numbers of the user's code are preserved with #line.
async function buildCpp(src, entryName, instrument) {
  const a = await analyzeCpp(src, instrument, entryName);
  const entry = pickEntry(a.functions, entryName);
  const design = !entry && a.classes[entryName] ? a.classes[entryName] : null;
  if (!entry && !design) throw new Error(`Function "${entryName}" was not found in your C++ code.`);
  let pre = '#include "dsa.h"\n#include <memory>\nusing namespace std;\n';
  if (a.usesList && !a.definesList) pre += LIST_DEF;
  if (a.usesTree && !a.definesTree) pre += TREE_DEF;
  const full = pre + '#define main __dsa_user_main\n#line 1\n' + a.code + '\n#undef main\n#line 1000000\n' + listTreeHelpers(a) + (design ? buildDesignDriver(design, a.functions) : entry.name === 'main' ? buildProgramDriver(entry) : buildDriver(entry));
  return { source: full, entry: entry || { name: entryName, design: true }, functions: a.functions, indexMap: a.indexMap };
}

async function listCpp(src) {
  const a = await analyzeCpp(src, false);
  // a class that is built and then driven by method calls can be chosen as the entry (LeetCode "design" problems)
  const designs = Object.values(a.classes).filter(c => !/^(ListNode|TreeNode)$/.test(c.name) && a.functions.some(f => f.cls === c.name && f.access === 'public'))
    .map(c => ({ name: c.name, cls: c.name, params: [], design: true, ret: '', line: 0 }));
  // a main() that reads input can be run as a whole program
  const programs = a.hasMain ? [{ name: 'main', cls: null, params: [], program: true, ret: 'int', line: 0 }] : [];
  return { functions: a.functions.concat(designs, programs), indexMap: a.indexMap, hasError: a.hasError };
}

module.exports = { buildCpp, listCpp };
