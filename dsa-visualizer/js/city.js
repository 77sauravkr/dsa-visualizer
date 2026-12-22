/* city.js — the DSA City screen, and the "where is this used?" card under a fetched question. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const { TOPICS, fromTags } = window.DSACityGames;
  let done = {}, topic = null, game = null;

  const uses = t => `<ul>${t.uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul>`;
  const actions = t => `<div class="row"><button data-race="${window.DSARaceData.forTopic(t.id)}">⚖️ Compare structures</button>${t.level ? `<button data-code="${t.level}">⌨ Code it</button>` : ''}<button data-practise="${esc(t.tag)}">📚 Practise questions</button></div>`;

  function card() {
    $('cityCount').textContent = `${TOPICS.filter(t => done[t.id]).length}/${TOPICS.length} topics`;
  }
  function render() {
    const body = $('cityBody');
    if (!topic) {
      body.innerHTML = `<p class="hint">Each place has one problem. Play it first, then see the idea behind it.</p><div class="city-map">` +
        TOPICS.map(t => `<button data-topic="${t.id}" class="${done[t.id] ? 'won' : ''}"><i>${t.icon}</i><b>${esc(t.place)}</b><small>${done[t.id] ? '✓ ' + esc(t.name) : '???'}</small></button>`).join('') + '</div>';
      return;
    }
    const t = topic, v = t.view(game);
    body.innerHTML = `<button data-back>← City</button><h3>${t.icon} ${esc(t.place)}</h3><p>${esc(t.mission)}</p>` +
      `<p class="city-status" role="status">${esc(game.note || '')} ${esc(v.text)}</p><div class="city-board${v.items.length > 30 ? ' dense' : ''}">` +
      v.items.map(i => `<button data-item="${esc(i.id)}" class="${i.cls}" ${game.won || game.lost ? 'disabled' : ''}><b>${esc(i.label)}</b><small>${esc(i.sub)}</small></button>`).join('') + '</div>' +
      (game.won ? `<div class="city-reveal"><h3>You used a ${esc(t.name.toLowerCase())}</h3><p>${esc(t.idea)}</p><b>Where it is used</b>${uses(t)}${actions(t)}</div>` : '') +
      (game.lost ? '<div class="city-reveal"><p>Not this time. Think about what you could know before you tap.</p><button data-again>Try again</button></div>' : game.won ? '<button data-again>Play again</button>' : '');
  }
  function start(id) { topic = TOPICS.find(t => t.id === id); game = topic.init(Math.random); render(); $('cityBody').scrollTop = 0; }

  async function open() {
    $('city').classList.remove('hidden'); topic = null;
    try { done = (await DSAStore.settings()).city || {}; } catch (e) { /* keep what we have */ }
    render();
  }
  const close = () => $('city').classList.add('hidden');

  function act(e) {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.topic) start(d.topic);
    else if ('back' in d) { topic = null; render(); }
    else if ('again' in d) start(topic.id);
    else if (d.item != null) {
      const top = $('cityBody').scrollTop;
      game = topic.tap(game, d.item);
      if (game.won && !done[topic.id]) {
        done[topic.id] = true; card();
        DSAStore.setSettings({ city: done }).then(() => { if (window.DSASync) window.DSASync.soon(); }).catch(() => {});
      }
      render(); $('cityBody').scrollTop = top;
    } else if (d.code) { close(); window.DSAQuest.openLevel(d.code, 'city'); }
    else if (d.practise) { close(); window.DSACatalog.openTopic(d.practise); }
  }

  // ---------- under a fetched question: the topics behind it ----------
  let tagsBySlug;
  async function leetTags(url) {
    const m = url.match(/^https:\/\/leetcode\.com\/problems\/([\w-]+)/);
    if (!m) return [];
    tagsBySlug = tagsBySlug || fetch('catalog/leetcode.json').then(r => r.json()).then(j => new Map(j.rows.map(r => [r[2], (r[5] || []).map(i => j.topics[i])]))).catch(() => { tagsBySlug = null; return new Map(); });
    return (await tagsBySlug).get(m[1]) || [];
  }
  function usedCard(ids, open) {
    return ids.map(id => TOPICS.find(t => t.id === id)).map(t => `<details ${open ? 'open' : ''}><summary>${t.icon} ${esc(t.name)}: where is it used?</summary>${uses(t)}<p>${esc(t.idea)}</p>${actions(t)}</details>`).join('');
  }
  async function annotate() {
    const box = $('probInfo'), link = box.querySelector('.pt a');
    if (!link || box.querySelector('.used')) return;
    const div = document.createElement('div');
    div.className = 'used'; box.append(div);
    const ids = fromTags(await leetTags(link.href));
    if (ids.length) div.innerHTML = usedCard(ids, false);
    else {
      div.innerHTML = `<label class="hint">Which topic is this? <select><option value="">pick one to see where it is used</option>${TOPICS.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><div></div>`;
      div.querySelector('select').onchange = e => { div.lastElementChild.innerHTML = e.target.value ? usedCard([e.target.value], true) : ''; };
    }
  }
  new MutationObserver(annotate).observe($('probInfo'), { childList: true });
  $('probInfo').addEventListener('click', act);

  $('cityBtn').onclick = open;
  $('cityClose').onclick = close;
  $('city').addEventListener('click', e => { if (e.target === $('city')) close(); else act(e); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  DSAStore.settings().then(s => { done = s.city || {}; card(); }).catch(() => {});
  window.DSACity = { card: async () => { done = (await DSAStore.settings()).city || {}; card(); } };
})();
