// Applies the saved colours before the page draws (no flash of the default theme).
window.mbApply=(c,a)=>{const ok=v=>v&&/^#[0-9a-f]{6}$/i.test(v);c=ok(c)&&c.toLowerCase()!=='#0a0a0a'?c.toLowerCase():'';a=ok(a)&&a.toLowerCase()!=='#ff8811'?a.toLowerCase():'';
  const r=document.documentElement.style,m=document.querySelector('meta[name=theme-color]');
  ['--bg','--sf','--sf2','--ln','--ink','--mut','color-scheme','--acc','--sec','--mix','--on-acc'].forEach(p=>r.removeProperty(p));if(m)m.content=c||'#0A0A0A';
  if(!c&&!a)return;
  const rgb=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)),L=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4},lum=x=>.2126*L(x[0])+.7152*L(x[1])+.0722*L(x[2]);
  const hx=x=>'#'+x.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),mx=(p,q,t)=>hx(p.map((v,i)=>v+(q[i]-v)*t));
  const B=rgb(c||'#0a0a0a'),light=lum(B)>.35,I=light?[24,18,16]:[244,239,236];
  if(c){r.setProperty('--bg',c);r.setProperty('--ink',hx(I));r.setProperty('color-scheme',light?'light':'dark')}
  r.setProperty('--mut',mx(B,I,.62));
  if(a){const A=rgb(a),S=hx(A.map(v=>v*.55));r.setProperty('--acc',a);r.setProperty('--sec',S);r.setProperty('--mix',`color-mix(in srgb,${S} 55%,${a})`);r.setProperty('--on-acc',lum(A)>.3?'#0A0A0A':'#ffffff');
    r.setProperty('--sf',mx(B,A,.07));r.setProperty('--sf2',mx(B,A,.11));r.setProperty('--ln',mx(B,A,.3))}
  else{r.setProperty('--sf',mx(B,I,.06));r.setProperty('--sf2',mx(B,I,.1));r.setProperty('--ln',mx(B,I,.18))}};
window.mbTheme=c=>{window._mbc=c;mbApply(c,window._mba)};window.mbAcc=a=>{window._mba=a;mbApply(window._mbc,a)};
try{window._mbc=localStorage.getItem('mb-theme');window._mba=localStorage.getItem('mb-acc');mbApply(window._mbc,window._mba)}catch(e){}
