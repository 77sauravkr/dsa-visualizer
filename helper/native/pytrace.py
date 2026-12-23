#!/usr/bin/env python3
"""pytrace.py — traces Python solutions with sys.settrace and writes the same step format as the C++ / Java runtimes.

  python3 pytrace.py analyze            source on stdin  -> JSON on stdout: functions, classes, index map
  python3 pytrace.py run SRC OUT        control JSON on stdin, result JSON written to OUT

Control: {mode: 'trace'|'count', maxTrace, maxOps, timeLimit(ms), time: bool, entry, args: [...]}
"""
import sys, json, ast, io, time, types, math, threading, contextlib, collections, re

# ---------------------------------------------------------------- analysis
def _ann(n):
    try:
        return ast.unparse(n) if n is not None else ''
    except Exception:
        return ''

def analyze(src):
    out = {'functions': [], 'classes': {}, 'indexMap': {}, 'hasError': False, 'error': None}
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        out['hasError'] = True
        out['error'] = 'Syntax error (line %s): %s' % (e.lineno, e.msg)
        return out

    def params_of(fn, drop_self):
        a = fn.args
        names = [x for x in list(getattr(a, 'posonlyargs', [])) + list(a.args) + list(a.kwonlyargs)]
        if drop_self and names and names[0].arg in ('self', 'cls'):
            names = names[1:]
        return [{'name': x.arg, 'type': _ann(x.annotation)} for x in names]

    def deco(fn):
        return [_ann(d) for d in fn.decorator_list]

    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            out['functions'].append({'name': node.name, 'cls': None, 'params': params_of(node, False), 'ret': _ann(node.returns),
                                     'line': node.lineno, 'isStatic': True, 'access': 'public'})
        elif isinstance(node, ast.ClassDef):
            info = {'name': node.name, 'fields': [], 'ctors': [], 'methods': []}
            fields = []
            for item in node.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    static = any(d in ('staticmethod',) for d in deco(item))
                    if item.name == '__init__':
                        info['ctors'].append({'params': params_of(item, True), 'access': 'public'})
                        for sub in ast.walk(item):
                            if isinstance(sub, ast.Attribute) and isinstance(sub.value, ast.Name) and sub.value.id == 'self' and isinstance(sub.ctx, ast.Store):
                                if sub.attr not in fields:
                                    fields.append(sub.attr)
                        continue
                    if item.name.startswith('__') and item.name.endswith('__'):
                        continue
                    f = {'name': item.name, 'cls': node.name, 'params': params_of(item, not static), 'ret': _ann(item.returns),
                         'line': item.lineno, 'isStatic': static, 'access': 'private' if item.name.startswith('_') else 'public'}
                    out['functions'].append(f)
                    info['methods'].append(item.name)
            info['fields'] = fields
            out['classes'][node.name] = info

    # variables that index arrays (pointer arrows in the UI)
    idx = {}

    def names_in(n, acc):
        for sub in ast.walk(n):
            if isinstance(sub, ast.Name):
                acc.add(sub.id)
        return acc

    def visit(n, inside_sub_value=False):
        if isinstance(n, ast.Subscript) and not inside_sub_value:
            chain, cur = [], n
            while isinstance(cur, ast.Subscript):
                chain.insert(0, cur.slice)
                cur = cur.value
            if isinstance(cur, ast.Name):
                dims = idx.setdefault(cur.id, [])
                for d, ix in enumerate(chain):
                    while len(dims) <= d:
                        dims.append(set())
                    names_in(ix, dims[d])
                    dims[d].discard(cur.id)
        for child in ast.iter_child_nodes(n):
            visit(child, isinstance(n, ast.Subscript) and child is n.value)

    visit(tree)
    out['indexMap'] = {k: [sorted(s) for s in v] for k, v in idx.items()}
    return out

# ---------------------------------------------------------------- serialisation
LIM_TOP, LIM_NEST, MAXD = 64, 24, 4

def _num(x):
    if isinstance(x, bool):
        return x
    if isinstance(x, int):
        return x if abs(x) < 2 ** 53 else {'t': 'n', 'v': str(x)}
    if x != x:
        return {'t': 'n', 'v': 'NaN'}
    if x in (float('inf'), float('-inf')):
        return {'t': 'n', 'v': 'Infinity' if x > 0 else '-Infinity'}
    return x

def _is_list_node(x):
    return hasattr(x, 'val') and hasattr(x, 'next') and not hasattr(x, 'left')

