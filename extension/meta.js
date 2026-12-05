// Reads what the page says about the image: product name, brand, price, link.
// Order of trust: product data (JSON-LD), then the card around the image, then the page's own tags.
var __mbMeta = function (src) {
  const q = s => document.querySelector(s);
  const metaC = (...names) => {
    for (const n of names) {
      const m = q(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`);
      if (m && m.content && m.content.trim()) return m.content.trim();
    }
    return '';
  };
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

  // the image element itself (to find its link, alt text and the largest version)
  const img = [...document.images].find(i => i.currentSrc === src || i.src === src) || null;
  let best = src;
  if (img && img.srcset) {
    let w = 0;
    for (const part of img.srcset.split(',')) {
      const [u, d] = part.trim().split(/\s+/);
      const n = parseFloat(d) || 1;
      if (u && n > w) { w = n; best = new URL(u, location.href).href; }
    }
  }

  // JSON-LD Product
  let prod = null;
  const walk = o => {
    if (!o || prod) return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (typeof o !== 'object') return;
    const t = [].concat(o['@type'] || []);
    if (t.includes('Product') || t.includes('ProductGroup')) { prod = o; return; }
    if (o['@graph']) walk(o['@graph']);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { walk(JSON.parse(s.textContent)); } catch (e) {}
  }
  const offer = prod && [].concat(prod.offers || [])[0];
  // no product data: many shops still list brand and price for their analytics (Google ecommerce)
  let ecoBrand = '', ecoPrice = 0;
  if (!prod) {
    for (const s of document.querySelectorAll('script:not([src])')) {
      const t = s.textContent;
      if (!/ecommerce|item_brand|"products?"/.test(t)) continue;
      const b = t.match(/"item_brand"\s*:\s*"([^"]{1,60})"/) || t.match(/"brand"\s*:\s*"([^"]{1,60})"/);
      const pr = [...t.matchAll(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)/g)].find(m => parseFloat(m[1].replace(',', '.')) > 0);
      if (b && !ecoBrand) ecoBrand = b[1];
      if (pr && !ecoPrice) ecoPrice = parseFloat(pr[1].replace(',', '.'));
      if (ecoBrand && ecoPrice) break;
    }
  }
  const brandOf = b => (b && typeof b === 'object' ? b.name : b) || '';

  // site name, from the page or the address (www.maison-kitsune.com -> Maison Kitsune)
  const host = location.hostname.replace(/^www\d?\./, '');
  const site = metaC('og:site_name', 'application-name') ||
    host.split('.').slice(-2, -1)[0].replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  // a thumbnail on a listing page links to its own product page
  const a = img && img.closest('a[href]');
  const cardLink = a && /^https?:/.test(a.href) && a.href.split('#')[0] !== location.href.split('#')[0] && !/\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(a.href) ? a.href : '';
  // image of another product (listing, "you may also like"): describe that card, not the page's product
  if (cardLink) prod = null;

  let name = clean(prod && prod.name);
  if (!name && cardLink) name = clean(img.alt) || clean(a.textContent).slice(0, 80);
  if (!name) name = clean(metaC('og:title', 'twitter:title') || document.title);
  if (!name && img) name = clean(img.alt);
  // drop "| Site" / "– Site" tails
  if (site) name = name.replace(new RegExp(`\\s*[|–—-]\\s*${site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*$`, 'i'), '').trim();
  // "Product | Shop": drop a short shop name after the last bar
  const bar = name.lastIndexOf(' | ');
  if (bar > 0 && name.length - bar <= 33) name = name.slice(0, bar).trim();
  name = name.slice(0, 120);

  const brand = cardLink ? site : clean(brandOf(prod && prod.brand) || metaC('product:brand', 'og:brand', 'brand') || ecoBrand ||
    ((q('[itemprop="brand"]') || {}).textContent || '') || site).slice(0, 60);

  const price = cardLink ? 0 : parseFloat(String((offer && (offer.price || offer.lowPrice)) ||
    metaC('product:price:amount', 'og:price:amount', 'price') || '').replace(',', '.')) || ecoPrice || 0;

  const canon = (q('link[rel="canonical"]') || {}).href || metaC('og:url');
  const link = cardLink && !prod ? cardLink : (canon && /^https?:/.test(canon) ? canon : location.href);

  // brand only guessed from the site name: the extension then looks at the shop's analytics data
  const weak = !cardLink && !brandOf(prod && prod.brand) && !metaC('product:brand', 'og:brand', 'brand') && !ecoBrand;
  return { img: best, name, brand, price, link, weak };
};
