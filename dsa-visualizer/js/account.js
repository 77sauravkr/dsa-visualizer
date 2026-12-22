/* account.js — logins for people who share a browser. Each user gets separate progress, solutions, saved work and
   sync key. It is a lock on this device, not a server account: the data itself is not encrypted on disk.
   Loaded before storage.js and db.js, which add `ns` to every name they use. */
(function (root) {
  'use strict';
  const USERS = 'dsa.users', CURRENT = 'dsa.user', ROUNDS = 210000;
  const store = root.localStorage;
  const users = () => { try { return JSON.parse(store.getItem(USERS)) || {}; } catch (e) { return {}; } };
  const clean = name => String(name).trim().toLowerCase();
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

  async function hash(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: ROUNDS }, key, 256));
  }
  async function create(name, password) {
    const id = clean(name), all = users();
    if (!/^[a-z0-9_.-]{3,30}$/.test(id) || ['__proto__', 'constructor', 'prototype'].includes(id)) throw new Error('Username: 3 to 30 letters, numbers, dot, dash or underscore.');
    if (String(password).length < 6) throw new Error('The password needs at least 6 characters.');
    if (Object.hasOwn(all, id)) throw new Error('That username is taken on this device.');
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    // the first user takes over what was already saved here, so nothing is lost; everyone after starts empty
    all[id] = { salt, hash: await hash(password, salt), ns: Object.keys(all).length ? '@' + id : '' };
    store.setItem(USERS, JSON.stringify(all));
    store.setItem(CURRENT, id);
  }
  async function login(name, password) {
    const id = clean(name), all = users(), u = Object.hasOwn(all, id) ? all[id] : null;
    if (!u || await hash(password, u.salt) !== u.hash) throw new Error('Wrong username or password.');
    store.setItem(CURRENT, id);
  }
  const logout = () => store.removeItem(CURRENT);

  // who is using the page right now. Locked: there are logins here and nobody is signed in.
  function session() {
    const all = users(), id = store.getItem(CURRENT), u = id && Object.hasOwn(all, id) ? all[id] : null;
    const locked = !u && Object.keys(all).length > 0;
    return { name: u ? id : '', locked, ns: u ? u.ns : locked ? '@locked' : '' };
  }

  const api = { create, login, logout, session };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  // the extension has its own private storage and needs no login
  if (root.DSA_BRIDGE || (root.chrome && root.chrome.storage)) return;
  let now;
  try { now = session(); } catch (e) { return; }                    // storage blocked: run without logins
  root.DSAAccount = Object.assign({}, api, now);

  const $ = id => document.getElementById(id);
  async function submit(action, prefix) {
    const msg = $(prefix + 'Msg');
    msg.textContent = 'Please wait…';
    try {
      if (root.DSAQuest) await root.DSAQuest.flush();
      await action($(prefix + 'Name').value, $(prefix + 'Pass').value);
      location.reload();
    } catch (e) { msg.textContent = e.message; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (now.locked) {
      $('gate').classList.remove('hidden');
      document.querySelectorAll('body > :not(#gate):not(script)').forEach(el => { el.inert = true; });
      $('gateForm').onsubmit = e => { e.preventDefault(); submit(login, 'gate'); };
      $('gateNew').onclick = () => submit(create, 'gate');
      $('gateName').focus();
    }
    $('accountBox').classList.remove('hidden');
    $('accountOut').classList.toggle('hidden', !!now.name);
    $('accountIn').classList.toggle('hidden', !now.name);
    $('accountWho').textContent = now.name;
    $('accountForm').onsubmit = e => { e.preventDefault(); submit(create, 'account'); };
    $('accountLogout').onclick = async () => { if (root.DSAQuest) await root.DSAQuest.flush(); logout(); location.reload(); };
  });
  // signed in or out in another tab: do not keep showing the old user's work
  addEventListener('storage', e => { if (e.key === CURRENT) location.reload(); });
})(typeof window !== 'undefined' ? window : globalThis);
