// A small "Mon book" drop zone appears in the corner while an image is dragged.
(() => {
  if (window.__mbZone) return;
  window.__mbZone = true;

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    .z{width:176px;height:124px;box-sizing:border-box;border:2px dashed #ff8811;border-radius:12px;background:#0a0a0aee;color:#f4efec;
      display:grid;place-items:center;text-align:center;font:500 14px/1.35 -apple-system,system-ui,sans-serif;box-shadow:0 12px 30px #0008;
      transition:transform .2s,background .2s}
    .z.on{background:#ff8811;color:#0a0a0a;transform:scale(1.06)}
    b{display:block;font-size:22px;line-height:1;margin-bottom:6px}
    small{display:block;opacity:.7;font-size:12px;margin-top:2px}
  </style><div class="z"><div><b>+</b>Mon book<small>Dépose l'image ici</small></div></div>`;
  const zone = root.querySelector('.z');
  const label = zone.querySelector('div');
  const idle = label.innerHTML;
  (document.body || document.documentElement).appendChild(host);

  let dragged = '', hideT;
  const show = () => { clearTimeout(hideT); label.innerHTML = idle; host.style.display = 'block'; };
  const hide = (ms = 0) => { clearTimeout(hideT); hideT = setTimeout(() => { host.style.display = 'none'; zone.classList.remove('on'); }, ms); };
  const imgIn = el => el && (el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img'));

  // drag started on this page: remember which image
  document.addEventListener('dragstart', e => {
    const im = imgIn(e.target);
    if (!im) return;
    dragged = im.currentSrc || im.src;
    show();
  }, true);
  document.addEventListener('dragend', () => { dragged = ''; hide(150); }, true);
  // drag coming from elsewhere (another tab, the Finder)
  window.addEventListener('dragenter', e => {
    const t = e.dataTransfer && e.dataTransfer.types;
    if (t && (t.includes('Files') || t.includes('text/uri-list'))) show();
  }, true);
  window.addEventListener('dragleave', e => { if (!e.relatedTarget && !dragged) hide(300); }, true);

  host.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); clearTimeout(hideT); zone.classList.add('on'); });
  host.addEventListener('dragleave', () => zone.classList.remove('on'));
  host.addEventListener('drop', async e => {
    e.preventDefault(); e.stopPropagation();
    zone.classList.remove('on');
    const dt = e.dataTransfer;
    let src = dragged;
    const file = [...dt.files].find(f => f.type.startsWith('image/'));
    if (!src && !file) {
      const m = (dt.getData('text/html') || '').match(/<img[^>]+src=["']([^"']+)["']/i);
      src = m ? m[1].replace(/&amp;/g, '&') : (dt.getData('text/uri-list') || '').split(/\r?\n/)[0];
    }
    let item;
    if (file) {
      const data = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
      item = { img: data, name: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') };
    } else if (src) {
      item = __mbMeta(new URL(src, location.href).href);
    } else {
      label.innerHTML = 'Pas d’image ici'; hide(1200); return;
    }
    chrome.runtime.sendMessage({ type: 'add', item });
    label.innerHTML = '<b>✓</b>Envoyé dans Mon book';
    dragged = '';
    hide(1200);
  });
})();
