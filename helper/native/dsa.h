// dsa.h — runtime for instrumented C++ solutions (tracing, counting, JSON in/out).
// Included automatically by the helper; users never include it.
#pragma once
#include <bits/stdc++.h>

struct ListNode;
struct TreeNode;

namespace dsa {
using std::string;
using std::vector;

struct Limit { string msg; };

// ------------------------------------------------------------ JSON input
struct J {
  enum K { Null, Bool, Num, Str, Arr } k = Null;
  bool b = false; double d = 0; long long i = 0; string s; vector<J> a;
};
struct JP {
  const string& t; size_t p = 0;
  explicit JP(const string& x) : t(x) {}
  void ws() { while (p < t.size() && isspace((unsigned char)t[p])) p++; }
  J val() {
    ws(); J j;
    if (p >= t.size()) throw std::runtime_error("bad JSON");
    char c = t[p];
    if (c == '[') {
      p++; j.k = J::Arr; ws();
      if (t[p] == ']') { p++; return j; }
      for (;;) { j.a.push_back(val()); ws(); if (t[p] == ',') { p++; continue; } if (t[p] == ']') { p++; break; } throw std::runtime_error("bad JSON array"); }
    } else if (c == '"') {
      p++; j.k = J::Str;
      while (p < t.size() && t[p] != '"') {
        if (t[p] == '\\') {
          p++; char e = t[p++];
          switch (e) { case 'n': j.s += '\n'; break; case 't': j.s += '\t'; break; case 'r': j.s += '\r'; break; case 'b': j.s += '\b'; break; case 'f': j.s += '\f'; break;
            case 'u': { unsigned cp = std::stoul(t.substr(p, 4), nullptr, 16); p += 4;
              if (cp < 0x80) j.s += (char)cp; else if (cp < 0x800) { j.s += (char)(0xC0 | (cp >> 6)); j.s += (char)(0x80 | (cp & 63)); }
              else { j.s += (char)(0xE0 | (cp >> 12)); j.s += (char)(0x80 | ((cp >> 6) & 63)); j.s += (char)(0x80 | (cp & 63)); } break; }
            default: j.s += e; }
        } else j.s += t[p++];
      }
      p++;
    } else if (t.compare(p, 4, "true") == 0) { p += 4; j.k = J::Bool; j.b = true; }
    else if (t.compare(p, 5, "false") == 0) { p += 5; j.k = J::Bool; }
    else if (t.compare(p, 4, "null") == 0) { p += 4; }
    else {
      size_t q = p; bool fl = false;
      while (q < t.size() && (isdigit((unsigned char)t[q]) || t[q] == '-' || t[q] == '+' || t[q] == '.' || t[q] == 'e' || t[q] == 'E')) { if (t[q] == '.' || t[q] == 'e' || t[q] == 'E') fl = true; q++; }
      if (q == p) throw std::runtime_error("bad JSON value");
      string num = t.substr(p, q - p); p = q; j.k = J::Num; j.d = std::stod(num);
      j.i = fl ? (long long)j.d : std::stoll(num);
    }
    return j;
  }
};

// ------------------------------------------------------------ type traits
template <class T> struct is_vec : std::false_type {};
template <class T, class A> struct is_vec<std::vector<T, A>> : std::true_type {};
template <class T> struct is_pair : std::false_type {};
template <class A, class B> struct is_pair<std::pair<A, B>> : std::true_type {};
template <class T, class = void> struct has_begin : std::false_type {};
template <class T> struct has_begin<T, std::void_t<decltype(std::declval<const T&>().begin())>> : std::true_type {};
template <class T, class = void> struct has_mapped : std::false_type {};
template <class T> struct has_mapped<T, std::void_t<typename T::mapped_type>> : std::true_type {};
template <class T, class = void> struct has_key : std::false_type {};
template <class T> struct has_key<T, std::void_t<typename T::key_type>> : std::true_type {};
template <class T, class = void> struct has_top : std::false_type {};
template <class T> struct has_top<T, std::void_t<decltype(std::declval<const T&>().top())>> : std::true_type {};
template <class T, class = void> struct has_front : std::false_type {};
template <class T> struct has_front<T, std::void_t<decltype(std::declval<const T&>().front())>> : std::true_type {};
template <class T> constexpr bool is_str_v = std::is_same_v<T, string>;
template <class T> constexpr bool is_seq_v = has_begin<T>::value && !is_str_v<T> && !has_mapped<T>::value && !has_key<T>::value;
template <class T> struct always_false : std::false_type {};

// ------------------------------------------------------------ JSON -> typed value
ListNode* list_from(const J& j);
TreeNode* tree_from(const J& j);
template <class T> T from(const J& j) {
  if constexpr (std::is_same_v<T, bool>) return j.b;
  else if constexpr (std::is_same_v<T, char>) return j.s.empty() ? '\0' : j.s[0];
  else if constexpr (std::is_integral_v<T>) return (T)j.i;
  else if constexpr (std::is_floating_point_v<T>) return (T)j.d;
  else if constexpr (is_str_v<T>) return j.s;
  else if constexpr (std::is_same_v<T, ListNode*>) return list_from(j);
  else if constexpr (std::is_same_v<T, TreeNode*>) return tree_from(j);
  else if constexpr (is_vec<T>::value) { T r; for (auto& e : j.a) r.push_back(from<typename T::value_type>(e)); return r; }
  else if constexpr (is_pair<T>::value) return T(from<typename T::first_type>(j.a.at(0)), from<typename T::second_type>(j.a.at(1)));
  else if constexpr (has_key<T>::value && !has_mapped<T>::value) { T r; for (auto& e : j.a) r.insert(from<typename T::key_type>(e)); return r; }
  else static_assert(always_false<T>::value, "unsupported parameter type (use int, long long, double, bool, char, string, vector, ListNode*, TreeNode*)");
}

// ------------------------------------------------------------ state
struct FrameRec { int id = 0; string name; int line = 0; string args, lastVars, ret; bool hasRet = false; };
struct Active { FrameRec* rec; size_t np; };
struct State {
  bool trace = false; size_t maxTrace = 3000; long long maxOps = 3000000; long long timeLimitMs = 8000;
  long long steps = 0, iters = 0, calls = 0; size_t maxDepth = 0, peak = 0, baseline = 0;
  long long sampleEvery = 64, samples = 0; int cur = 0, fid = 0;
  std::chrono::steady_clock::time_point t0 = std::chrono::steady_clock::now();
  std::unordered_map<int, long long> hits;
  vector<string> stepsJson; std::deque<FrameRec> table; vector<Active> stack;
  vector<string> logs;
};
inline State& state() { static State s; return s; }
inline bool timedOut() { auto& st = state(); return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - st.t0).count() > st.timeLimitMs; }

