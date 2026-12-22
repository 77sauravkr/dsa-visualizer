// pyworker.js — Python inside the browser (Pyodide), running the same tracer as the helper (py/pytrace.py).
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

const ready = (async () => {
  const py = await loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/' });
  const src = await fetch(new URL('../py/pytrace.py', import.meta.url), { cache: 'no-cache' });
  if (!src.ok) throw new Error('tracer not found');
  py.FS.writeFile('pytrace.py', await src.text());
  py.runPython('import sys, json\nsys.path.insert(0, ".")\nimport pytrace');
  return py;
})();

ready.then(py => postMessage({ ready: true, version: py.runPython('import platform; platform.python_version()') }),
  e => postMessage({ ready: false, error: String(e && e.message || e) }));

onmessage = async e => {
  const { id, op, code, control } = e.data;
  try {
    const py = await ready;
    let out;
    if (op === 'analyze') {
      py.globals.set('_src', code);
      out = py.runPython('json.dumps(pytrace.analyze(_src))');
    } else {
      py.FS.writeFile('src.py', code);
      py.globals.set('_ctl', JSON.stringify(control));
      py.runPython('pytrace.run("src.py", "out.json", json.loads(_ctl))');
      out = py.FS.readFile('out.json', { encoding: 'utf8' });
    }
    postMessage({ id, out });
  } catch (err) {
    // usually the browser's own stack running out; the interpreter is not reusable afterwards
    postMessage({ id, error: String(err && err.message || err), fatal: true });
  }
};
