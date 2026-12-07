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
  add(await shopData(item, tab.id, info.frameId || 0));
});

// brand and price that the shop only gives to its analytics (window.dataLayer, Google ecommerce)
async function shopData(item, tabId, frameId = 0) {
  if (!item || !item.weak || tabId == null) return item;
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [frameId] }, world: 'MAIN',
      func: () => { try { return JSON.stringify(window.dataLayer || []).slice(0, 400000); } catch (e) { return ''; } }
    });
    const t = (r && r.result) || '';
    const b = t.match(/"item_brand"\s*:\s*"([^"]{1,60})"/) || t.match(/"brand"\s*:\s*"([^"]{1,60})"/);
    const p = [...t.matchAll(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)/g)].find(m => parseFloat(m[1].replace(',', '.')) > 0);
    if (b) item = { ...item, brand: b[1] };
    if (p && !(item.price > 0)) item = { ...item, price: parseFloat(p[1].replace(',', '.')) };
  } catch (e) {}
  return item;
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.type === 'add') { shopData(m.item, sender.tab && sender.tab.id, sender.frameId || 0).then(add); return; }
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