// ------------------------------------------------------------ JSON output
inline void jstr(string& o, const string& s, size_t lim = 160) {
  o += '"';
  size_t n = 0;
  for (unsigned char c : s) {
    if (n++ >= lim) { o += "…"; break; }
    switch (c) { case '"': o += "\\\""; break; case '\\': o += "\\\\"; break; case '\n': o += "\\n"; break; case '\t': o += "\\t"; break; case '\r': o += "\\r"; break;
      default: if (c < 0x20) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; } else o += (char)c; }
  }
  o += '"';
}
inline void jnum(string& o, double d) {
  if (std::isnan(d)) { o += "{\"t\":\"n\",\"v\":\"NaN\"}"; return; }
  if (std::isinf(d)) { o += d > 0 ? "{\"t\":\"n\",\"v\":\"Infinity\"}" : "{\"t\":\"n\",\"v\":\"-Infinity\"}"; return; }
  char b[40]; snprintf(b, sizeof b, "%.10g", d); o += b;
}
string ser_list(ListNode* p);
string ser_tree(TreeNode* p);
size_t cells_list(ListNode* p);
size_t cells_tree(TreeNode* p);

template <class T> void ser(string& o, const T& x, int depth);
template <class T> void ser_items(string& o, const T& c, size_t lim, int depth) {
  size_t n = 0;
  for (auto&& e : c) {
    if (n >= lim) break;
    if (n++) o += ',';
    if constexpr (std::is_same_v<std::decay_t<decltype(e)>, bool> || std::is_same_v<T, std::vector<bool>>) o += e ? "true" : "false";
    else ser(o, e, depth + 1);
  }
}
template <class T> void ser(string& o, const T& x, int depth) {
  using D = std::decay_t<T>;
  if constexpr (std::is_same_v<D, bool>) o += x ? "true" : "false";
  else if constexpr (std::is_same_v<D, char>) { string s(1, x); jstr(o, s); }
  else if constexpr (std::is_integral_v<D>) o += std::to_string(x);
  else if constexpr (std::is_floating_point_v<D>) jnum(o, (double)x);
  else if constexpr (is_str_v<D>) jstr(o, x);
  else if constexpr (std::is_same_v<D, ListNode*>) o += ser_list(x);
  else if constexpr (std::is_same_v<D, TreeNode*>) o += ser_tree(x);
  else if constexpr (std::is_pointer_v<D>) o += "{\"t\":\"x\",\"v\":\"ptr\"}";
  else if (depth > 3) o += "{\"t\":\"x\",\"v\":\"…\"}";
  else if constexpr (std::is_array_v<D>) {
    size_t n = std::extent_v<D>; using E = std::remove_extent_t<D>;
    size_t lim = std::min(n, (size_t)(std::is_array_v<E> ? 24 : (depth == 0 ? 64 : 24)));
    o += "{\"t\":\"a\",\"n\":" + std::to_string(n) + ",\"v\":[";
    for (size_t i = 0; i < lim; i++) { if (i) o += ','; ser(o, x[i], depth + 1); }
    o += "]}";
  }
  else if constexpr (is_pair<D>::value) { o += "{\"t\":\"a\",\"n\":2,\"v\":["; ser(o, x.first, depth + 1); o += ','; ser(o, x.second, depth + 1); o += "]}"; }
  else if constexpr (has_mapped<D>::value) {
    o += "{\"t\":\"m\",\"n\":" + std::to_string(x.size()) + ",\"v\":[";
    size_t n = 0;
    for (auto& kv : x) { if (n >= 24) break; if (n++) o += ','; o += '['; ser(o, kv.first, depth + 1); o += ','; ser(o, kv.second, depth + 1); o += ']'; }
    o += "]}";
  }
  else if constexpr (has_key<D>::value && has_begin<D>::value) {
    o += "{\"t\":\"s\",\"n\":" + std::to_string(x.size()) + ",\"v\":[";
    ser_items(o, x, 24, depth); o += "]}";
  }
  else if constexpr (has_top<D>::value && !has_begin<D>::value) {   // stack / priority_queue: top first
    D c = x; vector<string> parts;
    while (!c.empty() && parts.size() < 24) { string e; ser(e, c.top(), depth + 1); parts.push_back(e); c.pop(); }
    o += "{\"t\":\"a\",\"n\":" + std::to_string(x.size()) + ",\"c\":\"" + (std::is_same_v<D, std::stack<typename D::value_type>> ? "stack" : "pq") + "\",\"v\":[";
    for (size_t i = 0; i < parts.size(); i++) { if (i) o += ','; o += parts[i]; }
    o += "]}";
  }
  else if constexpr (has_front<D>::value && !has_begin<D>::value) {  // queue: front first
    D c = x; vector<string> parts;
    while (!c.empty() && parts.size() < 24) { string e; ser(e, c.front(), depth + 1); parts.push_back(e); c.pop(); }
    o += "{\"t\":\"a\",\"n\":" + std::to_string(x.size()) + ",\"c\":\"queue\",\"v\":[";
    for (size_t i = 0; i < parts.size(); i++) { if (i) o += ','; o += parts[i]; }
    o += "]}";
  }
  else if constexpr (is_seq_v<D>) {
    using E = std::decay_t<decltype(*x.begin())>;
    size_t n = x.size(); constexpr bool nested = is_seq_v<E> || is_str_v<E> == false && std::is_array_v<E>;
    size_t lim = std::min(n, (size_t)(nested ? 24 : (depth == 0 ? 64 : 24)));
    o += "{\"t\":\"a\",\"n\":" + std::to_string(n) + ",\"v\":[";
    ser_items(o, x, lim, depth); o += "]}";
  }
  else o += "{\"t\":\"x\",\"v\":\"?\"}";
}

