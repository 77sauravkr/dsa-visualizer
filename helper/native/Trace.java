// Trace.java — runtime for instrumented Java solutions (tracing, counting, JSON in/out).
import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.util.*;

public class Trace {
  public static final Object VOID = new Object();
  public static class Limit extends RuntimeException { public Limit(String m) { super(m); } }
  interface Prepared { Object call() throws Throwable; Object[] args(); }
  interface Body { Prepared prepare(List<Object> jargs) throws Throwable; }

  // ---- state
  static boolean trace = false; static int maxTrace = 3000; static long maxOps = 3000000, timeLimitMs = 8000;
  static long steps = 0, iters = 0, calls = 0; static int maxDepth = 0; static long peak = 0, baseline = 0;
  static long sampleEvery = 64, samples = 0; static int cur = 0, fid = 0;
  static long t0 = System.nanoTime();
  static HashMap<Integer, Long> hits = new HashMap<>();
  static ArrayList<String> stepsJson = new ArrayList<>();
  static ArrayList<Frame> table = new ArrayList<>();
  static ArrayList<Frame> stack = new ArrayList<>();
  static class Frame { int id; String name; int line; String args = "{}", lastVars = "{}", ret = "{\"t\":\"u\"}"; boolean hasRet; int np; boolean rec; }

  static boolean timedOut() { return (System.nanoTime() - t0) / 1000000 > timeLimitMs; }
  static boolean recording() { return trace && stepsJson.size() < maxTrace; }

