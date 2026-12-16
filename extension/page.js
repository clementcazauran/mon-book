// A small "Mon book" drop zone appears in the corner while an image or a link is dragged.
// Image: one zone (new fiche). Link: one zone (Liens utiles). Image inside a link, or a link
// from elsewhere: the zone splits in two and the half you drop on decides.
(() => {
  if (window.__mbZone) return;
  window.__mbZone = true;

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    .w{display:flex;gap:8px}
    .z{width:176px;height:124px;box-sizing:border-box;border:2px dashed #ff8811;border-radius:12px;background:#0a0a0aee;color:#f4efec;
      display:grid;place-items:center;text-align:center;font:500 14px/1.35 -apple-system,system-ui,sans-serif;box-shadow:0 12px 30px #0008;
      transition:transform .2s,background .2s}
    .w.split .z{width:132px}
    .z.on{background:#ff8811;color:#0a0a0a;transform:scale(1.06)}
    .z[hidden]{display:none}
    b{display:block;font-size:22px;line-height:1;margin-bottom:6px}
    small{display:block;opacity:.7;font-size:12px;margin-top:2px}
  </style><div class="w"><div class="z" data-k="card"></div><div class="z" data-k="link"></div></div>`;
  const wrap = root.querySelector('.w');
  const zCard = root.querySelector('[data-k="card"]');
  const zLink = root.querySelector('[data-k="link"]');
  const TXT = {
    card: ['+', 'Mon book', 'Dépose l’image ici'],
    cardS: ['+', 'Fiche', 'Avec l’image'],
    link: ['↗', 'Liens utiles', 'Dépose le lien ici'],
    linkS: ['↗', 'Lien', 'Dans Liens utiles']
  };
  const say = (z, [b, t, s]) => { z.innerHTML = `<div><b>${b}</b>${t}<small>${s}</small></div>`; };
  (document.body || document.documentElement).appendChild(host);

  let dragged = '', href = '', name = '', mode = '', local = false, hideT;
  // mode: 'img' (fiche only), 'link' (link only), 'split' (both halves)
  const show = m => {
    clearTimeout(hideT); mode = m;
    wrap.classList.toggle('split', m === 'split');
    zCard.hidden = m === 'link'; zLink.hidden = m === 'img';
    say(zCard, m === 'split' ? TXT.cardS : TXT.card);
    say(zLink, m === 'split' ? TXT.linkS : TXT.link);
    host.style.display = 'block';
  };
  const hide = (ms = 0) => { clearTimeout(hideT); hideT = setTimeout(() => { host.style.display = 'none'; zCard.classList.remove('on'); zLink.classList.remove('on'); }, ms); };
  const reset = () => { dragged = ''; href = ''; name = ''; local = false; };
  const imgIn = el => el && (el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img'));
  const isImgUrl = u => /\.(jpe?g|png|gif|webp|avif|svg)(\?|#|$)/i.test(u);
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  // after the extension is updated, this copy of the script is cut off from it until the page reloads
  const send = msg => {
    try {
      if (!chrome.runtime || !chrome.runtime.id) return false;
      const p = chrome.runtime.sendMessage(msg);
      if (p && p.catch) p.catch(() => {});
      return true;
    } catch (e) { return false; }
  };
  const stale = z => { say(z, ['↻', 'Recharge la page', 'L’extension vient d’être mise à jour']); zCard.hidden = z !== zCard; zLink.hidden = z !== zLink; wrap.classList.remove('split'); reset(); hide(2500); };

  // drag started on this page: remember the image and/or the link
  // only real gestures: a web page could otherwise fake a drag and drop to push things into Mon book
  document.addEventListener('dragstart', e => {
    if (!e.isTrusted) return;
    const t = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    const im = imgIn(t);
    const a = t && t.closest && t.closest('a[href]');
    reset();
    if (im) dragged = im.currentSrc || im.src;
    if (a && /^https?:/i.test(a.href) && !isImgUrl(a.href)) {
      href = a.href;
      name = clean(a.getAttribute('aria-label') || a.textContent || a.title || (im && im.alt));
    }
    if (!dragged && !href) return;
    local = true;
    show(dragged && href ? 'split' : dragged ? 'img' : 'link');
  }, true);
  document.addEventListener('dragend', () => { reset(); hide(150); }, true);
  // drag coming from elsewhere (another tab, the address bar, the Finder)
  window.addEventListener('dragenter', e => {
    if (local || !e.isTrusted) return;
    const t = e.dataTransfer && e.dataTransfer.types;
    if (!t) return;
    if (t.includes('Files')) show('img');
    else if (t.includes('text/uri-list')) show('split');
  }, true);
  window.addEventListener('dragleave', e => { if (!e.relatedTarget && !local) hide(300); }, true);

  // which half is under the pointer (the shadow root is closed, so go by position)
  const zoneAt = e => {
    if (mode !== 'split') return mode === 'link' ? zLink : zCard;
    const r = zLink.getBoundingClientRect();
    return e.clientX >= r.left - 4 ? zLink : zCard;
  };
  host.addEventListener('dragover', e => {
    if (!e.isTrusted) return;
    e.preventDefault(); e.stopPropagation(); clearTimeout(hideT);
    const z = zoneAt(e);
    zCard.classList.toggle('on', z === zCard); zLink.classList.toggle('on', z === zLink);
  });
  host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) { zCard.classList.remove('on'); zLink.classList.remove('on'); } });
  host.addEventListener('drop', async e => {
    if (!e.isTrusted) return;
    e.preventDefault(); e.stopPropagation();
    const z = zoneAt(e);
    zCard.classList.remove('on'); zLink.classList.remove('on');
    const dt = e.dataTransfer;
    const done = msg => { say(z, ['✓', msg, '']); zCard.hidden = z !== zCard; zLink.hidden = z !== zLink; wrap.classList.remove('split'); reset(); hide(1200); };

    if (z === zLink) {
      let url = href, nm = name;
      if (!url) {
        const moz = (dt.getData('text/x-moz-url') || '').split(/\r?\n/);
        url = (dt.getData('text/uri-list') || '').split(/\r?\n/).find(l => l && !l.startsWith('#')) || moz[0] || '';
        const m = (dt.getData('text/html') || '').match(/<a[^>]*>([\s\S]*?)<\/a>/i);
        nm = clean(moz[1] || (m && m[1].replace(/<[^>]+>/g, '')) || '');
        if (nm === url) nm = '';
      }
      if (!/^https?:/i.test(url)) { say(z, ['×', 'Pas de lien ici', '']); reset(); hide(1200); return; }
      if (!send({ type: 'link', item: { url, name: nm } })) { stale(z); return; }
      done('Lien envoyé');
      return;
    }

    let src = dragged;
    const file = [...dt.files].find(f => f.type.startsWith('image/'));
    if (!src && !file && !local) {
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
      say(z, ['×', 'Pas d’image ici', '']); reset(); hide(1200); return;
    }
    if (!send({ type: 'add', item })) { stale(z); return; }
    done('Envoyé dans Mon book');
  });
})();