// ------------------------------------------------------------ memory estimate ("cells")
template <class T> size_t cells(const T& x) {
  using D = std::decay_t<T>;
  if constexpr (std::is_same_v<D, ListNode*>) return cells_list(x);
  else if constexpr (std::is_same_v<D, TreeNode*>) return cells_tree(x);
  else if constexpr (std::is_pointer_v<D>) return 1;
  else if constexpr (is_str_v<D>) return x.size();
  else if constexpr (std::is_arithmetic_v<D>) return 1;
  else if constexpr (std::is_array_v<D>) { size_t c = std::extent_v<D>; if constexpr (!std::is_arithmetic_v<std::remove_extent_t<D>>) for (auto& e : x) c += cells(e); return c; }
  else if constexpr (is_pair<D>::value) return cells(x.first) + cells(x.second);
  else if constexpr (has_mapped<D>::value) { size_t c = x.size() * 2; for (auto& kv : x) { if constexpr (!std::is_arithmetic_v<typename D::key_type>) c += cells(kv.first); if constexpr (!std::is_arithmetic_v<typename D::mapped_type>) c += cells(kv.second); } return c; }
  else if constexpr (has_key<D>::value && has_begin<D>::value) { size_t c = x.size(); if constexpr (!std::is_arithmetic_v<typename D::key_type>) for (auto& k : x) c += cells(k); return c; }
  else if constexpr ((has_top<D>::value || has_front<D>::value) && !has_begin<D>::value) return x.size();
  else if constexpr (is_seq_v<D>) {
    size_t c = x.size();
    if constexpr (!std::is_same_v<D, std::vector<bool>>) { using E = std::decay_t<decltype(*x.begin())>; if constexpr (!std::is_arithmetic_v<E>) for (auto& e : x) c += cells(e); }
    return c;
  }
  else return 1;
}

