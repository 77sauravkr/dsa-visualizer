# DSA Visualizer

See your DSA solution run step by step in **C++ or Java**: variables, arrays with pointers, 2D tables, maps, linked lists, trees and the call stack. It counts what your code really does and works out time and space complexity, so you can compare brute force against the optimal solution. No AI API needed.

**Live page:** https://dsa-visualizer-nu-nine.vercel.app (pick **Run on**: the online server, your own computer via the helper below, or, for Python, the browser itself)

| Folder | What it is |
|---|---|
| [`dsa-visualizer/`](dsa-visualizer/) | the web app, plus tests (including 124 Striver-style problems in 3 languages) |
| [`helper/`](helper/) | small local server that compiles and runs C++ and Java on your own machine |
| [`extension/`](extension/) | Chrome extension (`node extension/build.js`, then load `extension/dist`) |

Quick start for C++ and Java:

```bash
node helper/server.js     # open the address it prints
```

Full instructions, storage numbers and known limits: [`dsa-visualizer/README.md`](dsa-visualizer/README.md).
