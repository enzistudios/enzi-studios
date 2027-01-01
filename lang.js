/* eNZi Sprachen. Schlüssel ist immer der deutsche Originaltext, Wörterbücher: lang-<sprache>.js (Seite), lang-ds-<sprache>.js (Datenschutz).
   Fehlt eine Übersetzung, bleibt der deutsche Text stehen. Auf Deutsch greift die Datei nicht in die Seite ein. Mehr in EINBAU.md */
(()=>{'use strict';
const V='6c7fa10b'; /* setzt build_public.py, gegen alte Zwischenspeicher */
const me=document.currentScript,BASE=new URL('.',me.src).href,W=me.dataset.w?me.dataset.w+'-':'',EMB=!!window.ENZI_EMBED,H=document.documentElement;
const NAMES={de:'Deutsch',en:'English',pl:'Polski',fr:'Français',uk:'Українська',ru:'Русский'},KEY='enzi-lang';
const WORD={de:'Sprache',en:'Language',pl:'Język',fr:'Langue',uk:'Мова',ru:'Язык'},LOC={de:'de-DE',en:'en-GB',pl:'pl-PL',fr:'fr-FR',uk:'uk-UA',ru:'ru-RU'};
const NOTE={en:['This is a translation. Only the German version is authoritative.','Read the German version'],pl:['To jest tłumaczenie. Wiążąca jest tylko wersja niemiecka.','Pokaż wersję niemiecką'],fr:['Ceci est une traduction. Seule la version allemande fait foi.','Lire la version allemande'],uk:['Це переклад. Визначальною є лише німецька версія.','Відкрити німецьку версію'],ru:['Это перевод. Определяющей является только немецкая версия.','Открыть немецкую версию']};
const ok=l=>Object.hasOwn(NAMES,l),store=(s,k,v)=>{try{return v===undefined?window[s].getItem(k):v===null?window[s].removeItem(k):window[s].setItem(k,v)}catch{return null}};
function pick(){let u='';try{u=(new URLSearchParams(location.search).get('lang')||'').toLowerCase()}catch{}
 if(ok(u)){store('sessionStorage',KEY,u);return u}
 for(const s of['sessionStorage','localStorage']){const v=store(s,KEY);if(v&&ok(v))return v}
 for(const n of navigator.languages?.length?navigator.languages:[navigator.language||'']){const l=String(n).toLowerCase().split(/[-_]/)[0];if(ok(l))return l}
 return'en'}
let lang=pick();const D={},have=new Set(),miss=new Set();let cache=new Map(),pats=null,rev=null;

/* ---------- Übersetzen ---------- */
const PH={n:'(-?[\\d.]+(?:,\\d+)?)',d:'(\\d\\d\\.\\d\\d\\.\\d{4})',h:'(\\d\\d:\\d\\d)',D:'(\\d{1,2}\\. (?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember) \\d{4})',x:'(.+?)',t:'(.+?)'};
const MON='Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' '),sp=s=>s.replace(/\u202f/g,'\u00a0');
const FMT={x:s=>s,h:s=>s,t:s=>tr(s),n:s=>sp(Number(s.replace(/\./g,'').replace(',','.')).toLocaleString(LOC[lang])),
 d:s=>{const[a,b,c]=s.split('.');return new Date(+c,b-1,+a).toLocaleDateString(LOC[lang],{day:'2-digit',month:'2-digit',year:'numeric'})},
 D:s=>{const[a,b,c]=s.split(' ');return sp(new Date(+c,MON.indexOf(b),parseInt(a)).toLocaleDateString(LOC[lang],{day:'numeric',month:'long',year:'numeric'}))}};
const build=()=>pats=Object.keys(D[lang]).filter(k=>/\{[ndhDxt]\}/.test(k)).map(k=>({out:D[lang][k],kinds:[...k.matchAll(/\{([ndhDxt])\}/g)].map(m=>m[1]),re:new RegExp('^'+k.split(/(\{[ndhDxt]\})/).map(s=>/^\{.\}$/.test(s)?PH[s[1]]:s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('')+'$')}));
/* key: deutscher Text ohne Rand-Leerzeichen. undefined = keine Übersetzung */
function look(key){if(cache.has(key))return cache.get(key);let o;const d=D[lang];
 if(Object.hasOwn(d,key))o=d[key];else for(const p of pats||build()){const m=p.re.exec(key);if(!m)continue;const a={};p.kinds.forEach((k,i)=>(a[k]||=[]).push(FMT[k](m[i+1])));o=p.out.replace(/\{([ndhDxt])\}/g,(z,k)=>a[k]?.shift()??'');break}
 if(cache.size>4000)cache.clear();cache.set(key,o);return o}
const norm=s=>s.replace(/\s+/g,' ').trim();
function tr(s){if(lang==='de'||!D[lang])return s;const k=norm(s);if(!k)return s;const o=look(k);
 if(o===undefined){if(/\p{L}{2}/u.test(k)&&miss.size<3000)miss.add(k);return s}const v=/^[.,:]/.test(o)?'':s.match(/^\s*/)[0];return v+o+s.match(/\s*$/)[0]}
/* Manche Stellen merken sich den sichtbaren Text und setzen ihn später wieder ein (z.B. Knöpfe während des Ladens). Dann das deutsche Original wiederfinden. */
function orig(s){if(lang==='de'||!D[lang])return s;const k=norm(s);if(!k||look(k)!==undefined)return s;
 if(!rev){rev=new Map();for(const g in D[lang])if(!g.includes('{')&&!rev.has(D[lang][g]))rev.set(D[lang][g],g)}return rev.get(k)??s}

/* ---------- Seite ---------- */
const ATT=['aria-label','title','alt','placeholder'],SEL=ATT.map(a=>`[${a}]`).join(),tx=new WeakMap(),at=new WeakMap(),NO=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','CODE']);
/* Hier steht ein Name, den jemand selbst gewählt hat: nur den Ersatztext übersetzen */
const OWN=[['#acct.in','Konto'],['#acd .nm','Dein Konto']];
const skip=e=>NO.has(e.tagName)||!!e.closest('[data-lg],[data-own],#q,.ch h1,.lit')||(EMB&&!e.closest('#acd'));
function text(n){const p=n.parentElement;if(!p||!/\S/.test(n.data)||skip(p))return;let s=tx.get(n);
 if(!s||s.o!==n.data){for(const[q,only]of OWN)if(p.matches(q)&&n.data!==only&&n.data!==s?.o)return;s={src:orig(n.data)}}
 s.o=tr(s.src);tx.set(n,s);if(n.data!==s.o)n.data=s.o}
function attr(e,a){const v=e.getAttribute(a);if(!v||e.closest('[data-lg],.ch h1')||(EMB&&!e.closest('#acd')))return;let m=at.get(e);if(!m)at.set(e,m={});let s=m[a];if(!s||s.o!==v)s=m[a]={src:orig(v)};s.o=tr(s.src);if(v!==s.o)e.setAttribute(a,s.o)}
/* Überschriften aus einzelnen Buchstaben und der Absatz aus einzelnen Wörtern: Original merken, gleich aufgebaut neu füllen */
const parts=new WeakMap();
function special(){if(EMB)return;
 for(const h of document.querySelectorAll('.ch h1[aria-label]')){let s=parts.get(h);if(!s)parts.set(h,s={src:h.getAttribute('aria-label'),l:'de'});if(s.l===lang)continue;s.l=lang;const w=tr(s.src);h.setAttribute('aria-label',w);h.replaceChildren(...[...w].map((c,i)=>{const e=document.createElement('i');e.setAttribute('aria-hidden','true');e.style.setProperty('--i',i);e.textContent=c===' '?'\u00a0':c;return e}));h.style.setProperty('--ln',w.length)}
 const p=document.querySelector('.lit'),q=p&&[...p.children];if(q?.length){let s=parts.get(p);if(!s)parts.set(p,s={src:q.map(x=>x.textContent).join(' '),l:'de'});if(s.l!==lang){s.l=lang;const w=tr(s.src).split(' '),n=q.length;q.forEach((e,i)=>e.textContent=w.slice(Math.floor(i*w.length/n),Math.floor((i+1)*w.length/n)).join(' '))}}}
function walk(r){if(r.nodeType===3)return text(r);if(r.nodeType!==1||NO.has(r.tagName))return;const w=document.createTreeWalker(r,4);while(w.nextNode())text(w.currentNode);
 for(const e of[r,...r.querySelectorAll(SEL)])for(const a of ATT)if(e.hasAttribute(a))attr(e,a)}
const mo=new MutationObserver(l=>{const seen=new Set();let k=0;for(const m of l){if(m.target.id==='q')continue;k=1;if(m.type==='characterData')text(m.target);else if(m.type==='attributes')attr(m.target,m.attributeName);else for(const n of m.addedNodes)if(!seen.has(n)&&n.isConnected){seen.add(n);walk(n)}}if(k){special();mo.takeRecords()}});
const watch=()=>{mo.disconnect();if(lang!=='de'&&D[lang])mo.observe(H,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATT})};
let desc;const meta=()=>{const m=document.querySelector('meta[name=description]');if(!m||EMB)return;desc??=m.content;m.content=tr(desc)};
function apply(){H.lang=EMB?H.lang:lang;const f=document.getElementById('lgfont');if(f)f.media=lang==='de'?'not all':'all';walk(H);special();meta();label();watch()}

/* ---------- Wörterbücher laden ---------- */
const file=l=>BASE+'lang-'+W+l+'.js?v='+V;
const load=l=>l==='de'||have.has(l)?Promise.resolve():new Promise((y,n)=>{const e=document.createElement('script');e.src=file(l);e.onload=()=>have.has(l)?y():n(Error(l));e.onerror=()=>{e.remove();n(Error(l))};document.head.append(e)});
/* part: Zusatzdatei, z.B. lang-intern.js */
function add(l,o,part){D[l]=Object.assign(D[l]||{},o);if(!part)have.add(l);if(l===lang&&have.has(l)){cache.clear();pats=rev=null;miss.clear();apply()}}

/* ---------- Umschalten ohne Neuladen ---------- */
/* Die Stelle, die man gerade liest, bleibt im Bild, auch wenn die Texte darüber länger oder kürzer werden */
function hold(){if(!scrollY||EMB)return()=>{};const y=innerHeight*.35;let b=null,h=1/0;for(const e of document.querySelectorAll('main section,main .ch,main p,main h2,footer')){const r=e.getBoundingClientRect();if(r.height&&r.top<=y&&r.bottom>=y&&r.height<h){b=e;h=r.height}}
 if(!b)return()=>{};const r=b.getBoundingClientRect(),f=(y-r.top)/r.height;return()=>{const n=b.getBoundingClientRect();scrollTo({top:scrollY+n.top+f*n.height-y,behavior:'instant'})}}
const ping=()=>{dispatchEvent(new Event('enzi-lang'));dispatchEvent(new Event('resize'))};
let want=lang;async function set(l,save=true){if(!ok(l))return;want=l;try{await load(l)}catch{want=lang;return}if(want!==l)return;
 if(save){store('localStorage',KEY,l);store('sessionStorage',KEY,null);try{const u=new URL(location.href);if(u.searchParams.has('lang')){u.searchParams.delete('lang');history.replaceState(history.state,'',u)}}catch{}}
 if(l===lang)return;const back=hold();lang=l;cache.clear();pats=rev=null;miss.clear();fonts();apply();back();ping();document.fonts?.ready.then(()=>{if(lang===l)ping()})}

/* ---------- Umschalter ---------- */
const GLOBE='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18"/></svg>';
const opts=()=>Object.entries(NAMES).map(([k,n])=>`<button type="button" lang="${k}" data-l="${k}" aria-pressed="${k===lang}">${n}</button>`).join('');
const box=(tag,cls,html)=>{const e=document.createElement(tag);e.className=cls;e.dataset.lg='';e.innerHTML=html;return e};
function label(){for(const b of document.querySelectorAll('[data-lg] [data-l]'))b.setAttribute('aria-pressed',b.dataset.l===lang);for(const g of document.querySelectorAll('[data-lg] [role=group]'))g.setAttribute('aria-label',WORD[lang]);
 const b=document.getElementById('lgb');if(b){b.setAttribute('aria-label',WORD[lang]+': '+NAMES[lang]);b.lang=lang;b.lastElementChild.textContent=NAMES[lang]}
 const n=document.querySelector('.lgn');if(n){n.hidden=lang==='de';if(NOTE[lang])n.replaceChildren(NOTE[lang][0]+' ',Object.assign(document.createElement('button'),{type:'button',textContent:NOTE[lang][1]}))}}
const panel=o=>{const p=document.getElementById('lgp'),b=document.getElementById('lgb');if(!p||p.hidden===!o)return;p.hidden=!o;b.setAttribute('aria-expanded',o);if(o)p.querySelector('[aria-pressed=true]').focus({preventScroll:true})};
/* Kopfzeile und Handymenü. Aufruf direkt hinter </nav>, damit beim Laden nichts springt */
function nav(){const a=document.getElementById('acct'),m=document.getElementById('menu'),h=document.querySelector('body>header'),e=box('div','lgs',`<button type="button" id="lgb" aria-expanded="false" aria-controls="lgp">${GLOBE}<span></span></button><div id="lgp" role="group" hidden>${opts()}</div>`);
 if(document.getElementById('lgb'))return;if(a)a.before(e);else if(h)h.lastElementChild.before(e);else return;
 if(m)m.append(box('li','lgm',`<div role="group">${opts()}</div>`));label()}
function foot(){const f=document.querySelector('footer');if(EMB||!f||f.querySelector('.lgf'))return;const e=box('div','lgf',`<div role="group">${opts()}</div>`),s=f.querySelector('small');s?s.before(e):f.append(e);
 const h=W&&document.querySelector('main h1');if(h){const n=box('p','lgn','');h.after(n)}label()}
document.addEventListener('click',e=>{const t=e.target,b=t.closest?.('[data-lg] button');if(!b)return panel(false);
 if(b.id==='lgb')return panel(document.getElementById('lgp').hidden);
 if(b.closest('.lgn'))return void set('de').then(()=>document.querySelector('main h1')?.scrollIntoView({block:'center'}));
 set(b.dataset.l);if(b.closest('#lgp')){panel(false);document.getElementById('lgb').focus()}else if(b.closest('.lgm')){const m=document.getElementById('mb');if(m?.getAttribute('aria-expanded')==='true'){m.click();m.focus()}}});
document.addEventListener('keydown',e=>{const p=document.getElementById('lgp');if(!p||p.hidden)return;if(e.key==='Escape'){panel(false);document.getElementById('lgb').focus()}
 const d={ArrowDown:1,ArrowUp:-1}[e.key];if(d&&p.contains(document.activeElement)){e.preventDefault();const b=[...p.children];b[(b.indexOf(document.activeElement)+d+b.length)%b.length].focus()}});
document.addEventListener('focusin',e=>{if(!e.target.closest?.('.lgs'))panel(false)});
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue&&ok(e.newValue)&&!store('sessionStorage',KEY))set(e.newValue,false)});