// ------------------------------------------------------------ snapshots passed to hooks
struct Snap {
  bool ser_mode; string* out = nullptr; size_t total = 0; bool first = true;
  size_t np = (size_t)-1, cnt = 0, cut = (size_t)-1;     // the first np variables are the call's arguments; cut marks where they end in *out
  template <class T> void v(const char* name, const T& x) {
    if (ser_mode) {
      if (!first) *out += ',';
      first = false; *out += '"'; *out += name; *out += "\":"; ser(*out, x, 0);
      if (++cnt == np) cut = out->size();
    } else total += cells(x);
  }
};

inline void sample(size_t c) {
  auto& st = state();
  size_t frames = 0; for (auto& a : st.stack) frames += 1 + a.np;
  size_t aux = (c > st.baseline ? c - st.baseline : 0) + frames;
  if (aux > st.peak) st.peak = aux;
  if (++st.samples % 1000 == 0) st.sampleEvery *= 2;
}
inline string stackIds() {
  auto& st = state(); string s = "[";
  for (size_t i = 0; i < st.stack.size(); i++) { if (i) s += ','; s += std::to_string(st.stack[i].rec ? st.stack[i].rec->id : 0); }
  return s + "]";
}
inline bool recording() { auto& st = state(); return st.trace && st.stepsJson.size() < st.maxTrace; }

