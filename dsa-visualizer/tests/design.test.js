// Class-design problems (LeetCode "design" style): [operations, arguments] in, list of return values out.
const test = require('node:test');
const assert = require('node:assert');
const { runLang, deser } = require('./harness.js');

const CASES = {
  LRUCache: { ops: ['LRUCache', 'put', 'put', 'get', 'put', 'get', 'put', 'get', 'get', 'get'], args: [[2], [1, 1], [2, 2], [1], [3, 3], [2], [4, 4], [1], [3], [4]],
    want: [null, null, null, 1, null, -1, null, -1, 3, 4] },
  MinStack: { ops: ['MinStack', 'push', 'push', 'push', 'getMin', 'pop', 'top', 'getMin'], args: [[], [-2], [0], [-3], [], [], [], []],
    want: [null, null, null, null, -3, null, 0, -2] },
  Trie: { ops: ['Trie', 'insert', 'search', 'search', 'startsWith', 'insert', 'search'], args: [[], ['apple'], ['apple'], ['app'], ['app'], ['app'], ['app']],
    want: [null, null, true, false, true, null, true] }
};
const CODE = {
  cpp: {
    LRUCache: `class LRUCache {
    int cap; list<pair<int,int>> dll; unordered_map<int, list<pair<int,int>>::iterator> mp;
public:
    LRUCache(int capacity) { cap = capacity; }
    int get(int key) {
        if (!mp.count(key)) return -1;
        dll.splice(dll.begin(), dll, mp[key]);
        return mp[key]->second;
    }
    void put(int key, int value) {
        if (mp.count(key)) { mp[key]->second = value; dll.splice(dll.begin(), dll, mp[key]); return; }
        if ((int)dll.size() == cap) { mp.erase(dll.back().first); dll.pop_back(); }
        dll.push_front({key, value}); mp[key] = dll.begin();
    }
};`,
    MinStack: `class MinStack {
    stack<int> st, mn;
public:
    MinStack() {}
    void push(int val) { st.push(val); if (mn.empty() || val <= mn.top()) mn.push(val); }
    void pop() { if (st.top() == mn.top()) mn.pop(); st.pop(); }
    int top() { return st.top(); }
    int getMin() { return mn.top(); }
};`,
    Trie: `class Trie {
    struct Node { Node* ch[26] = {}; bool end = false; };
    Node* root;
public:
    Trie() { root = new Node(); }
    void insert(string word) { Node* p = root; for (char c : word) { if (!p->ch[c-'a']) p->ch[c-'a'] = new Node(); p = p->ch[c-'a']; } p->end = true; }
    bool search(string word) { Node* p = root; for (char c : word) { p = p->ch[c-'a']; if (!p) return false; } return p->end; }
    bool startsWith(string prefix) { Node* p = root; for (char c : prefix) { p = p->ch[c-'a']; if (!p) return false; } return true; }
};`
  },
  java: {
    LRUCache: `class LRUCache {
    private final int cap; private final LinkedHashMap<Integer,Integer> map = new LinkedHashMap<>();
    public LRUCache(int capacity) { cap = capacity; }
    public int get(int key) { if (!map.containsKey(key)) return -1; int v = map.remove(key); map.put(key, v); return v; }
    public void put(int key, int value) {
        if (map.containsKey(key)) map.remove(key);
        else if (map.size() == cap) { int eldest = map.keySet().iterator().next(); map.remove(eldest); }
        map.put(key, value);
    }
}`,
    MinStack: `class MinStack {
    private Deque<Integer> st = new ArrayDeque<>(), mn = new ArrayDeque<>();
    public MinStack() {}
    public void push(int val) { st.push(val); if (mn.isEmpty() || val <= mn.peek()) mn.push(val); }
    public void pop() { if (st.peek().equals(mn.peek())) mn.pop(); st.pop(); }
    public int top() { return st.peek(); }
    public int getMin() { return mn.peek(); }
}`,
    Trie: `class Trie {
    private class Node { Node[] ch = new Node[26]; boolean end; }
    private Node root;
    public Trie() { root = new Node(); }
    public void insert(String w) { Node p = root; for (char c : w.toCharArray()) { if (p.ch[c-'a'] == null) p.ch[c-'a'] = new Node(); p = p.ch[c-'a']; } p.end = true; }
    public boolean search(String w) { Node p = root; for (char c : w.toCharArray()) { p = p.ch[c-'a']; if (p == null) return false; } return p.end; }
    public boolean startsWith(String w) { Node p = root; for (char c : w.toCharArray()) { p = p.ch[c-'a']; if (p == null) return false; } return true; }
}`
  }
};

for (const lang of ['cpp', 'java']) {
  for (const name of Object.keys(CASES)) {
    test(`design / ${name} / ${lang}`, { timeout: 120000 }, async () => {
      const c = CASES[name];
      const r = await runLang(lang, CODE[lang][name], name, [JSON.stringify(c.ops), JSON.stringify(c.args)]);
      assert.strictEqual(r.error, null, r.error && r.error.message);
      assert.deepStrictEqual(r.value, c.want);
      assert.ok(r.steps.length > 0, 'no steps recorded');
    });
  }
}

// constants shared by all objects are part of many designs; the tracer must not break them
test('design / class with a static constant / cpp', { timeout: 120000 }, async () => {
  const code = `class Dice {
    static const int LAST = 6;
    static constexpr int FIRST = 1;
    int at;
public:
    Dice() { at = FIRST; }
    int next() { at = std::min(at + 2, LAST); return at; }
};`;
  const r = await runLang('cpp', code, 'Dice', ['["Dice","next","next","next"]', '[[],[],[],[]]']);
  assert.strictEqual(r.error, null, r.error && r.error.message);
  assert.deepStrictEqual(r.value, [null, 3, 5, 6]);
});
void deser;