/* Schriften: Mona kann kein Polnisch und kein Kyrillisch. Nur in den Fremdsprachen und nur, wenn die Zeichen vorkommen */
const css=document.createElement('style');css.id='lgfont';css.media=lang==='de'?'not all':'all';
css.textContent=[['mona-ext','U+0100-0130,U+0132-0151,U+0154-02AF,U+1E00-1EFF'],['mona-kyr','U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116']].map(([f,r])=>`@font-face{font-family:Mona;src:url(${BASE}img/${f}.woff2) format('woff2');font-weight:200 900;font-stretch:75% 125%;font-display:swap;unicode-range:${r}}`).join('');
const fonts=()=>{const f={pl:'mona-ext',uk:'mona-kyr',ru:'mona-kyr'}[lang];if(!f||document.querySelector(`link[data-f="${f}"]`))return;const l=document.createElement('link');Object.assign(l,{rel:'preload',as:'font',type:'font/woff2',crossOrigin:'anonymous',href:BASE+'img/'+f+'.woff2'});l.dataset.f=f;document.head.append(l)};
const ui=document.createElement('style');ui.textContent=`
[data-lg] button{font:600 15px/1.2 Mona,system-ui,sans-serif;color:#c9c9d2;background:none;border:0;cursor:pointer;text-align:left}[data-lg] button:hover{color:#fff}[data-lg] [aria-pressed=true]{color:#fff}
html:not([lang=uk],[lang=ru]) [data-lg] :is([lang=uk],[lang=ru]){font-family:system-ui,sans-serif}
.lgs{position:relative;flex:none;margin-left:22px}#lgb{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 6px}#lgb svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.700}
.lgs+#acct{margin-left:16px}
#lgp{position:absolute;right:0;top:50px;z-index:1;width:196px;padding:8px;border-radius:20px;background:#15151b;box-shadow:0 0 0 1px #34343d,0 24px 60px rgba(0,0,0,.7)}#lgp[hidden]{display:none}
#lgp button{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:0 14px;border-radius:12px;font-size:16px}#lgp button:hover{background:#26262e}
#lgp [aria-pressed=true]::after{content:"";width:12px;height:6px;margin:0 2px 4px;border:solid var(--th,#00c8ff);border-width:0 0 2.500px 2.500px;rotate:-45deg}
html:not([lang=de]) .ch h1{white-space:nowrap;font-size:min(clamp(62px,15vw,210px),(100vw - 2*var(--pad))/(var(--ln,9)*.72))!important}
@media(max-width:560px){html:not([lang=de]) #pl header>#plt{flex:0 1 auto!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}html:not([lang=de]) #cst{flex:0 0 auto;max-width:134px;padding-inline:2px;font-size:12px}}
.lgm{display:none}.lgf{margin:0 0 28px}.lgf>div,.lgm>div{display:flex;flex-wrap:wrap;gap:0 24px}.lgf button{min-height:44px;padding:0}.lgf [aria-pressed=true]{box-shadow:inset 0 -2px var(--th,#fff);border-radius:0}
.lgn button{padding:10px 0;color:#6fd6ff;text-decoration:underline;text-underline-offset:4px;font:inherit}
@media(max-width:980px){#nav #lgb span{display:none}#nav .lgs{margin-left:14px}}@media(max-width:560px){#lgb span{display:none}}
@media(max-width:820px){#nav .lgs{display:none}#nav .lgs+#acct{margin-left:auto}#nav ul{overflow-y:auto}.lgm{display:block;margin-top:14px;padding-top:14px;border-top:1px solid #34343d}.lgm>div{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.lgm button{min-height:48px;padding:0;font-size:18px}.lgm [aria-pressed=true]{text-decoration:underline;text-decoration-color:var(--th,#00c8ff);text-decoration-thickness:3px;text-underline-offset:7px}}`;
if(EMB)document.head.append(css);else document.head.append(css,ui);

window.EnziLang={get lang(){return lang},names:NAMES,set,add,nav,t:tr,missing:()=>[...miss],dict:()=>D[lang]||{}};
window.T=s=>typeof s==='string'?tr(s):s;
if(!EMB)H.lang=lang;fonts();
/* Während die Seite noch lädt, das Wörterbuch direkt an dieser Stelle einreihen: So wird nie zuerst Deutsch gezeichnet */
if(lang!=='de'){if(document.readyState==='loading')document.write('<script src="'+file(lang).replace(/"/g,'')+'"><\/script>');else load(lang).catch(()=>{})}
const ready=()=>{if(lang!=='de'&&!have.has(lang)){lang=want='de';H.lang=EMB?H.lang:lang}nav();foot();apply()};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ready):ready();
})();
