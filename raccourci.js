// Script of the iOS Shortcut « Ajouter à Mon book » (action « Exécuter JavaScript sur une page web »).
// Reads the product on the page shared from Safari and returns the Mon book address that opens the fiche.
(() => {
  const q = s => document.querySelector(s);
  const mc = (...n) => { for (const k of n) { const m = q(`meta[property="${k}"],meta[name="${k}"],meta[itemprop="${k}"]`); if (m && m.content && m.content.trim()) return m.content.trim(); } return ''; };
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  let prod = null;
  const walk = o => { if (!o || prod) return; if (Array.isArray(o)) return o.forEach(walk); if (typeof o !== 'object') return; const t = [].concat(o['@type'] || []); if (t.includes('Product') || t.includes('ProductGroup')) { prod = o; return; } if (o['@graph']) walk(o['@graph']); };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(s.textContent)); } catch (e) {} }
  const offer = prod && [].concat(prod.offers || [])[0];
  const bOf = b => (b && typeof b === 'object' ? b.name : b) || '';
  const imOf = i => typeof i === 'string' ? i : i && (i.url || i.contentUrl) || '';
  let dl = ''; try { dl = JSON.stringify(window.dataLayer || []).slice(0, 400000); } catch (e) {}
  const dlB = dl.match(/"item_brand"\s*:\s*"([^"]{1,60})"/) || dl.match(/"brand"\s*:\s*"([^"]{1,60})"/);
  const dlP = [...dl.matchAll(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)/g)].find(m => parseFloat(m[1].replace(',', '.')) > 0);
  const host = location.hostname.replace(/^www\d?\./, '');
  const site = mc('og:site_name', 'application-name') || host.split('.').slice(-2, -1)[0].replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  let name = clean(prod && prod.name) || clean(mc('og:title', 'twitter:title') || document.title);
  const bar = name.lastIndexOf(' | ');
  if (bar > 0 && name.length - bar <= 33) name = name.slice(0, bar).trim();
  // biggest image on screen when the page gives none
  const big = () => { let b = null, a = 0; for (const i of document.images) { const s = i.naturalWidth * i.naturalHeight; if (s > a) { a = s; b = i; } } return b ? b.currentSrc || b.src : ''; };
  let img = imOf([].concat(prod && prod.image || [])[0]) || mc('og:image', 'og:image:secure_url', 'twitter:image') || big();
  try { img = new URL(img, location.href).href; } catch (e) {}
  const canon = (q('link[rel="canonical"]') || {}).href || mc('og:url');
  const d = {
    img,
    name: name.slice(0, 120),
    brand: clean(bOf(prod && prod.brand) || mc('product:brand', 'og:brand', 'brand') || (dlB && dlB[1]) || site).slice(0, 60),
    price: parseFloat(String((offer && (offer.price || offer.lowPrice)) || mc('product:price:amount', 'og:price:amount') || (dlP && dlP[1]) || '').replace(',', '.')) || 0,
    link: canon && /^https?:/.test(canon) ? canon : location.href
  };
  completion('https://clementcazauran.github.io/mon-book/#add=' + encodeURIComponent(JSON.stringify(d)));
})();