// statement hook: counts, snapshots (first maxTrace steps), samples memory
// library sorts are not one step: count them as n log n comparisons (the call itself is still a single traced line)
inline void add_ops(long long c) {
  auto& st = state(); st.steps += c;
  if (st.steps > st.maxOps) throw Limit{"Stopped after " + std::to_string(st.maxOps) + " steps (infinite loop or input too large?)"};
  if (timedOut()) throw Limit{"Time limit reached (infinite loop or input too large?)"};
}
inline long long nlogn(long long n) { return n < 2 ? 1 : (long long)std::ceil((double)n * std::log2((double)n)); }
template <class It> inline void sort_cost(It a, It b) { add_ops(nlogn((long long)std::distance(a, b))); }
template <class C> inline auto sort_cost_c(const C& c) -> decltype(c.size(), void()) { add_ops(nlogn((long long)c.size())); }

template <class F> inline void S(int line, F&& f) {
  auto& st = state();
  st.steps++; st.cur = line; st.hits[line]++;
  if (st.steps > st.maxOps) throw Limit{"Stopped after " + std::to_string(st.maxOps) + " steps (infinite loop or input too large?)"};
  if ((st.steps & 4095) == 0 && timedOut()) throw Limit{"Time limit reached (infinite loop or input too large?)"};
  bool rec = recording();
  if (rec || st.steps <= 32 || st.steps % st.sampleEvery == 0) {
    { Snap c{false}; f(c); sample(c.total); }
    if (rec) {
      string vars; Snap s{true, &vars}; f(s);
      if (!st.stack.empty() && st.stack.back().rec) st.stack.back().rec->lastVars = "{" + vars + "}";
      st.stepsJson.push_back("{\"k\":\"l\",\"line\":" + std::to_string(line) + ",\"vars\":{" + vars + "},\"stack\":" + stackIds() + "}");
    }
  }
}
inline void It() {
  auto& st = state(); st.iters++;
  if (st.iters + st.steps > st.maxOps * 2) throw Limit{"Stopped after " + std::to_string(st.maxOps) + " steps (infinite loop or input too large?)"};
  if ((st.iters & 4095) == 0 && timedOut()) throw Limit{"Time limit reached (infinite loop or input too large?)"};
}

struct Frame {
  bool pushed = false;
  template <class F> Frame(const char* name, int line, size_t np, F&& f) {
    auto& st = state(); st.calls++;
    if (st.stack.size() + 1 > st.maxDepth) st.maxDepth = st.stack.size() + 1;
    if (st.stack.size() > 12000) throw Limit{"Recursion deeper than 12,000 frames (missing base case?)"};
    if ((st.calls & 1023) == 0 && timedOut()) throw Limit{"Time limit reached (deep or endless recursion?)"};
    FrameRec* r = nullptr;
    if (recording()) {
      st.table.emplace_back(); r = &st.table.back(); r->id = ++st.fid; r->name = name; r->line = line;
      string vars; Snap s{true, &vars}; s.np = np; if (np == 0) s.cut = 0; f(s);
      r->lastVars = "{" + vars + "}"; r->args = s.cut == (size_t)-1 ? r->lastVars : "{" + vars.substr(0, s.cut) + "}";   // member fields are state, not arguments
    }
    st.stack.push_back({r, np}); pushed = true;
    if (r) st.stepsJson.push_back("{\"k\":\"c\",\"line\":" + std::to_string(line) + ",\"vars\":" + r->lastVars + ",\"stack\":" + stackIds() + "}");
  }
  ~Frame() {
    if (!pushed) return;
    auto& st = state(); Active a = st.stack.back();
    if (a.rec && recording() && !std::uncaught_exceptions()) {
      st.stepsJson.push_back("{\"k\":\"r\",\"line\":" + std::to_string(st.cur) + ",\"vars\":" + a.rec->lastVars + ",\"stack\":" + stackIds() +
                             ",\"ret\":" + (a.rec->hasRet ? a.rec->ret : string("{\"t\":\"u\"}")) + "}");
    }
    st.stack.pop_back();
  }
};
template <class T> inline T&& ret(T&& v) {
  auto& st = state();
  if (st.trace && !st.stack.empty() && st.stack.back().rec) { auto* r = st.stack.back().rec; r->ret.clear(); ser(r->ret, v, 0); r->hasRet = true; }
  return std::forward<T>(v);
}

