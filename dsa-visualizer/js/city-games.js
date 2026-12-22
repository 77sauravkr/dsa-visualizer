/* city-games.js — DSA City: one small puzzle per topic. Pure: new state, what to show, what a tap does
   (tested in tests/city.test.js). Each puzzle has a limit that only the right idea stays under. */
(function (root) {
  'use strict';
  const pickInt = (rnd, n) => Math.floor(rnd() * n);
  const shuffle = (list, rnd) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = pickInt(rnd, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const item = (id, label, sub = '', cls = '') => ({ id: String(id), label: String(label), sub, cls });
  const NAMES = ['Asha', 'Bilal', 'Chitra', 'Dev', 'Esha', 'Farid', 'Gita', 'Hari', 'Isha', 'Jai', 'Kiran', 'Lata', 'Manav', 'Neel', 'Omar', 'Pooja', 'Ravi', 'Sara', 'Tara', 'Uma', 'Vikram', 'Yusuf', 'Zoya', 'Meera'];

  const TOPICS = [
    { id: 'hash', name: 'Hash map', place: 'The Grand Hotel', icon: '🏨', tag: 'Hash Table', level: 'twosum',
      uses: ['Looking up a username at login', 'Caches that return a saved answer instantly', 'Counting words in a document'],
      idea: 'A hash map turns the name itself into the place to look, so you never walk past the other rooms. One lookup takes about the same time for 24 guests or 24 million.',
      mission: 'Find 3 guests. You may open at most 12 doors. The reception book maps each name to a room.',
      init(rnd) { const rooms = shuffle(NAMES, rnd); return { rooms, want: shuffle(rooms, rnd).slice(0, 3), open: [], moves: 0, limit: 12, book: false }; },
      view: s => ({ text: `Find: ${s.want.filter(n => !s.open.includes(s.rooms.indexOf(n))).join(', ') || 'all found'} · doors opened ${s.moves}/${s.limit}`,
        items: [item('book', s.book ? '📒 ' + s.want.map(n => `${n} → ${s.rooms.indexOf(n) + 1}`).join(' · ') : '📒 Open the reception book', '', 'wide'),
          ...s.rooms.map((n, i) => s.open.includes(i) ? item(i, n, 'room ' + (i + 1), s.want.includes(n) ? 'good' : 'dim') : item(i, '🚪', 'room ' + (i + 1)))] }),
      tap(s, id) {
        if (id === 'book') return Object.assign(s, { book: true });
        const i = +id;
        if (!s.open.includes(i)) { s.open.push(i); s.moves++; }
        s.won = s.want.every(n => s.open.includes(s.rooms.indexOf(n)));
        s.lost = !s.won && s.moves >= s.limit;
        return s;
      } },

    { id: 'binary', name: 'Binary search', place: 'The Release Lab', icon: '🔬', tag: 'Binary Search', level: 'bsearch',
      uses: ['Finding which code change broke an app (git bisect)', 'Searching a sorted index in a database', 'Tuning a value until a test passes'],
      idea: 'When things are in order, one test in the middle throws away half of what is left. 100 builds need at most 7 tests; a million need 20.',
      mission: 'Builds 1 to 100. One build introduced a bug and every later build has it too. Find the first bad build in 8 tests or fewer.',
      init(rnd) { return { bad: 2 + pickInt(rnd, 99), lo: 1, hi: 100, moves: 0, limit: 8, last: '' }; },
      view: s => ({ text: `${s.last || 'Test any build.'} · tests ${s.moves}/${s.limit} · suspects ${s.lo} to ${s.hi}`,
        items: Array.from({ length: 100 }, (_, i) => item(i + 1, i + 1, '', i + 1 < s.lo ? 'good' : i + 1 > s.hi ? 'bad' : 'small')) }),
      tap(s, id) {
        const n = +id;
        if (n < s.lo || n > s.hi) return s;
        s.moves++;
        if (n >= s.bad) { s.hi = n; s.last = `Build ${n} is broken.`; } else { s.lo = n + 1; s.last = `Build ${n} works.`; }
        s.won = s.lo === s.hi;
        s.lost = !s.won && s.moves >= s.limit;
        return s;
      } },

    { id: 'stack', name: 'Stack', place: 'The Nesting Workshop', icon: '🧰', tag: 'Stack', level: 'parens',
      uses: ['Undo in an editor', 'The back button in a browser', 'Function calls inside a running program'],
      idea: 'A stack gives back the newest thing first. Whatever was opened last must be closed first, so you only ever need to look at the top.',
      mission: 'You opened these one inside another. Close all of them without a single mistake.',
      init(rnd) { const open = shuffle(['📦 Box', '🚪 Door', '🪟 Window', '🗄️ Drawer', '🧳 Case', '🔒 Safe'], rnd); return { open, left: open.map((_, i) => i), show: shuffle(open.map((_, i) => i), rnd), moves: 0, limit: 6 }; },
      view: s => ({ text: 'Opened in this order: ' + s.open.join(' → '), items: s.show.map(i => s.left.includes(i) ? item(i, s.open[i], 'close') : item(i, s.open[i], 'closed', 'good')) }),
      tap(s, id) {
        const i = +id;
        if (!s.left.includes(i)) return s;
        s.moves++;
        if (i !== s.left[s.left.length - 1]) return Object.assign(s, { lost: true });
        s.left.pop(); s.won = !s.left.length;
        return s;
      } },

    { id: 'queue', name: 'Queue', place: 'The Ticket Counter', icon: '🎟️', tag: 'Queue', level: 'haspath',
      uses: ['Print jobs waiting for a printer', 'Customer support lines', 'Visiting a map ring by ring (breadth-first search)'],
      idea: 'A queue serves in arrival order: join at the back, leave from the front. That is what keeps it fair, and it is how breadth-first search explores nearest places first.',
      mission: 'Serve 8 people in the order they arrived. The crowd keeps mixing, so read the arrival times.',
      init(rnd) { const people = shuffle(NAMES, rnd).slice(0, 8).map((n, i) => ({ n, at: 10 * 60 + i * 3 + pickInt(rnd, 3) })); return { people, shown: shuffle(people.map((_, i) => i), rnd), next: 0, moves: 0, limit: 8, rnd }; },
      view: s => ({ text: `Served ${s.next}/8`, items: s.shown.filter(i => i >= s.next).map(i => item(i, s.people[i].n, `came ${Math.floor(s.people[i].at / 60)}:${String(s.people[i].at % 60).padStart(2, '0')}`)) }),
      tap(s, id) {
        s.moves++;
        if (+id !== s.next) return Object.assign(s, { lost: true });
        s.next++; s.shown = shuffle(s.shown, s.rnd); s.won = s.next === s.people.length;
        return s;
      } },

    { id: 'heap', name: 'Heap', place: 'The Emergency Room', icon: '🚑', tag: 'Heap (Priority Queue)', level: null,
      uses: ['Hospital triage', 'An operating system choosing which task runs next', 'Keeping the top 10 of a huge stream'],
      idea: 'A heap always has the most urgent item ready at the top, even while new ones keep arriving. Adding or removing costs only about log n steps, far less than sorting everyone again.',
      mission: 'Always treat the most urgent patient. New patients arrive while you work.',
      init(rnd) { const scores = shuffle(Array.from({ length: 90 }, (_, i) => i + 10), rnd).slice(0, 10); const all = shuffle(NAMES, rnd).slice(0, 10).map((n, i) => ({ n, u: scores[i] })); return { waiting: all.slice(0, 6), coming: all.slice(6), moves: 0, limit: 10 }; },
      view: s => ({ text: `Treated ${s.moves}/10 · urgency: higher is worse`, items: s.waiting.map(p => item(p.n, p.n, 'urgency ' + p.u)) }),
      tap(s, id) {
        const top = Math.max(...s.waiting.map(p => p.u)), at = s.waiting.findIndex(p => p.n === id);
        if (at < 0) return s;
        s.moves++;
        if (s.waiting[at].u !== top) return Object.assign(s, { lost: true });
        s.waiting.splice(at, 1);
        if (s.coming.length) s.waiting.push(s.coming.shift());
        s.won = !s.waiting.length;
        return s;
      } },

    { id: 'list', name: 'Linked list', place: 'The Music Room', icon: '🎵', tag: 'Linked List', level: 'revlist',
      uses: ['Next and previous in a playlist', 'The list of recently used items in a cache', 'How some memory managers chain free blocks'],
      idea: 'Each item only remembers who comes next. To move one, you change a few of those arrows and nothing else shifts, however long the list is.',
      mission: 'Move the starred song to the front. Tap a song, then the song that should play right after it. You have 3 changes, and "Start" counts as a song.',
      init(rnd) {
        const songs = shuffle(['Rain', 'Sunrise', 'Metro', 'Monsoon', 'Chai', 'Neon'], rnd).slice(0, 5), next = { Start: songs[0] };
        songs.forEach((t, i) => { next[t] = songs[i + 1] || 'End'; });
        const star = songs[2 + pickInt(rnd, 2)];                  // never the first or the last: both need exactly 3 changes
        return { songs, star, next, from: '', moves: 0, limit: 3, goal: [star, ...songs.filter(t => t !== star)] };
      },
      order(s) { const out = []; for (let t = s.next.Start; t !== 'End' && out.length <= s.songs.length && !out.includes(t); t = s.next[t]) out.push(t); return out; },
      view(s) {
        return { text: `Now playing: ${this.order(s).join(' → ') || 'nothing'} · changes ${s.moves}/${s.limit}` + (s.from ? ` · what comes after ${s.from}?` : ''),
          items: ['Start', ...s.songs, 'End'].map(t => item(t, t === s.star ? '⭐ ' + t : t, t === 'End' ? '' : '→ ' + s.next[t], s.from === t ? 'good' : '')) };
      },
      tap(s, id) {
        if (!s.from) return Object.assign(s, { from: id === 'End' ? '' : id });
        if (id === s.from || id === 'Start') return Object.assign(s, { from: '' });
        if (s.next[s.from] !== id) { s.next[s.from] = id; s.moves++; }
        s.from = '';
        s.won = this.order(s).join() === s.goal.join();
        s.lost = !s.won && s.moves >= s.limit;
        return s;
      } },

    { id: 'tree', name: 'Tree', place: 'The Number Orchard', icon: '🌳', tag: 'Tree', level: 'depth',
      uses: ['Folders inside folders', 'The structure of every web page', 'Database indexes'],
      idea: 'In a search tree, smaller values are on the left and bigger on the right. Every step down skips a whole branch, so 31 values need at most 5 looks.',
      mission: 'Start at the top and walk down to the hidden number. Smaller is left, bigger is right. 3 numbers, 15 steps in all.',
      init(rnd) { return { want: shuffle(Array.from({ length: 31 }, (_, i) => i + 1), rnd).slice(0, 3), lo: 1, hi: 31, moves: 0, limit: 15 }; },
      view(s) {
        const mid = (s.lo + s.hi) >> 1;
        return { text: `Find ${s.want[0]} · steps ${s.moves}/${s.limit} · ${s.want.length} to go`, items: [item('here', mid, 'you are here', 'wide good'),
          item('left', '⬅ Left', s.lo < mid ? 'smaller' : 'nothing', s.lo < mid ? '' : 'dim'), item('right', 'Right ➡', s.hi > mid ? 'bigger' : 'nothing', s.hi > mid ? '' : 'dim')] };
      },
      tap(s, id) {
        const mid = (s.lo + s.hi) >> 1;
        if (id === 'here' && mid === s.want[0]) { s.want.shift(); s.lo = 1; s.hi = 31; s.won = !s.want.length; return s; }
        if (id === 'left' && s.lo < mid) s.hi = mid - 1;
        else if (id === 'right' && s.hi > mid) s.lo = mid + 1;
        else return s;
        s.moves++; s.lost = s.moves > s.limit;
        return s;
      } },

    { id: 'graph', name: 'Graph', place: 'The Delivery Map', icon: '🗺️', tag: 'Graph Theory', level: 'shortest',
      uses: ['Directions in a maps app', 'Friend suggestions', 'Working out what to install first'],
      idea: 'Places joined by roads form a graph. Searching it ring by ring (all places 1 road away, then 2) finds the route with the fewest roads.',
      mission: 'Drive from the Depot to the Customer using as few roads as possible.',
      roads: { Depot: ['Bank', 'Cafe'], Bank: ['Depot', 'Dock'], Cafe: ['Depot', 'Park', 'Mall'], Dock: ['Bank', 'Fort'], Park: ['Cafe', 'Zoo'], Mall: ['Cafe', 'Customer'], Fort: ['Dock', 'Zoo'], Zoo: ['Park', 'Fort', 'Customer'], Customer: ['Mall', 'Zoo'] },
      init() { return { path: ['Depot'], moves: 0, limit: 3 }; },
      view(s) {
        const at = s.path[s.path.length - 1];
        return { text: `Route: ${s.path.join(' → ')} · roads ${s.moves}/${s.limit}`, items: Object.keys(this.roads).map(p =>
          item(p, p, 'roads to ' + this.roads[p].join(', '), p === at ? 'good' : this.roads[at].includes(p) ? '' : 'dim')) };
      },
      tap(s, id) {
        if (!this.roads[s.path[s.path.length - 1]].includes(id)) return s;
        s.path.push(id); s.moves++;
        s.won = id === 'Customer'; s.lost = !s.won && s.moves >= s.limit;
        return s;
      } },

    { id: 'window', name: 'Sliding window', place: 'The Server Gate', icon: '🛡️', tag: 'Sliding Window', level: 'longest',
      uses: ['Rate limits that stop a bot flooding a website', 'Averages over the last 5 minutes on a dashboard', 'Video buffering'],
      idea: 'You only ever care about the last few seconds. As time moves on, old requests drop off the back and new ones join the front, so nothing is counted twice.',
      mission: 'Allow at most 3 requests in any 10 seconds. A blocked request does not count. Decide each one.',
      init(rnd) { const times = []; let t = 1; for (let i = 0; i < 10; i++) { times.push(t); t += 1 + pickInt(rnd, 5); } return { times, i: 0, allowed: [], moves: 0, limit: 10 }; },
      recent: s => s.allowed.filter(t => t > s.times[s.i] - 10),
      view(s) {
        const t = s.times[s.i];
        return { text: t == null ? 'All requests handled.' : `Request at second ${t} · allowed so far: ${s.allowed.join(', ') || 'none'}`,
          items: t == null ? [] : [item('allow', '✅ Allow'), item('block', '⛔ Block')] };
      },
      tap(s, id) {
        const room = this.recent(s).length < 3;
        if (s.i >= s.times.length) return s;
        s.moves++;
        if ((id === 'allow') !== room) return Object.assign(s, { lost: true });
        if (room) s.allowed.push(s.times[s.i]);
        s.i++; s.won = s.i === s.times.length;
        return s;
      } },

    { id: 'dp', name: 'Dynamic programming', place: 'The Change Machine', icon: '🪙', tag: 'Dynamic Programming', level: 'coins',
      uses: ['Making change with the fewest coins', 'Spell checkers measuring how close two words are', 'Comparing two versions of a file'],
      idea: 'Taking the biggest coin first looks clever and is wrong here. Solve every smaller amount once, remember it, and build the answer from those.',
      mission: 'Pay each amount with the fewest coins. The machine has coins of 1, 3 and 4.',
      init() { return { amounts: [6, 10, 14], paid: [], round: 0, moves: 0, limit: 9 }; },
      best(n) { const b = [0]; for (let a = 1; a <= n; a++) b[a] = 1 + Math.min(...[1, 3, 4].filter(c => c <= a).map(c => b[a - c])); return b[n]; },
      view(s) {
        const left = s.amounts[s.round] - s.paid.reduce((a, b) => a + b, 0);
        return { text: s.won ? 'All paid.' : `Pay ${s.amounts[s.round]} · still to pay ${left} · coins used: ${s.paid.join(' + ') || 'none'} (best is ${this.best(s.amounts[s.round])})`,
          items: s.won ? [] : [1, 3, 4].map(c => item(c, '🪙 ' + c, '', c > left ? 'dim' : '')).concat(item('undo', '↩ Take back')) };
      },
      tap(s, id) {
        const left = s.amounts[s.round] - s.paid.reduce((a, b) => a + b, 0);
        if (id === 'undo') { s.paid.pop(); return s; }
        if (+id > left) return s;
        s.paid.push(+id);
        if (+id === left) {
          if (s.paid.length > this.best(s.amounts[s.round])) return Object.assign(s, { paid: [], note: 'That works, but it can be done with fewer coins. Try again.' });
          s.moves += s.paid.length; s.paid = []; s.note = '';
          if (s.round === s.amounts.length - 1) s.won = true; else s.round++;
        }
        return s;
      } }
  ];

  // which topics a LeetCode tag list belongs to
  const EXTRA = { 'Binary Tree': 'tree', 'Binary Search Tree': 'tree', 'Breadth-First Search': 'graph', 'Depth-First Search': 'graph', 'Monotonic Stack': 'stack', 'Monotonic Queue': 'queue', 'Doubly-Linked List': 'list' };
  const fromTags = tags => [...new Set(tags.map(t => (TOPICS.find(x => x.tag === t) || {}).id || EXTRA[t]).filter(Boolean))];

  const api = { TOPICS, fromTags };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSACityGames = api;
})(this);
