/* remind.js — the daily reminder switch (web push). Shows only when the server is set up for it and the browser can do it. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('remindBox') || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let serverKey, timer;
  const say = text => { $('remindText').textContent = text; };
  const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
  async function call(method, body) {
    const r = await fetch('api/remind', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'The server did not answer.');
  }
  // tell the server the last day you solved something, so it can stay quiet
  async function report(sub) {
    const game = (await DSAStore.settings()).game || {};
    await call('POST', { endpoint: sub.endpoint, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, last: game.lastDay || '' });
  }
  const show = on => { $('remindBtn').textContent = on ? 'Turn off reminder' : 'Turn on reminder'; };

  $('remindBtn').onclick = async () => {
    $('remindBtn').disabled = true;
    try {
      const old = await current();
      if (old) { await call('DELETE', { endpoint: old.endpoint }); await old.unsubscribe(); show(false); say('Reminder is off.'); }
      else {
        if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the browser settings.');
        const sub = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(serverKey) });
        try { await report(sub); } catch (e) { await sub.unsubscribe(); throw e; }
        show(true); say('Reminder is on for this device.');
      }
    } catch (e) { say(e.message); }
    $('remindBtn').disabled = false;
  };

  window.DSARemind = {
    soon() { clearTimeout(timer); timer = setTimeout(async () => { try { const sub = serverKey && await current(); if (sub) await report(sub); } catch (e) { /* next time */ } }, 3000); }
  };

  fetch('api/remind').then(r => r.ok ? r.json() : null).then(async info => {
    if (!info || !info.key) return;
    serverKey = info.key; $('remindBox').classList.remove('hidden');
    show(!!await current()); window.DSARemind.soon();
  }).catch(() => {});
})();
