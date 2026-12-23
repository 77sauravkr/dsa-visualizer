<div align="center">

# 🧭 DSA Quest

**Watch your code run, step by step, and turn DSA practice into a game.**

[![Live app](https://img.shields.io/badge/Live_app-open-ffa116?style=for-the-badge)](https://dsa-visualizer-nu-nine.vercel.app)

![C++](https://img.shields.io/badge/C%2B%2B-00599C?logo=cplusplus&logoColor=white)
![Java](https://img.shields.io/badge/Java-ED8B00?logo=openjdk&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/Vanilla_JS-F7DF1E?logo=javascript&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

![Step-by-step visualization](docs/visualize.png)

</div>

## ✨ What you can do

### 🔍 See your code think
- Step through **C++, Java or Python**: variables, arrays with pointers, 2D tables, maps, linked lists, trees and the call stack
- Play from 30 steps a second down to **1 step every 5 seconds**
- Count what your code really does, estimate time and space complexity, and compare brute force with the optimal solution side by side
- No AI API needed

### 📚 Find any problem
- **124 classic problems solved here** in C++, Java and Python, brute force and best way, ready to run step by step
- Separate lists for **LeetCode, Coding Ninjas, TUF and GFG** (press `Ctrl/Cmd + K`)
- Search by number or name; filter by level, topic (LeetCode) or company (Coding Ninjas)
- Bookmarks, notes, your own sheets with progress bars, and a random unsolved problem

![Problem browser](docs/problems.png)

### 🎮 Keep coming back
- **77 levels in 19 worlds** (arrays to tries, union-find, topological sort and shortest paths), with XP, stars, streaks, badges and boss levels; or open every level at once
- **Which way is best?**: watch different data structures race on the same problem, step by step, and see why one wins
- **When a solution fails**, a coach shows the smallest failing input and what to look at first
- **DSA City:** one puzzle per topic, then where that idea is used in real life
- Three-step hints and a time-complexity guessing game
- Spaced revision, a weak-topic report and an activity map
- 30-minute contests, and links that challenge a friend to the same three problems

### 📱 Anywhere
- Works on desktop and phone; install it from the browser menu (**Install app** / **Add to Home Screen**)
- Your work stays in your browser, with backup and restore
- Optional end-to-end encrypted sync between devices and a daily reminder (both need a little [server setup](dsa-visualizer/README.md#cloud-sync-optional))

## 🚀 Run it

Just open the [live app](https://dsa-visualizer-nu-nine.vercel.app). Pick where code runs: the online server, your own computer, or (Python only) inside the browser.

To compile and run on your own machine:

```bash
git clone https://github.com/77sauravkr/dsa-visualizer.git
cd dsa-visualizer
node helper/server.js     # open the address it prints
```

## 🗂️ Project layout

| Folder | What is inside |
|---|---|
| [`dsa-visualizer/`](dsa-visualizer/) | the web app, its tests and two small server functions |
| [`helper/`](helper/) | local server that compiles and runs your code |
| [`extension/`](extension/) | Chrome extension (`node extension/build.js`, then load `extension/dist`) |
| [`tools/`](tools/) | build the problem lists, local dev server, key generator |

```bash
cd dsa-visualizer && node --test tests/*.test.js   # tests
node tools/build-catalog.js                        # refresh the problem lists
```

## 📄 Notes

The problem lists hold only names, numbers, levels, tags and links. Problem statements, names and trademarks belong to LeetCode, GeeksforGeeks, takeUforward and Coding Ninjas. This project is not affiliated with any of them.

Storage numbers, known limits and full instructions: [`dsa-visualizer/README.md`](dsa-visualizer/README.md).
