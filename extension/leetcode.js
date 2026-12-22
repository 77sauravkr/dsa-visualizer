// A "Visualize" button on LeetCode problem pages: opens the web app with your code and the problem link.
// Everything travels after the # of the address, which is not sent to any server.
(function () {
  const APP = 'https://dsa-visualizer-nu-nine.vercel.app/';
  const btn = document.createElement('button');
  btn.textContent = '▶ Visualize';
  btn.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;padding:10px 16px;border:0;border-radius:8px;background:#ffa116;color:#1a1a1a;font:600 14px sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)';
  btn.onclick = () => window.postMessage({ dsaQuest: 'get' }, location.origin);
  window.addEventListener('message', e => {
    if (e.source !== window || !e.data || e.data.dsaQuest !== 'code') return;
    const slug = (location.pathname.match(/^\/problems\/([a-z0-9-]+)/) || [])[1];
    const lang = { cpp: 'cpp', java: 'java', python: 'py', python3: 'py' }[e.data.lang];
    if (!slug || !lang || !e.data.code) { alert('Open the code editor on this page and choose C++, Java or Python3 first.'); return; }
    const w = { v: 1, lang, url: `https://leetcode.com/problems/${slug}/`, args: '', expected: '', gen: '', sizes: '', sols: [{ label: slug, codes: { [lang]: e.data.code }, entry: {} }] };
    const bytes = new TextEncoder().encode(JSON.stringify(w));
    const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    window.open(APP + '#p' + b64, '_blank', 'noopener');
  });
  document.body.append(btn);
})();
