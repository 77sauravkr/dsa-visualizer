# DSA Visualizer

Paste a LeetCode link (or write your own solution in C++, Java or Python), and and watch it run step by step: current line, variables,
arrays with pointer arrows, 2D DP tables, hash maps/sets, linked lists, trees, stacks and the recursion call stack.
It counts what your code actually does (steps, loop iterations, calls, memory), runs it on growing inputs to work out
time and space complexity, and compares brute force against the optimal solution. **No AI API, no account, no cost.**

## How it runs, and where

| Language | Runs in | Needs |
|---|---|---|
| C++ | the **local helper** on your computer (`clang++`/`g++`) | `node helper/server.js` |
| Java | the **local helper** (`javac` + `java`) | `node helper/server.js` |
| Python | the **local helper** (`python3`, traced with `sys.settrace`) | `node helper/server.js` |

C++ and Java cannot be compiled inside a browser tab in any practical way, so a small helper on your own machine does it.
The helper only listens on `127.0.0.1`, rejects requests from other websites, and requires a secret token.

### Option A: web app (simplest)
```bash
node helper/server.js          # prints the URL and a token; serves the app too
# open http://127.0.0.1:7878
```
Press **🔗 Share** to copy a link that holds your code, second solution and input (compressed into the URL after the `#`; nothing is stored on a server). Opening the link restores them.
Add a second solution ("+ Add solution to compare") and press **⇄ Compare side by side** to run both on the same input and watch them on one scrubber, with a bar chart of steps, loops, calls and memory.
Paste a problem link and press **Fetch**: for LeetCode it loads the title, statement, function name, C++/Java starter code, example inputs and expected outputs. Other sites are read best-effort (only if the page shows `Input: … Output: …`).

### Option B: Chrome extension
```bash
node extension/build.js        # creates extension/dist  (364 KB)
```
Chrome → `chrome://extensions` → Developer mode → **Load unpacked** → pick `extension/dist`. The toolbar button opens the app.
Run `node helper/server.js` for C++/Java and paste its token once under **Saved & settings**.
The extension asks for two permissions only: `storage` and access to `http://127.0.0.1:7878`.

## Storage: how much it takes

| What | Size |
|---|---|
| Extension package | ~364 KB |
| One saved workspace (2 solutions × 3 languages + input) | ~2.5 KB in `chrome.storage.local` |
| `chrome.storage.local` quota | 10 MB, so roughly 4,000 saved workspaces |
| Helper code + C++/Java parsers (WASM) | ~5 MB |
| Helper build cache (`~/.dsa-helper/cache`) | ~100 KB per compiled solution + a ~40 MB precompiled C++ header; auto-pruned to 300 MB / 14 days |

## Tests
```bash
node --test tests/engine.test.js tests/complexity.test.js tests/examples.test.js tests/design.test.js tests/program.test.js tests/python.test.js   # unit + 6 examples x 3 languages
node tests/sheet/run.js                                                           # the Striver-sheet corpus
node tests/sheet/run.js batch7 --no-probe                                          # one batch, no complexity probes
```
The sheet test runs every problem's **brute force and optimal** solution in **C++ and Java** (a JavaScript reference implementation under `tests/ref-js` is used only to cross-check answers) and checks that
(1) there is no error, (2) the answer equals the hand-checked expected value, (3) all six implementations agree,
(4) the trace is well-formed (lines inside the source, balanced calls and returns), and
(5) where a generator is declared, the measured complexity matches the declared Big-O.

Current corpus: **124 problems, 744 solution runs** (arrays, linked lists, trees, sorting, binary search, strings,
recursion/backtracking, stacks and sliding window, greedy, bits and math, DP, graphs, heaps, hashing, matrices). All pass.

## Limits (read these)
- **Sorts count as n log n steps**: `sort(a, b)` / `stable_sort` / `list.sort()` (C++), `Arrays.sort`, `Collections.sort`, `list.sort` (Java),
  `sorted(x)` / `x.sort()` (Python), when written as a statement (Python: anywhere). Other library calls (`find`, `includes`, `indexOf`, `sum`, `min`…)
  are still a single counted step; the *Real time* metric shows their true cost.
- Memory is an **estimate** (cells held by your variables, input excluded). Real time on tiny inputs is noisy.
- Array reads/writes and map/set operation counts are not tracked; C++/Java show steps, loops, calls, depth, memory and time.
- Complexity comes from the **input generator** you give it (`n => [args…]`). A friendly generator hides the worst case.
- Only the first 3,000 steps are animated; counters cover the whole run. Runaway code stops after ~3 million steps.
- Class-design problems (LRU cache, MinStack, Trie) work: give the operation names on the first line and their arguments on the second, exactly as LeetCode does.
  Whole programs that read the keyboard (`cin`, `scanf`, `getline`, `Scanner`, `BufferedReader`) also work: the Input box is their stdin and what they print is the result.
  `switch` bodies and lambdas are not traced line by line; C++ parameter types limited to ints, floats, bool, char, string, `vector`, `pair`, sets, `ListNode*`, `TreeNode*`;
  Java parameter types to primitives, `String`, arrays, `List`, `Set`, `ListNode`, `TreeNode`.
- Linked lists and trees render as ordered cells (level order for trees), not node-and-arrow diagrams.

See `PLAN.md` for the design.