template <class T> inline T retv(T v) {   // return {a, b};  (typed by the function's return type)
  auto& st = state();
  if (st.trace && !st.stack.empty() && st.stack.back().rec) { auto* r = st.stack.back().rec; r->ret.clear(); ser(r->ret, v, 0); r->hasRet = true; }
  return v;
}

// ------------------------------------------------------------ driver
template <class T> inline size_t cells_sum(const T& x) { return cells(x); }
template <class T, class... R> inline size_t cells_sum(const T& x, const R&... r) { return cells(x) + cells_sum(r...); }
inline void set_baseline(size_t b) { state().baseline = b; }

// run(args, serialize, result, after): parses args, calls the solution. time(args): ms of one call.
template <class Run, class Time> int drive(int argc, char** argv, Run&& run, Time&& timeit) {
  if (argc < 2) { fprintf(stderr, "usage: prog out.json\n"); return 2; }
  string l1, l2; std::getline(std::cin, l1); std::getline(std::cin, l2);
  std::istringstream is(l1); int trace = 0, wantTime = 0; long long mt = 3000, mo = 3000000, tl = 8000;
  is >> trace >> mt >> mo >> tl >> wantTime;
  auto& st = state(); st.trace = trace == 1; st.maxTrace = trace == 1 ? mt : 0; st.maxOps = mo; st.timeLimitMs = tl;
  st.t0 = std::chrono::steady_clock::now();
  string result = "{\"t\":\"u\"}", after = "null", err = "null"; double rawMs = -1; vector<J> args;
  try {
    JP p(l2); J a = p.val(); args = a.a;
    run(args, true, result, after);
    if (wantTime) {
      double total = 0; int reps = 0;
      while (reps < 3000 && total < 12) { total += timeit(args); reps++; if (total > 600) break; }
      rawMs = reps ? total / reps : -1;
    }
  } catch (Limit& l) { err = "{\"name\":\"LimitError\",\"limit\":true,\"message\":"; jstr(err, l.msg, 400); err += "}"; }
  catch (std::exception& e) { err = "{\"name\":\"Error\",\"limit\":false,\"message\":"; jstr(err, e.what(), 400); err += "}"; }
  catch (...) { err = "{\"name\":\"Error\",\"limit\":false,\"message\":\"Unknown exception thrown\"}"; }

  string out = "{\"error\":" + err + ",\"result\":" + result + ",\"argsAfter\":" + after + ",\"rawMs\":" + (rawMs < 0 ? string("null") : std::to_string(rawMs)) + ",\"steps\":[";
  for (size_t i = 0; i < st.stepsJson.size(); i++) { if (i) out += ','; out += st.stepsJson[i]; }
  out += "],\"frames\":[";
  for (size_t i = 0; i < st.table.size(); i++) {
    auto& f = st.table[i]; if (i) out += ',';
    out += "{\"id\":" + std::to_string(f.id) + ",\"name\":"; jstr(out, f.name); out += ",\"line\":" + std::to_string(f.line) + ",\"args\":" + f.args + "}";
  }
  out += "],\"stats\":{\"steps\":" + std::to_string(st.steps) + ",\"iters\":" + std::to_string(st.iters) + ",\"calls\":" + std::to_string(st.calls) +
         ",\"maxDepth\":" + std::to_string(st.maxDepth) + ",\"reads\":0,\"writes\":0,\"mapOps\":0,\"peakAux\":" + std::to_string(st.peak) + ",\"hits\":{";
  bool f1 = true; for (auto& h : st.hits) { if (!f1) out += ','; f1 = false; out += "\"" + std::to_string(h.first) + "\":" + std::to_string(h.second); }
  out += "},\"noRW\":true}}";
  FILE* fp = fopen(argv[1], "wb"); if (!fp) return 3; fwrite(out.data(), 1, out.size(), fp); fclose(fp);
  return 0;
}
}  // namespace dsa