def _is_tree_node(x):
    return hasattr(x, 'val') and hasattr(x, 'left') and hasattr(x, 'right')

def ser(x, depth=0, seen=None):
    if x is None or isinstance(x, (bool, int, float)):
        return _num(x) if x is not None else None
    if isinstance(x, str):
        return x if len(x) <= 300 else x[:299] + '…'
    if isinstance(x, (types.FunctionType, types.BuiltinFunctionType, types.MethodType, types.ModuleType, type)):
        return {'t': 'x', 'v': getattr(x, '__name__', '?')}
    seen = seen if seen is not None else set()
    if id(x) in seen:
        return {'t': 'x', 'v': '↺'}
    if _is_list_node(x):
        vals, cur, n = [], x, 0
        ids = set()
        while cur is not None and n < 100000 and id(cur) not in ids:
            ids.add(id(cur)); n += 1
            if len(vals) < 64:
                vals.append(ser(cur.val, depth + 1, seen))
            cur = getattr(cur, 'next', None)
        return {'t': 'a', 'c': 'list', 'n': n, 'v': vals}
    if _is_tree_node(x):
        vals, q, total, ids = [], collections.deque([x]), 0, set()
        while q and total < 20000:
            nd = q.popleft()
            if nd is None:
                vals.append(None); continue
            if id(nd) in ids:
                vals.append(None); continue
            ids.add(id(nd)); total += 1
            vals.append(ser(nd.val, depth + 1, seen))
            q.append(getattr(nd, 'left', None)); q.append(getattr(nd, 'right', None))
        while vals and vals[-1] is None:
            vals.pop()
        return {'t': 'a', 'c': 'tree', 'n': len(vals), 'v': vals[:64]}
    if depth > MAXD:
        return {'t': 'x', 'v': '…'}
    seen = seen | {id(x)}
    lim = LIM_TOP if depth == 0 else LIM_NEST
    if isinstance(x, (list, tuple, collections.deque, range)):
        items = list(x) if not isinstance(x, range) or len(x) <= 1000 else list(x[:lim])
        nested = bool(items) and isinstance(items[0], (list, tuple))
        lim2 = LIM_NEST if nested else lim
        d = {'t': 'a', 'n': len(x), 'v': [ser(e, depth + 1, seen) for e in items[:lim2]]}
        if isinstance(x, collections.deque):
            d['c'] = 'queue'
        return d
    if isinstance(x, dict):
        its = list(x.items())[:LIM_NEST]
        return {'t': 'm', 'n': len(x), 'v': [[ser(k, depth + 1, seen), ser(v, depth + 1, seen)] for k, v in its]}
    if isinstance(x, (set, frozenset)):
        try:
            items = sorted(x)
        except Exception:
            items = list(x)
        return {'t': 's', 'n': len(x), 'v': [ser(e, depth + 1, seen) for e in items[:LIM_NEST]]}
    d = getattr(x, '__dict__', None)
    if isinstance(d, dict):
        its = [(k, v) for k, v in d.items() if not k.startswith('__')][:LIM_NEST]
        return {'t': 'o', 'c': type(x).__name__, 'n': len(its), 'v': [[k, ser(v, depth + 1, seen)] for k, v in its]}
    return {'t': 'x', 'v': repr(x)[:60]}

def cells(x, depth=0, budget=None):
    """rough memory estimate in 'cells' (a number is 1, a container is its size plus what it holds)"""
    if budget is None:
        budget = [200000]
    budget[0] -= 1
    if budget[0] <= 0 or depth > 6 or x is None or isinstance(x, (bool, int, float)):
        return 1
    if isinstance(x, str):
        return max(1, len(x))
    if isinstance(x, (types.FunctionType, types.ModuleType, type)):
        return 0
    if _is_list_node(x):
        c, cur, n = 0, x, 0
        while cur is not None and n < 100000:
            c += 2; n += 1; cur = getattr(cur, 'next', None)
        return c
    if _is_tree_node(x):
        c, st, n = 0, [x], 0
        while st and n < 100000:
            nd = st.pop()
            if nd is None:
                continue
            c += 3; n += 1; st.append(getattr(nd, 'left', None)); st.append(getattr(nd, 'right', None))
        return c
    if isinstance(x, (list, tuple, collections.deque, set, frozenset)):
        c = len(x)
        for e in list(x)[:2000]:
            if isinstance(e, (list, tuple, dict, set, collections.deque)):
                c += cells(e, depth + 1, budget)
        return c
    if isinstance(x, dict):
        c = 2 * len(x)
        for v in list(x.values())[:2000]:
            if isinstance(v, (list, tuple, dict, set, collections.deque)):
                c += cells(v, depth + 1, budget)
        return c
    d = getattr(x, '__dict__', None)
    return sum(cells(v, depth + 1, budget) for v in list(d.values())[:50]) + 1 if isinstance(d, dict) else 1

