// Runs in LeetCode's own page (MAIN world) because only that can read the editor. It answers one question: what is the code?
window.addEventListener('message', e => {
  if (e.source !== window || !e.data || e.data.dsaQuest !== 'get') return;
  const models = (window.monaco && window.monaco.editor.getModels()) || [];
  const model = models.find(m => ['cpp', 'java', 'python', 'python3'].includes(m.getLanguageId ? m.getLanguageId() : m.getModeId()));
  const lang = model && (model.getLanguageId ? model.getLanguageId() : model.getModeId());
  window.postMessage({ dsaQuest: 'code', code: model ? model.getValue() : '', lang }, location.origin);
});