  static String vars(String names, Object[] vals) {
    if (names.isEmpty()) return "{}";
    String[] n = names.split(",");
    StringBuilder sb = new StringBuilder("{");
    for (int i = 0; i < n.length; i++) { if (i > 0) sb.append(','); sb.append('"').append(n[i]).append("\":"); ser(sb, vals[i], 0); }
    return sb.append('}').toString();
  }
  static String stackIds() {
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < stack.size(); i++) { if (i > 0) sb.append(','); sb.append(stack.get(i).rec ? stack.get(i).id : 0); }
    return sb.append(']').toString();
  }
  static void sample(Object[] vals) {
    long c = 0; for (Object v : vals) c += cells(v, 0);
    long frames = 0; for (Frame f : stack) frames += 1 + f.np;
    long aux = Math.max(0, c - baseline) + frames;
    if (aux > peak) peak = aux;
    if (++samples % 1000 == 0) sampleEvery *= 2;
  }

  // ---- hooks called by instrumented code
  public static void s(int line, String names, Object[] vals) {
    steps++; cur = line; hits.merge(line, 1L, Long::sum);
    if (steps > maxOps) throw new Limit("Stopped after " + maxOps + " steps (infinite loop or input too large?)");
    if ((steps & 4095) == 0 && timedOut()) throw new Limit("Time limit reached (infinite loop or input too large?)");
    boolean rec = recording();
    if (rec || steps <= 32 || steps % sampleEvery == 0) {
      if (vals != null) sample(vals);
      if (rec) {
        String v = vars(names, vals == null ? new Object[0] : vals);
        if (!stack.isEmpty() && stack.get(stack.size() - 1).rec) stack.get(stack.size() - 1).lastVars = v;
        stepsJson.add("{\"k\":\"l\",\"line\":" + line + ",\"vars\":" + v + ",\"stack\":" + stackIds() + "}");
      }
    }
  }
  // library sorts count as n log n comparisons (the call is still one traced line)
  static long nlogn(long n) { return n < 2 ? 1 : (long) Math.ceil(n * (Math.log(n) / Math.log(2))); }
  static void addOps(long c) {
    steps += c;
    if (steps > maxOps) throw new Limit("Stopped after " + maxOps + " steps (infinite loop or input too large?)");
    if (timedOut()) throw new Limit("Time limit reached (infinite loop or input too large?)");
  }
  public static void sortCostN(long n) { addOps(nlogn(n)); }
  public static void sortCost(Object o) {
    long n = o == null ? 1 : o.getClass().isArray() ? Array.getLength(o) : o instanceof Collection ? ((Collection<?>) o).size() : 1;
    addOps(nlogn(n));
  }
  public static void it() {
    iters++;
    if (iters + steps > maxOps * 2) throw new Limit("Stopped after " + maxOps + " steps (infinite loop or input too large?)");
    if ((iters & 4095) == 0 && timedOut()) throw new Limit("Time limit reached (infinite loop or input too large?)");
  }
  // the first np names are the call's arguments, the rest are the object's fields (state, not arguments)
  static String argsOnly(String names, Object[] vals, int np) {
    if (names.isEmpty()) return "{}";
    String[] n = names.split(",");
    if (np >= n.length) return vars(names, vals);
    StringBuilder sb = new StringBuilder("{");
    for (int i = 0; i < np; i++) { if (i > 0) sb.append(','); sb.append('"').append(n[i]).append("\":"); ser(sb, vals[i], 0); }
    return sb.append('}').toString();
  }
  public static void enter(String name, int line, String names, Object[] vals) { enter(name, line, names, vals, vals.length); }
  public static void enter(String name, int line, String names, Object[] vals, int np) {
    calls++;
    if (stack.size() + 1 > maxDepth) maxDepth = stack.size() + 1;
    if (stack.size() > 12000) throw new Limit("Recursion deeper than 12,000 frames (missing base case?)");
    if ((calls & 1023) == 0 && timedOut()) throw new Limit("Time limit reached (deep or endless recursion?)");
    Frame f = new Frame(); f.np = vals.length; f.name = name; f.line = line;
    if (recording()) {
      f.rec = true; f.id = ++fid; f.lastVars = vars(names, vals); f.args = argsOnly(names, vals, np); table.add(f);
    }
    stack.add(f);
    if (f.rec) stepsJson.add("{\"k\":\"c\",\"line\":" + line + ",\"vars\":" + f.lastVars + ",\"stack\":" + stackIds() + "}");
  }
  public static <T> T ret(T v) {
    if (trace && !stack.isEmpty() && stack.get(stack.size() - 1).rec) {
      Frame f = stack.get(stack.size() - 1); StringBuilder sb = new StringBuilder(); ser(sb, v, 0); f.ret = sb.toString(); f.hasRet = true;
    }
    return v;
  }
  public static void exit() {
    Frame f = stack.remove(stack.size() - 1);
    if (f.rec && recording()) {
      stack.add(f);  // the returning frame is still on the stack in its own 'return' step
      stepsJson.add("{\"k\":\"r\",\"line\":" + cur + ",\"vars\":" + f.lastVars + ",\"stack\":" + stackIds() + ",\"ret\":" + f.ret + "}");
      stack.remove(stack.size() - 1);
    }
  }

  // ---- serialization
  static void jstr(StringBuilder o, String s, int lim) {
    o.append('"');
    int n = 0;
    for (int i = 0; i < s.length(); i++) {
      if (n++ >= lim) { o.append('…'); break; }
      char c = s.charAt(i);
      switch (c) { case '"': o.append("\\\""); break; case '\\': o.append("\\\\"); break; case '\n': o.append("\\n"); break; case '\t': o.append("\\t"); break; case '\r': o.append("\\r"); break;
        default: if (c < 0x20) o.append(String.format("\\u%04x", (int) c)); else o.append(c); }
    }
    o.append('"');
  }
  static void num(StringBuilder o, double d) {
    if (Double.isNaN(d)) o.append("{\"t\":\"n\",\"v\":\"NaN\"}");
    else if (Double.isInfinite(d)) o.append(d > 0 ? "{\"t\":\"n\",\"v\":\"Infinity\"}" : "{\"t\":\"n\",\"v\":\"-Infinity\"}");
    else if (d == Math.rint(d) && Math.abs(d) < 1e15) o.append((long) d);
    else o.append(String.format("%.10g", d).replaceAll("0+$", "").replaceAll("\\.$", ""));
  }
  static Field fieldOf(Object o, String n) { try { Field f = o.getClass().getDeclaredField(n); f.setAccessible(true); return f; } catch (Throwable t) { return null; } }
  static boolean isList(Object o) { return fieldOf(o, "val") != null && fieldOf(o, "next") != null; }
  static boolean isTree(Object o) { return fieldOf(o, "val") != null && fieldOf(o, "left") != null && fieldOf(o, "right") != null; }
  static Object get(Object o, String n) { try { return fieldOf(o, n).get(o); } catch (Throwable t) { return null; } }

  static boolean nestedSeq(Object first) { return first != null && (first.getClass().isArray() || first instanceof Collection) && !(first instanceof String); }

  static void ser(StringBuilder o, Object x, int depth) {
    if (x == null) { o.append("null"); return; }
    if (x instanceof Boolean) { o.append(x); return; }
    if (x instanceof Character) { jstr(o, String.valueOf(x), 8); return; }
    if (x instanceof Integer || x instanceof Long || x instanceof Short || x instanceof Byte) { o.append(x); return; }
    if (x instanceof Number) { num(o, ((Number) x).doubleValue()); return; }
    if (x instanceof CharSequence) { jstr(o, x.toString(), 160); return; }
    if (depth > 3) { o.append("{\"t\":\"x\",\"v\":\"…\"}"); return; }
    Class<?> k = x.getClass();
    if (k.isArray()) {
      int n = Array.getLength(x);
      boolean nested = n > 0 && nestedSeq(Array.get(x, 0));
      int lim = Math.min(n, nested ? 24 : (depth == 0 ? 64 : 24));
      if (x instanceof char[]) { /* chars render as strings in cells */ }
      o.append("{\"t\":\"a\",\"n\":").append(n).append(",\"v\":[");
      for (int i = 0; i < lim; i++) { if (i > 0) o.append(','); ser(o, Array.get(x, i), depth + 1); }
      o.append("]}"); return;
    }
    if (x instanceof Map) {
      Map<?, ?> m = (Map<?, ?>) x; o.append("{\"t\":\"m\",\"n\":").append(m.size()).append(",\"v\":["); int n = 0;
      for (Map.Entry<?, ?> e : m.entrySet()) { if (n >= 24) break; if (n++ > 0) o.append(','); o.append('['); ser(o, e.getKey(), depth + 1); o.append(','); ser(o, e.getValue(), depth + 1); o.append(']'); }
      o.append("]}"); return;
    }
    if (x instanceof Set) {
      Set<?> s = (Set<?>) x; o.append("{\"t\":\"s\",\"n\":").append(s.size()).append(",\"v\":["); int n = 0;
      for (Object e : s) { if (n >= 24) break; if (n++ > 0) o.append(','); ser(o, e, depth + 1); }
      o.append("]}"); return;
    }
    if (x instanceof Collection) {
      Collection<?> c = (Collection<?>) x; Iterator<?> it = c.iterator(); Object first = it.hasNext() ? it.next() : null;
      boolean nested = nestedSeq(first); int lim = Math.min(c.size(), nested ? 24 : (depth == 0 ? 64 : 24));
      String tag = x instanceof PriorityQueue ? ",\"c\":\"pq\"" : (x instanceof Deque && !(x instanceof List) ? ",\"c\":\"deque\"" : "");
      o.append("{\"t\":\"a\",\"n\":").append(c.size()).append(tag).append(",\"v\":[");
      int n = 0; for (Object e : c) { if (n >= lim) break; if (n++ > 0) o.append(','); ser(o, e, depth + 1); }
      o.append("]}"); return;
    }
    if (isList(x)) {
      o.append("{\"t\":\"a\",\"c\":\"list\",\"v\":["); int n = 0, total = 0;
      for (Object q = x; q != null && total < 100000; q = get(q, "next")) { total++; if (n < 64) { if (n++ > 0) o.append(','); ser(o, get(q, "val"), depth + 1); } }
      o.append("],\"n\":").append(total).append('}'); return;
    }
    if (isTree(x)) {
      ArrayList<String> vals = new ArrayList<>(); LinkedList<Object> q = new LinkedList<>(); q.add(x); int total = 0;   // LinkedList: allows null placeholders
      while (!q.isEmpty() && vals.size() < 63 && total < 100000) {
        Object nd = q.poll(); if (nd == null) { vals.add("null"); continue; }
        total++; vals.add(String.valueOf(get(nd, "val"))); q.add(get(nd, "left") == null ? null : get(nd, "left")); q.add(get(nd, "right") == null ? null : get(nd, "right"));
      }
      while (!vals.isEmpty() && vals.get(vals.size() - 1).equals("null")) vals.remove(vals.size() - 1);
      o.append("{\"t\":\"a\",\"c\":\"tree\",\"n\":").append(vals.size()).append(",\"v\":[").append(String.join(",", vals)).append("]}"); return;
    }
    jstr(o, x.toString(), 80);
  }
  static long cells(Object x, int depth) {
    if (x == null || depth > 6) return 1;
    if (x instanceof CharSequence) return ((CharSequence) x).length();
    if (x instanceof Number || x instanceof Boolean || x instanceof Character) return 1;
    Class<?> k = x.getClass();
    if (k.isArray()) {
      int n = Array.getLength(x); long c = n;
      if (!k.getComponentType().isPrimitive()) for (int i = 0; i < n; i++) { Object e = Array.get(x, i); if (e != null && !(e instanceof Number) && !(e instanceof CharSequence) && !(e instanceof Boolean)) c += cells(e, depth + 1); }
      return c;
    }
    if (x instanceof Map) { long c = ((Map<?, ?>) x).size() * 2L; for (Map.Entry<?, ?> e : ((Map<?, ?>) x).entrySet()) { if (e.getKey() instanceof Collection || e.getKey() != null && e.getKey().getClass().isArray()) c += cells(e.getKey(), depth + 1); if (e.getValue() instanceof Collection || e.getValue() instanceof Map || e.getValue() != null && e.getValue().getClass().isArray()) c += cells(e.getValue(), depth + 1); } return c; }
    if (x instanceof Collection) { long c = ((Collection<?>) x).size(); for (Object e : (Collection<?>) x) { if (e instanceof Collection || e instanceof Map || e != null && e.getClass().isArray()) c += cells(e, depth + 1); } return c; }
    if (isList(x)) { long c = 0; for (Object q = x; q != null && c < 200000; q = get(q, "next")) c += 2; return c; }
    if (isTree(x)) { long c = 0; ArrayDeque<Object> st = new ArrayDeque<>(); st.push(x); while (!st.isEmpty() && c < 300000) { Object n = st.pop(); c += 3; Object l = get(n, "left"), r = get(n, "right"); if (l != null) st.push(l); if (r != null) st.push(r); } return c; }
    return 1;
  }
  public static void setBaseline(Object... xs) { long c = 0; for (Object x : xs) c += cells(x, 0); baseline = c; }

  // ---- JSON parsing (arguments)
  static class JP {
    final String t; int p = 0; JP(String t) { this.t = t; }
    void ws() { while (p < t.length() && Character.isWhitespace(t.charAt(p))) p++; }
    Object val() {
      ws(); char c = t.charAt(p);
      if (c == '[') {
        p++; ArrayList<Object> l = new ArrayList<>(); ws(); if (t.charAt(p) == ']') { p++; return l; }
        for (;;) { l.add(val()); ws(); char d = t.charAt(p++); if (d == ',') continue; if (d == ']') break; throw new RuntimeException("bad JSON array"); }
        return l;
      }
      if (c == '"') {
        p++; StringBuilder sb = new StringBuilder();
        while (t.charAt(p) != '"') {
          char d = t.charAt(p++);
          if (d == '\\') { char e = t.charAt(p++); switch (e) { case 'n': sb.append('\n'); break; case 't': sb.append('\t'); break; case 'r': sb.append('\r'); break; case 'b': sb.append('\b'); break; case 'f': sb.append('\f'); break; case 'u': sb.append((char) Integer.parseInt(t.substring(p, p + 4), 16)); p += 4; break; default: sb.append(e); } }
          else sb.append(d);
        }
        p++; return sb.toString();
      }
      if (t.startsWith("true", p)) { p += 4; return Boolean.TRUE; }
      if (t.startsWith("false", p)) { p += 5; return Boolean.FALSE; }
      if (t.startsWith("null", p)) { p += 4; return null; }
      int q = p; boolean fl = false;
      while (q < t.length() && "0123456789+-.eE".indexOf(t.charAt(q)) >= 0) { if (".eE".indexOf(t.charAt(q)) >= 0) fl = true; q++; }
      String s = t.substring(p, q); p = q;
      return fl ? (Object) Double.valueOf(s) : (Object) Long.valueOf(s);
    }
  }
  public static long lng(Object e) { return e instanceof Number ? ((Number) e).longValue() : 0; }
  public static double dbl(Object e) { return e instanceof Number ? ((Number) e).doubleValue() : 0; }
  public static boolean bool(Object e) { return e instanceof Boolean && (Boolean) e; }
  public static char chr(Object e) { String s = (String) e; return s == null || s.isEmpty() ? '\0' : s.charAt(0); }
  @SuppressWarnings("unchecked") public static List<Object> list(Object e) { return e == null ? new ArrayList<>() : (List<Object>) e; }

  // ---- driver
  public static void drive(String[] argv, Body body) throws Exception {
    java.io.BufferedReader br = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
    String l1 = br.readLine(), l2 = br.readLine();
    String[] c = l1.trim().split("\\s+");
    boolean tr = c[0].equals("1"); maxTrace = tr ? Integer.parseInt(c[1]) : 0; maxOps = Long.parseLong(c[2]); timeLimitMs = Long.parseLong(c[3]); boolean wantTime = c[4].equals("1");
    trace = tr; t0 = System.nanoTime();
    String result = "{\"t\":\"u\"}", after = "null", err = "null"; double rawMs = -1;
    try {
      @SuppressWarnings("unchecked") List<Object> args = (List<Object>) new JP(l2).val();
      Prepared p = body.prepare(args);
      Object r = p.call();
      StringBuilder sb = new StringBuilder(); Object[] a = p.args();
      ser(sb, r == VOID ? (a.length > 0 ? a[0] : null) : r, 0); result = sb.toString();
      sb = new StringBuilder("["); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); ser(sb, a[i], 0); } after = sb.append(']').toString();
      if (wantTime) {
        double total = 0; int reps = 0;
        trace = false; stepsJson.clear();
        while (reps < 3000 && total < 12) { Prepared q = body.prepare(args); long s0 = System.nanoTime(); q.call(); total += (System.nanoTime() - s0) / 1e6; reps++; if (total > 600) break; }
        rawMs = reps > 0 ? total / reps : -1;
      }
    } catch (Limit l) { StringBuilder sb = new StringBuilder("{\"name\":\"LimitError\",\"limit\":true,\"message\":"); jstr(sb, l.getMessage(), 400); err = sb.append('}').toString(); }
    catch (Throwable e) {
      Throwable r = e; while ((r instanceof java.lang.reflect.InvocationTargetException) && r.getCause() != null) r = r.getCause();
      String msg = r instanceof StackOverflowError ? "Maximum call stack size exceeded (missing base case?)" : r.getClass().getSimpleName() + (r.getMessage() != null ? ": " + r.getMessage() : "");
      StringBuilder sb = new StringBuilder("{\"name\":\"Error\",\"limit\":false,\"message\":"); jstr(sb, msg, 400); err = sb.append('}').toString();
    }
    StringBuilder out = new StringBuilder("{\"error\":" + err + ",\"result\":" + result + ",\"argsAfter\":" + after + ",\"rawMs\":" + (rawMs < 0 ? "null" : String.valueOf(rawMs)) + ",\"steps\":[");
    for (int i = 0; i < stepsJson.size(); i++) { if (i > 0) out.append(','); out.append(stepsJson.get(i)); }
    out.append("],\"frames\":[");
    for (int i = 0; i < table.size(); i++) { Frame f = table.get(i); if (i > 0) out.append(','); out.append("{\"id\":").append(f.id).append(",\"name\":"); jstr(out, f.name, 200); out.append(",\"line\":").append(f.line).append(",\"args\":").append(f.args).append('}'); }
    out.append("],\"stats\":{\"steps\":").append(steps).append(",\"iters\":").append(iters).append(",\"calls\":").append(calls).append(",\"maxDepth\":").append(maxDepth)
       .append(",\"reads\":0,\"writes\":0,\"mapOps\":0,\"peakAux\":").append(peak).append(",\"hits\":{");
    boolean f1 = true; for (Map.Entry<Integer, Long> h : hits.entrySet()) { if (!f1) out.append(','); f1 = false; out.append('"').append(h.getKey()).append("\":").append(h.getValue()); }
    out.append("},\"noRW\":true}}");
    java.nio.file.Files.write(java.nio.file.Paths.get(argv[0]), out.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
  }
}
