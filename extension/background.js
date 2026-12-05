// Right-click menu, image download and hand-off to the Mon book tab.
const BOOK = 'https://clementcazauran.github.io/mon-book/';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'mb-add', title: 'Ajouter à Mon book', contexts: ['image'] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'mb-add') return;
  let item = { img: info.srcUrl, link: info.pageUrl || '' };
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [info.frameId || 0] }, files: ['meta.js'] });
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [info.frameId || 0] },
      func: src => __mbMeta(src), args: [info.srcUrl]
    });
    if (r && r.result) item = r.result;
  } catch (e) { /* pages Chrome protects (Web Store, chrome://): image and link only */ }
  add(item);
});

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.type === 'add') { add(m.item); return; }
  if (m.type === 'pending') {
    chrome.storage.local.get({ queue: [] }).then(({ queue }) => {
      chrome.storage.local.set({ queue: [] });
      reply(queue);
    });
    return true;
  }
});

// download the image here (no site can block the extension), so the book keeps its own copy and detects the colours
async function toData(url) {
  if (!/^https?:/i.test(url)) return url;
  try {
    const r = await fetch(url);
    if (!r.ok) return url;
    const b = await r.blob();
    if (!b.type.startsWith('image/')) return url;
    const bytes = new Uint8Array(await b.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return `data:${b.type};base64,${btoa(s)}`;
  } catch (e) { return url; }
}

async function add(item) {
  item = { ...item, img: await toData(item.img) };
  const { queue } = await chrome.storage.local.get({ queue: [] });
  queue.push(item);
  await chrome.storage.local.set({ queue });
  const [t] = await chrome.tabs.query({ url: BOOK + '*' });
  if (t) {
    await chrome.tabs.update(t.id, { active: true });
    await chrome.windows.update(t.windowId, { focused: true });
    chrome.tabs.sendMessage(t.id, { type: 'deliver' }).catch(() => chrome.tabs.reload(t.id));
  } else {
    chrome.tabs.create({ url: BOOK });
  }
}