# ---------------------------------------------------------------- tracer
class Limit(BaseException):
    pass

class St:
    pass

S = St()

def init_state(c):
    S.trace = c.get('mode') == 'trace'
    S.max_trace = int(c.get('maxTrace') or 3000) if S.trace else 0
    S.max_ops = int(c.get('maxOps') or 3000000)
    S.time_limit = float(c.get('timeLimit') or 8000) / 1000.0
    S.steps = S.iters = S.calls = S.max_depth = S.peak = S.baseline = 0
    S.sample_every, S.samples, S.cur, S.fid = 64, 0, 0, 0
    S.hits, S.steps_json, S.table, S.stack = {}, [], [], []
    S.t0 = time.time()

def recording():
    return S.trace and len(S.steps_json) < S.max_trace

def timed_out():
    return time.time() - S.t0 > S.time_limit

def stack_ids():
    return [a['rec']['id'] if a['rec'] else 0 for a in S.stack]

SKIP_TYPES = (types.FunctionType, types.BuiltinFunctionType, types.MethodType, types.ModuleType, type)

def snapshot(frame, names_only=None):
    """variables of a frame as a JSON-ready dict; for methods the object's fields are included (the state of a design problem)"""
    loc = frame.f_locals
    out, selfobj = {}, None
    module_level = frame.f_code.co_name == '<module>'
    for k, v in list(loc.items()):
        if k.startswith('__') or isinstance(v, SKIP_TYPES) or (module_level and k in PRELUDE_NAMES):
            continue
        if k in ('self', 'cls') and not isinstance(v, type):
            selfobj = v; continue
        if k == 'cls':
            continue
        out[k] = v
    if selfobj is not None and isinstance(getattr(selfobj, '__dict__', None), dict):
        for k, v in selfobj.__dict__.items():
            if not k.startswith('__') and k not in out and not isinstance(v, SKIP_TYPES):
                out[k] = v
    if frame.f_code.co_name != '<module>':           # data the program keeps at module level (a memo table, ...)
        for k, v in frame.f_globals.items():
            if k in USER_GLOBALS and k not in out and not k.startswith('__') and not isinstance(v, SKIP_TYPES):
                out[k] = v
    if len(out) > 40:
        out = dict(list(out.items())[:40])
    return out

def ser_vars(d):
    return {k: ser(v) for k, v in d.items()}

def sample(c):
    frames = sum(1 + a['np'] for a in S.stack)
    aux = (c - S.baseline if c > S.baseline else 0) + frames
    if aux > S.peak:
        S.peak = aux
    S.samples += 1
    if S.samples % 1000 == 0:
        S.sample_every *= 2

def cells_of(d):
    return sum(cells(v) for v in d.values())

def on_call(frame):
    S.calls += 1
    depth = len(S.stack) + 1
    if depth > S.max_depth:
        S.max_depth = depth
    if depth > 12000:
        raise Limit('Recursion deeper than 12,000 frames (missing base case?)')
    if (S.calls & 1023) == 0 and timed_out():
        raise Limit('Time limit reached (deep or endless recursion?)')
    code = frame.f_code
    np_ = code.co_argcount + code.co_kwonlyargcount
    pnames = [n for n in code.co_varnames[:np_] if n not in ('self', 'cls')]
    rec = None
    if recording():
        S.fid += 1
        full = snapshot(frame)
        rec = {'id': S.fid, 'name': code.co_name if code.co_name != '<module>' else 'main', 'line': frame.f_lineno,
               'args': {k: ser(frame.f_locals[k]) for k in pnames if k in frame.f_locals}, 'lastVars': ser_vars(full), 'ret': None, 'hasRet': False}
        S.table.append(rec)
    S.stack.append({'rec': rec, 'np': len(pnames), 'last': frame.f_lineno})
    if rec:
        S.steps_json.append({'k': 'c', 'line': frame.f_lineno, 'vars': rec['lastVars'], 'stack': stack_ids()})

