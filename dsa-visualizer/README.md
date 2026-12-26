# DSA Visualizer

Paste a LeetCode link (or write your own solution in C++, Java or Python), and watch it run step by step: current line, variables,
arrays with pointer arrows, 2D DP tables, hash maps/sets, linked lists, trees, stacks and the recursion call stack.
It counts what your code actually does (steps, loop iterations, calls, memory), runs it on growing inputs to work out
time and space complexity, and compares brute force against the optimal solution. **No AI API, no account, no cost.**

## Which way is best?

Solved a level, or stuck on one? **Compare** runs two or three approaches to it side by side on the same input, draws the data structure each one uses (hash map, stack, heap, tree…), counts every step, shows how the counts grow with the input and says which one wins and when you would pick another. Some shortcuts are deliberately wrong, so you can see them fail. In Python you can race your own code against any of them. There are 47 comparisons, and every world of the quest has some.

## Quest mode

77 levels in 19 worlds (arrays, strings, binary search, stacks, dynamic programming, linked lists, trees, graphs, heaps, backtracking, greedy, intervals, tries, union-find, bits, grids, topological sort, shortest paths and a final mix), each with up to three stars:
pass every test, stay inside a step budget on a large input, and solve it without the hint. XP, ranks, a daily streak,
badges and boss levels. **Open all levels** skips the unlocking. Progress is saved in your browser, unless you turn on cloud sync (below).

Also: **Run tests** (every case at once), click a code line to jump to it, click its number for a breakpoint,
**Guess mode** (predict the next value), **⤓ Video** (save a dry run), install it as an app (Python in the browser works offline),
and with the extension a **Visualize** button on LeetCode problem pages.

## Where your code runs: you choose

Pick it with the switch at the top of the page (**Browser** appears when the language is Python). The choice is remembered.

| Switch | Languages | Needs | Good for |
|---|---|---|---|
| **Server** (default on the web page) | C++, Java, Python | nothing | trying it quickly; the free server is slow to compile and sleeps when idle |
| **My PC** | C++, Java, Python | `node helper/server.js` + `clang++`/`g++`, a JDK, `python3` | speed, privacy, offline |
| **Browser** | Python only | nothing (downloads a few MB once) | no server, no install; your code is not sent anywhere |

### Connect the web page to your computer
```bash
node helper/server.js
```
Open the `#connect=…` link it prints (keep that link private: it holds your token). Chrome may ask to allow access to the local network; allow it.
If your browser blocks a web page from reaching `127.0.0.1` (Safari does), open http://127.0.0.1:7878 instead: the helper serves the same app.

C++ and Java cannot be compiled inside a browser tab in any practical way, which is why they need a server or your computer.
The helper only listens on `127.0.0.1`, accepts only itself, this project's web page and the extension, and requires a secret token.
Code that arrived in a share link asks for confirmation before it runs on your computer.

### Option A: web app served by the helper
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

## Revision, contest, activity
A solved level returns for revision after 3 days, again 4 days later and once more after 14 (Quest tab, empty editor, +20 XP). A contest is 3 random problems in 30 minutes with no hints; time and wrong submits cost points. The activity squares show the last 12 weeks. **Ctrl/Cmd+Enter** runs the tests, add Shift to submit. Each level also has three hints, a one-try time-complexity guess (+10 XP), and the Quest tab shows the topic you stumble on most. **Challenge a friend** after a contest sends a link with the same 3 problems and your score.

## Cloud sync (optional)
**Settings → Turn on sync** makes a random sync key; join other devices with the key or the copied link. Progress, solutions and saved workspaces are encrypted in the browser (AES-GCM) before upload; the server stores only ciphertext under a hash of the key. There is no password reset: lose the key and every device, and the cloud copy cannot be opened.

Server setup, once: in the Vercel project open **Storage → Create Database → Neon (Postgres)**, connect it to this project, and redeploy. That sets `DATABASE_URL`; the table is created on first use. Try it locally without a database: `node tools/dev-server.js`.

