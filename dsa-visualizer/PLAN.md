# DSA Visualizer — design

**Triage: Complex** (code instrumentation, sandboxed execution, native toolchains, extension). Core written directly.

## Goal
Paste a DSA solution (brute force or optimal) in JS, C++ or Java, give an input, and see:
1. step-by-step animated execution (line, variables, arrays + pointers, 2D tables, maps/sets, lists, trees, call stack)
2. exact counters: statements, loop iterations, calls, depth, memory estimate, real time
3. empirical time and space complexity (run on growing sizes, fit O(1)…O(2ⁿ))
4. brute force vs optimal on the same input

No AI API: everything is deterministic execution.

## Architecture
```
dsa-visualizer/            the app (static, no build step)
  js/instrument.js         JS source -> traced JS (acorn; insert-only edits keep line numbers)
  js/runtime.js            runs traced JS in a Web Worker, records trace, counts ops/memory, probes sizes
  js/complexity.js         least-squares fit of y = a·f(n)+b per model + SVG chart
  js/viz.js, app.js        keyed-DOM renderer, UI, language switch, saved workspaces
  js/helper.js, storage.js client for the helper; chrome.storage.local / localStorage
  js/bridge-sandbox.js     extension only: storage + helper via the host page
helper/                    local helper for C++ / Java
  server.js                127.0.0.1 only, Origin check + secret token, also serves the app
  lib/instrument-cpp.js    tree-sitter -> insert dsa:: hooks, generate the driver (main) from the function signature
  lib/instrument-java.js   same for Java (Trace.* hooks, DsaMain driver)
  lib/exec.js              compile (clang++ with precompiled header / javac), cached by content hash, run, probe, prune cache
  native/dsa.h, Trace.java runtime: counters, snapshots, JSON in/out, list/tree support
  vendor/                  web-tree-sitter 0.22.6 + C++ and Java grammars (WASM)
extension/                 Manifest V3: host page owns chrome.* + helper fetch; app runs in a sandboxed page (needs eval)
tests/                     engine, complexity, examples, and tests/sheet (Striver corpus, 8 batch files)
```

### One trace format for all three languages
Steps `{k:'l'|'c'|'r', line, vars, stack, ret?}`, values as `{t:'a'|'m'|'s'|'o'|'n'|'u'|'x', …}`, lists/trees as arrays tagged `c:'list'|'tree'`.
The UI does not know which language produced a trace.

### Decisions worth remembering
- Instrumentation inserts text only, so reported lines always match the user's source.
- C++/Java arguments are parsed from JSON into the function's real parameter types by a generated driver.
- Native builds are cached by hash of (user code + runtime version); runtime files are part of the key.
- The helper is the only way to run C++/Java; it is hardened because it executes code (see `helper/server.js`).

## Backlog
- Class-design problems (operation-sequence driver), tries, DSU/MST, Sudoku-style backtracking
- Node-and-arrow diagrams for lists and trees
- Count library calls (`sort`) as n log n
- Python via Pyodide
- LeetCode content script (read the code from the page)