def on_line(frame):
    S.steps += 1
    line = frame.f_lineno
    S.cur = line
    S.hits[line] = S.hits.get(line, 0) + 1
    if S.steps > S.max_ops:
        raise Limit('Stopped after %d steps (infinite loop or input too large?)' % S.max_ops)
    if (S.steps & 4095) == 0 and timed_out():
        raise Limit('Time limit reached (infinite loop or input too large?)')
    top = S.stack[-1] if S.stack else None
    if top is not None:
        if line <= top['last']:
            S.iters += 1
        top['last'] = line
    rec_on = recording()
    if rec_on or S.steps <= 32 or S.steps % S.sample_every == 0:
        snap = snapshot(frame)
        sample(cells_of(snap))
        if rec_on:
            v = ser_vars(snap)
            if top is not None and top['rec']:
                top['rec']['lastVars'] = v
            S.steps_json.append({'k': 'l', 'line': line, 'vars': v, 'stack': stack_ids()})

def on_return(frame, value):
    if not S.stack:
        return
    top = S.stack[-1]
    if top['rec'] is not None and recording_or_started(top):
        v = ser_vars(snapshot(frame))
        top['rec']['lastVars'] = v
        S.steps_json.append({'k': 'r', 'line': S.cur, 'vars': v, 'stack': stack_ids(), 'ret': ser(value)})
    S.stack.pop()

def recording_or_started(top):
    return S.trace          # a frame that was recorded keeps its return step even past the step cap

SKIP_NAMES = ('<listcomp>', '<dictcomp>', '<setcomp>', '<genexpr>', '<lambda>')
USER_FILE = '<user>'
USER_GLOBALS = set()
PRELUDE_NAMES = set()

def local_tracer(frame, event, arg):
    if event == 'line':
        on_line(frame)
    elif event == 'return':
        on_return(frame, arg)
    return local_tracer

def global_tracer(frame, event, arg):
    if event == 'call' and frame.f_code.co_filename == USER_FILE and frame.f_code.co_name not in SKIP_NAMES:
        on_call(frame)
        return local_tracer
    return None

# ---------------------------------------------------------------- running
PRELUDE = """
from typing import *
import collections, heapq, bisect, math, itertools, functools, string, re, sys, random, operator, copy
from collections import deque, defaultdict, Counter, OrderedDict
from heapq import heappush, heappop, heapify, heappushpop, heapreplace, nlargest, nsmallest
from bisect import bisect_left, bisect_right, insort
from functools import lru_cache, cache, reduce
from itertools import accumulate, combinations, permutations, product, chain, zip_longest
from math import inf, gcd, sqrt, ceil, floor
"""

class _ListNode:
    def __init__(self, val=0, next=None):
        self.val = val; self.next = next

class _TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val; self.left = left; self.right = right

# library sorts are not one step: count sorted(x) and x.sort() as n log n comparisons
def _add_ops(n):
    c = 1 if n < 2 else int(math.ceil(n * math.log2(n)))
    S.steps += c
    if S.steps > S.max_ops:
        raise Limit('Stopped after %d steps (infinite loop or input too large?)' % S.max_ops)
    if timed_out():
        raise Limit('Time limit reached (infinite loop or input too large?)')

def _dsa_sorted(it, *a, **k):
    items = list(it)
    _add_ops(len(items))
    return sorted(items, *a, **k)

def _dsa_sortm(obj, *a, **k):
    try:
        _add_ops(len(obj))
    except TypeError:
        pass
    return obj.sort(*a, **k)

class _SortCount(ast.NodeTransformer):
    def visit_Call(self, node):
        self.generic_visit(node)
        f = node.func
        if isinstance(f, ast.Name) and f.id == 'sorted':
            node.func = ast.copy_location(ast.Name('_dsa_sorted_', ast.Load()), f)
        elif isinstance(f, ast.Attribute) and f.attr == 'sort':
            return ast.copy_location(ast.Call(func=ast.Name('_dsa_sortm_', ast.Load()), args=[f.value] + node.args, keywords=node.keywords), node)
        return node

def compile_user(src):
    try:
        tree = ast.parse(src)
    except SyntaxError:
        return compile(src, USER_FILE, 'exec')              # raises the SyntaxError with its line
    tree = ast.fix_missing_locations(_SortCount().visit(tree))
    return compile(tree, USER_FILE, 'exec')

def build_list(arr, cls):
    head = None
    for v in reversed(arr or []):
        head = cls(v, head)
    return head

