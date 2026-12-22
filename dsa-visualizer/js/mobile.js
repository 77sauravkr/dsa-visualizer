/* mobile.js — the phone side of the app: bottom tab bar, coding symbol keys,
   and installing to the home screen. On a wide screen none of it is visible. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  function show(view) {
    document.body.dataset.view = view;
    document.querySelectorAll('.tabbar button').forEach(b => { const on = b.dataset.view === view; b.classList.toggle('on', on); b.setAttribute('aria-current', on); });
  }
  document.querySelectorAll('.tabbar button').forEach(b => { b.onclick = () => show(b.dataset.view); });
  show('side');

  // ---------- symbol keys: the characters that are slow to reach on a phone keyboard ----------
  const editor = $('editor');
  const KEYS = [['⇥', '  '], ['{', '{'], ['}', '}'], ['(', '('], [')', ')'], ['[', '['], [']', ']'], [';', ';'], ['=', '='], ['<', '<'], ['>', '>'],
    ['+', '+'], ['-', '-'], ['*', '*'], ['/', '/'], ['%', '%'], ['!', '!'], ['&', '&'], ['|', '|'], [':', ':'], ['.', '.'], [',', ','], ['"', '"'], ["'", "'"], ['_', '_'], ['#', '#']];
  for (const [label, text] of KEYS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', label === '⇥' ? 'Indent' : label);
    b.onpointerdown = e => e.preventDefault();               // keep the keyboard open and the cursor where it is
    b.onclick = () => { editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end'); editor.dispatchEvent(new Event('input')); };
    $('keys').append(b);
  }

  // new lines keep the indentation, one level deeper after { or :  (helps on a desktop keyboard too)
  editor.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const before = editor.value.slice(0, editor.selectionStart), line = before.slice(before.lastIndexOf('\n') + 1);
    const pad = line.match(/^[ \t]*/)[0] + (/[{:(\[]\s*$/.test(line) ? '    ' : '');
    if (!pad) return;
    e.preventDefault();
    editor.setRangeText('\n' + pad, editor.selectionStart, editor.selectionEnd, 'end'); editor.dispatchEvent(new Event('input'));
  });

  // ---------- install to home screen ----------
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  let offer = null;
  function renderInstall() {
    const web = /^https?:$/.test(location.protocol);
    $('installBox').classList.toggle('hidden', installed || !web);
    $('installBtn').classList.toggle('hidden', !offer);
    $('installHint').textContent = offer ? 'Adds an icon to your home screen and opens full screen.'
      : apple ? 'On iPhone: open this page in Safari, tap the Share button, then "Add to Home Screen".'
        : 'In your browser menu choose "Install app" or "Add to Home screen".';
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; renderInstall(); });
  addEventListener('appinstalled', () => { offer = null; $('installBox').classList.add('hidden'); });
  $('installBtn').onclick = async () => { if (!offer) return; offer.prompt(); await offer.userChoice; offer = null; renderInstall(); };
  renderInstall();

  window.DSAMobile = { show };
})();
