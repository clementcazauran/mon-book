// Runs on the Mon book page: hands the fiches waiting in the extension to the app once it is ready.
(() => {
  let ready = false;
  const pull = () => chrome.runtime.sendMessage({ type: 'pending' }, list => {
    for (const item of list || []) window.postMessage({ type: 'monbook-add', item }, location.origin);
  });
  window.addEventListener('message', e => {
    if (e.source !== window || !e.data) return;
    if (e.data.type === 'monbook-ready' && !ready) { ready = true; pull(); }
  });
  chrome.runtime.onMessage.addListener(m => { if (m && m.type === 'deliver' && ready) pull(); });
  window.postMessage({ type: 'monbook-ping' }, location.origin);
})();