def build_tree(arr, cls):
    if not arr or arr[0] is None:
        return None
    root = cls(arr[0]); q = collections.deque([root]); i = 1
    while q and i < len(arr):
        n = q.popleft()
        if i < len(arr) and arr[i] is not None:
            n.left = cls(arr[i]); q.append(n.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            n.right = cls(arr[i]); q.append(n.right)
        i += 1
    return root

def convert_args(fn, args, ns):
    """build ListNode / TreeNode arguments from JSON arrays using the parameter annotations"""
    import inspect
    try:
        params = list(inspect.signature(fn).parameters.values())
    except Exception:
        return list(args)
    out = []
    for i, a in enumerate(args):
        ann = ''
        if i < len(params):
            ann = str(params[i].annotation) if params[i].annotation is not inspect.Parameter.empty else ''
        if isinstance(a, list) and 'ListNode' in ann:
            a = build_list(a, ns.get('ListNode') or _ListNode)
        elif isinstance(a, list) and 'TreeNode' in ann:
            a = build_tree(a, ns.get('TreeNode') or _TreeNode)
        elif isinstance(a, list) and 'List[ListNode' in ann.replace('typing.', ''):
            a = [build_list(x, ns.get('ListNode') or _ListNode) for x in a]
        out.append(a)
    return out

def find_callable(ns, entry):
    f = ns.get(entry)
    if callable(f) and not isinstance(f, type):
        return f
    for name, cls in list(ns.items()):
        if isinstance(cls, type) and entry in cls.__dict__ and name in USER_GLOBALS:
            attr = cls.__dict__[entry]
            if isinstance(attr, staticmethod):
                return getattr(cls, entry)
            try:
                return getattr(cls(), entry)
            except TypeError:
                continue
    raise NameError('Function "%s" was not found in your Python code.' % entry)

def run_design(ns, entry, args):
    cls = ns.get(entry)
    if not isinstance(cls, type):
        raise NameError('Class "%s" was not found in your Python code.' % entry)
    if len(args) < 2:
        raise ValueError('a design problem takes two inputs: the list of operations, then the list of their arguments')
    ops, al = args[0], args[1]
    if len(ops) != len(al):
        raise ValueError('the operations list and the arguments list must have the same length')
    obj, out = None, []
    for i, op in enumerate(ops):
        a = al[i] if isinstance(al[i], list) else [al[i]]
        if i == 0:
            obj = cls(*a); out.append(None)
        else:
            m = getattr(obj, op, None)
            if not callable(m):
                raise AttributeError('%s has no method "%s"' % (cls.__name__, op))
            out.append(m(*a))
    return out

def mirror_void(result, args):
    """a function that returns None after changing its first argument in place: show that argument as the answer"""
    if result is None and args and isinstance(args[0], (list, dict, set)):
        return args[0]
    return result

def run(src_path, out_path, c):
    global USER_GLOBALS, PRELUDE_NAMES
    src = open(src_path, encoding='utf-8').read()
    init_state(c)
    entry = c.get('entry')
    raw_args = c.get('args') or []
    program = entry == 'main'
    ns = {'__name__': '__main__' if program else '__user__', '__builtins__': __builtins__}
    exec(PRELUDE, ns)
    ns['ListNode'] = _ListNode; ns['TreeNode'] = _TreeNode
    ns['_dsa_sorted_'] = _dsa_sorted; ns['_dsa_sortm_'] = _dsa_sortm
    base = set(ns.keys())
    PRELUDE_NAMES = set(base)
    result, args_after, err, raw_ms = None, None, None, None
    out_text = ''
    real_stdout = sys.stdout
    sys.setrecursionlimit(20000)
    try:
        code_obj = compile_user(src)
    except SyntaxError as e:
        err = {'name': 'SyntaxError', 'limit': False, 'message': 'SyntaxError (line %s): %s' % (e.lineno, e.msg)}
        code_obj = None
    call = None
    args = []
    if code_obj is not None:
        try:
            if program:
                sys.stdin = io.StringIO(raw_args[0] if raw_args else '')
            else:
                exec(code_obj, ns)                                  # definitions only: the entry is called under the tracer below
                USER_GLOBALS = set(ns.keys()) - base
                if entry in ns and isinstance(ns[entry], type) and not callable(getattr(ns[entry], entry, None)):
                    args = list(raw_args)
                    call = lambda: run_design(ns, entry, args)
                else:
                    fn = find_callable(ns, entry)
                    args = convert_args(fn, raw_args, ns)
                    call = lambda: fn(*args)
        except BaseException as e:
            err = {'name': type(e).__name__, 'limit': False, 'message': '%s: %s' % (type(e).__name__, e)}
    if err is None and code_obj is not None:
        if not program:
            S.baseline = cells_of({str(i): a for i, a in enumerate(args)})
        sink = io.StringIO()
        try:
            sys.settrace(global_tracer)
            if program:
                ns['__name__'] = '__main__'
                with contextlib.redirect_stdout(sink):
                    exec(code_obj, ns)
                out_text = sink.getvalue()
                result = out_text
            else:
                result = call()
        except Limit as e:
            err = {'name': 'LimitError', 'limit': True, 'message': str(e)}
        except RecursionError:
            err = {'name': 'RecursionError', 'limit': False, 'message': 'Maximum recursion depth exceeded (missing base case?)'}
        except BaseException as e:
            tb = e.__traceback__
            line = None
            while tb is not None:
                if tb.tb_frame.f_code.co_filename == USER_FILE:
                    line = tb.tb_lineno
                tb = tb.tb_next
            msg = '%s: %s' % (type(e).__name__, e)
            err = {'name': type(e).__name__, 'limit': False, 'message': msg + (' (line %d)' % line if line else '')}
        finally:
            sys.settrace(None)
            sys.stdout = real_stdout
        if program:
            real_stdout.write(sink.getvalue()); real_stdout.flush()
        if err is None and not program and c.get('time'):
            try:
                raw_ms = time_it(ns, entry, raw_args, find_callable, convert_args, run_design)
            except BaseException:
                raw_ms = None
        if err is None and not program:
            result = mirror_void(result, args)
            args_after = [ser(a) for a in args]
    # a run that only wanted timing (probe's second pass) keeps no steps
    frames = [{'id': r['id'], 'name': r['name'], 'line': r['line'], 'args': r['args']} for r in S.table]
    out = {'error': err, 'result': ser(result) if err is None else {'t': 'u'}, 'argsAfter': args_after, 'rawMs': raw_ms,
           'steps': S.steps_json, 'frames': frames,
           'stats': {'steps': S.steps, 'iters': S.iters, 'calls': S.calls, 'maxDepth': S.max_depth, 'reads': 0, 'writes': 0, 'mapOps': 0,
                     'peakAux': S.peak, 'hits': {str(k): v for k, v in S.hits.items()}, 'noRW': True}}
    if program and err is None:
        out['result'] = out_text if len(out_text) <= 100000 else out_text[:100000]
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(out, f)

def time_it(ns, entry, raw_args, find_callable, convert_args, run_design):
    """untraced, repeated runs for an honest 'real time' number"""
    total, reps = 0.0, 0
    is_design = entry in ns and isinstance(ns[entry], type) and not callable(getattr(ns[entry], entry, None))
    while reps < 3000 and total < 12:
        a = json.loads(json.dumps(raw_args))
        if is_design:
            t = time.perf_counter(); run_design(ns, entry, a)
        else:
            fn = find_callable(ns, entry); conv = convert_args(fn, a, ns)
            t = time.perf_counter(); fn(*conv)
        total += (time.perf_counter() - t) * 1000.0; reps += 1
        if total > 600:
            break
    return total / reps if reps else None

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode == 'analyze':
        print(json.dumps(analyze(sys.stdin.read())))
        return
    c = json.loads(sys.stdin.readline() or '{}')
    box = {}
    def target():
        try:
            run(sys.argv[2], sys.argv[3], c)
        except BaseException as e:      # the runner itself failed: say so instead of hanging
            box['e'] = e
            with open(sys.argv[3], 'w') as f:
                json.dump({'error': {'name': 'InternalError', 'limit': False, 'message': 'tracer failed: %s: %s' % (type(e).__name__, e)}, 'result': {'t': 'u'},
                           'argsAfter': None, 'rawMs': None, 'steps': [], 'frames': [], 'stats': {'steps': 0, 'iters': 0, 'calls': 0, 'maxDepth': 0, 'reads': 0, 'writes': 0, 'mapOps': 0, 'peakAux': 0, 'hits': {}, 'noRW': True}}, f)
    threading.stack_size(256 * 1024 * 1024)       # deep recursion under the tracer needs real stack
    t = threading.Thread(target=target); t.start(); t.join()

if __name__ == '__main__':
    main()