## Daily reminder (optional)
A push notification at about 7 pm India time (`vercel.json` cron) on days you have not solved a level. Needs the database above, plus three environment variables in Vercel: run `node tools/make-vapid.js` and add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `CRON_SECRET`, then redeploy. **Settings → Turn on reminder** appears once they are set. On iPhone, install the app to the home screen first.

## Problem browser
**Problems** (or **Ctrl/Cmd+K**) starts with **Solved here**: 124 classic problems with a brute force and a best solution in C++, Java and Python (`tools/build-solved.js` builds the list from the tests in `tests/sheet/`). It also lists LeetCode, GFG, TUF and Coding Ninjas separately, searchable by number or name. Only names, numbers, difficulty and links are stored, never statements. Choosing a LeetCode, GFG or Coding Ninjas problem loads it through the existing link fetcher; TUF and premium problems open on their own site. Refresh the lists with `node tools/build-catalog.js` (or name the sites, e.g. `gfg`).

Filter by level, topic or company. The ☆ on a row holds a bookmark, a solved tick, notes and your own sheets; these are part of backup and sync.

## DSA City
The card at the top of the Quest tab opens ten places, one per topic. You solve a small puzzle first and only then see the idea, where it is used in real life, a level to code it in and matching questions. A fetched question shows the same real-life card for its topics (from LeetCode tags; for other sites you pick the topic).

## On a phone
Open the site and install it: Android (Chrome) **Settings → Install app**; iPhone (Safari) **Share → Add to Home Screen**. It opens full screen with four tabs (Quest, Code, Tests, Run) and a row of code symbols above the keyboard. Phones use the online server, or Python in the browser (which also works offline after the first load).

## Your data stays on your device
- Every **Run tests** / **Submit** keeps the question and your code in IndexedDB (**Settings → Solved questions**). Nothing is uploaded. In the extension it goes to `chrome.storage.local`.
- A finished run is cached: the same code on the same input shows again without compiling (7 days, last 60 runs; **Clear run cache** forgets them, solutions stay).
- **Download backup** writes one JSON file (progress, solutions, saved workspaces; never the helper token). **Restore** only adds, so it is safe to repeat.
- Moving to a database later: the backup converts to SQL for SQLite or PostgreSQL, and re-running the import updates rows instead of duplicating them.
  ```bash
  node tools/backup-to-sql.js dsa-quest-backup-2026-12-22.json | sqlite3 dsa.db
  ```
- A browser can delete site data (clearing history, or a full disk), so download a backup now and then.

## Tests
```bash
node --test tests/levels.test.js tests/runner.test.js tests/engine.test.js tests/complexity.test.js tests/examples.test.js tests/design.test.js tests/program.test.js tests/python.test.js tests/library.test.js tests/sync.test.js tests/remind.test.js tests/catalog.test.js tests/city.test.js   # unit + 6 examples x 3 languages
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

See `PLAN.md` for the design.

## Your own test cases

**+ Add test case** above the input box keeps a case for the question you are on, up to 20 each. **Run tests** runs yours after the built-in ones. On a quest level you can leave the expected answer empty: the level's correct solution works it out, and also tells you when the answer you typed looks wrong. Submit and stars use only the built-in tests, and in a contest no answer is worked out. Your cases are saved with your progress, so backups and sync carry them.

## When your code fails

After a dry run that crashes, loops forever or returns the wrong answer, a panel says what went wrong, what to check, and jumps to the step. It is rule based (no AI, nothing sent anywhere) and needs an expected output to judge a wrong answer.

**Find a smaller failing input** cuts pieces out of the test while your code still disagrees with a correct solution, so you can dry-run the smallest case by hand. Quest levels use the references in `js/refs.js`; with your own code, load a correct solution in the second tab.

**Your common mistakes** (on the Quest tab) keeps count of what the coach finds: off by one, reading past the end, loops that never stop and so on. It is saved with your progress, so backups and sync carry it.

## Compare data structures

Every level has a side-by-side comparison of approaches on the same input, including ones that give a wrong answer, with the step where the mistake happens.
