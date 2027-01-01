/* eNZi: Inhalte des Betreibers (Banner, Neuigkeiten, Projekt-Status, eigene Projekte und Kategorien) für alle Besucher.
   Genau ein GET von enziSite pro Besuch, Bilder einzeln erst bei Bedarf. Geht er schief, bleibt die Seite, wie sie ist.
   Angemeldete Konten: ein kleiner GET auf enziAdmins/<uid>; nur bei true wird admin.js geladen.
   Die Rechte selbst liegen allein in den Datenbank-Regeln, nicht hier. */
(()=>{'use strict';
const CF=window.ENZI_FIREBASE||{},DB=String(CF.databaseURL||'').trim().replace(/\/+$/,'');
if(!DB||!CF.apiKey||window.ENZI_EMBED)return;
const BASE=(()=>{try{return new URL('.',document.currentScript.src).href}catch{return''}})();
const VER='3a6f81da'; /* setzt build_public.py, gegen alte Zwischenspeicher */
const T=s=>window.T?.(s)??s;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const el=(tag,p={},...kids)=>{const e=document.createElement(tag);for(const k in p){if(p[k]==null||p[k]===false)continue;k==='text'?e.textContent=p[k]:k==='cls'?e.className=p[k]:e.setAttribute(k,p[k]===true?'':p[k])}e.append(...kids.filter(k=>k!=null));return e};
const err=code=>Object.assign(new Error(code),{code});

/* ---------- Netz ---------- */
async function req(method,path,o={}){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),o.ms||10000);
 try{let q='';if(o.uid)q='?auth='+encodeURIComponent(await window.EnziCloud.token(o.uid));
  let r;try{r=await fetch(DB+'/'+path+'.json'+q,{method,cache:'no-store',credentials:'omit',signal:c.signal,...(o.body===undefined?{}:{body:JSON.stringify(o.body)})});
   if(r.ok)return await r.json()}catch{throw err('offline')}
  throw err(r.status===401||r.status===403?'denied':'server')}
 finally{clearTimeout(t)}}

/* ---------- Daten prüfen: nichts ungeprüft übernehmen, auch nicht aus der eigenen Datenbank ---------- */
const KINDS={info:'Info',update:'Update',stoerung:'Störung'};
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'',obj=v=>v&&typeof v==='object'?v:{};
/* Nur #route oder https. Alles andere (javascript:, http:, data:) ergibt ''. */
const link=v=>{const s=str(v,301);if(!s||s.length>300)return'';if(s[0]==='#')return/^#[a-z0-9-]{1,40}$/.test(s)?s:'';
 try{const u=new URL(s);return/^https:/i.test(s)&&u.protocol==='https:'&&u.hostname.includes('.')&&!u.username&&!u.password&&u.href.length<=300?u.href:''}catch{return''}};
const day=v=>{const m=/^(20\d\d)-(\d\d)-(\d\d)$/.exec(v);if(!m)return null;const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));return d.toISOString().slice(0,10)===v?d:null};
const ID={post:/^p-[a-z0-9]{6,20}$/,cat:/^k-[a-z0-9]{6,20}$/,any:/^[a-z0-9-]{1,40}$/,pic:/^m[a-z0-9]{8,24}$/,color:/^#[0-9a-f]{6}$/,web:/^w[a-z0-9]{8,24}$/,slug:/^[a-z0-9][a-z0-9-]{1,39}$/},MAX={posts:60,cats:20,plat:16,pics:4,feats:8,btns:4};
const STATUS=['Erschienen','Beta','In Entwicklung','Geplant']; /* werden übersetzt, alles andere bleibt, wie es eingegeben wurde */
const pat=(v,r)=>typeof v==='string'&&r.test(v)?v:'',num=v=>typeof v==='number'&&v>=0&&v<=1e5?v:null,list=(v,n)=>Object.values(obj(v)).slice(0,n);
const texts=x=>({name:str(x.name,60),sub:str(x.sub,80),text:str(x.text,4000),cat:pat(x.cat,ID.any),plat:[...new Set(list(x.plat,MAX.plat).map(v=>str(v,40)).filter(Boolean))],version:str(x.version,24),status:str(x.status,40),order:num(x.order)});
/* Eigenes Projekt. Auch für Entwürfe im Admin-Bereich, die dürfen noch ohne Namen sein */
const webOf=v=>{v=obj(v);const id=pat(v.id,ID.web),s=pat(v.s,ID.slug);return id&&s?{id,s,g:Number(v.g)||0}:null};
const cleanPost=x=>{x=obj(x);return{...texts(x),web:webOf(x.web),color:pat(x.color,ID.color)||'#6fb4ff',img:pat(x.img,ID.pic),pics:list(x.pics,MAX.pics).map(v=>pat(v,ID.pic)).filter(Boolean),
 feats:list(x.feats,MAX.feats).map(v=>({t:str(obj(v).t,60),x:str(obj(v).x,300)})).filter(v=>v.t),btns:list(x.btns,MAX.btns).map(v=>({t:str(obj(v).t,40),u:link(obj(v).u)})).filter(v=>v.t&&v.u),at:Number(x.at)||0}};
function clean(d){d=obj(d);const o={banner:null,news:[],projects:{},posts:{},over:{},cats:{}},b=obj(d.banner),t=str(b.text,160);
 for(const[id,x]of Object.entries(obj(d.posts)).slice(0,MAX.posts)){const p=cleanPost(x);if(ID.post.test(id)&&p.name)o.posts[id]=p}
 for(const[id,x]of Object.entries(obj(d.over)))if(ID.any.test(id)){const v=obj(x),p={...texts(v),hide:v.hide===true};for(const k in p)if(p[k]===''||p[k]===null||p[k]===false||(k==='plat'&&!p.plat.length))delete p[k];if(Object.keys(p).length)o.over[id]=p}
 for(const[id,x]of Object.entries(obj(d.cats)).slice(0,MAX.cats)){const v=obj(x),n=str(v.name,40),c=pat(v.color,ID.color),own=id.startsWith('k-');if(own?ID.cat.test(id)&&n&&c:ID.any.test(id))o.cats[id]={name:n,color:c,order:num(v.order),hide:v.hide===true}}
 if(t&&Object.hasOwn(KINDS,b.kind))o.banner={text:t,kind:b.kind,at:Number(b.at)||0,until:Number(b.until)||0,link:link(b.link)};
 for(const[id,n]of Object.entries(obj(d.news))){const x=obj(n),h=str(x.title,80),p=str(x.text,400);if(/^[a-z0-9]{6,20}$/.test(id)&&h&&p&&typeof x.date==='string'&&day(x.date))o.news.push({id,date:x.date,title:h,text:p,link:link(x.link),at:Number(x.at)||0})}
 o.news.sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.at-a.at);
 for(const[id,n]of Object.entries(obj(d.projects))){const x=obj(n),note=str(x.note,40),lock=x.lock===true;if(/^[a-z0-9-]{1,40}$/.test(id)&&(note||lock))o.projects[id]={note,lock}}
 return o}

/* ---------- Anzeige, ausschließlich über textContent und geprüfte Links ---------- */
const CSS=`#esb,.es-b{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 14px;box-sizing:border-box;padding:14px 10px 14px 18px;border-radius:20px;background:#17171d;color:#f5f5f7;font:500 16px/1.4 Mona,system-ui,sans-serif;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--k) 60%,#17171d)}
#esb{position:fixed;z-index:16;left:50%;top:66px;translate:-50% 0;width:min(720px,calc(100vw - 24px));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--k) 60%,#17171d),0 18px 60px #000}
.es-b{--k:#6fb4ff}.es-b[data-k=update]{--k:#3ddc62}.es-b[data-k=stoerung]{--k:#ffb340}
.es-b>b{display:inline-flex;align-items:center;gap:8px;color:var(--k);font-weight:700;font-size:15px}.es-b>b svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.es-b>p{margin:0;overflow-wrap:anywhere;color:inherit;font-size:16px}.es-b a{display:inline-block;padding:4px 0;color:#fff;font-weight:650;text-underline-offset:4px}
.es-b>button{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;color:#c9c9d2;cursor:pointer}.es-b>button:hover{background:#2b2b34;color:#fff}.es-b>button svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
html:has(#projekte:not([hidden])) #esb{top:118px}
@media(max-width:560px){#esb,.es-b{grid-template-columns:minmax(0,1fr) auto;padding:8px 8px 14px 16px;gap:0 8px}.es-b>b{min-height:44px}.es-b>p{grid-column:1/-1;grid-row:2;padding-right:8px}}
@media(prefers-reduced-motion:no-preference){#esb{animation:esb .4s cubic-bezier(.16,1,.3,1)}@keyframes esb{from{opacity:0;transform:translateY(-24px)}}}
.es-n{display:inline-flex;align-items:center;gap:8px;max-width:100%;box-sizing:border-box;padding:7px 14px;border-radius:14px;background:#17171d;color:#ffd08a;box-shadow:inset 0 0 0 1.5px #ffb340;font:650 15px/1.3 Mona,system-ui,sans-serif;overflow-wrap:anywhere}
.es-n::before{content:"";flex:none;width:8px;height:8px;border-radius:2px;background:#ffb340;rotate:45deg}.btns .es-n{align-self:center}.gr .es-n{display:flex;width:fit-content;margin-top:10px;font-size:14px}
[data-play].es-l{opacity:.45;cursor:not-allowed;filter:none;transform:none}
html.es-w #projekte,html.es-w footer{visibility:hidden}html.es-w main::before{content:"";position:fixed;left:50%;top:45svh;width:34px;height:34px;margin-left:-17px;border:3px solid #34343d;border-top-color:#fff;border-radius:50%;animation:esw .8s linear infinite}@keyframes esw{to{rotate:1turn}}
.es-p{--ci:#000;display:grid;grid-template-columns:minmax(0,1fr);gap:34px 64px;align-items:center;padding-block:clamp(40px,9vh,110px) 0}.es-p:has(.es-m){grid-template-columns:minmax(0,1fr) minmax(0,1.150fr)}.es-p h2,.ch h1.es-h{overflow-wrap:anywhere}.es-p .es-t>p:not(.kind){margin-top:18px;font-size:clamp(17px,1.500vw,20px);color:#d8d8e0;max-width:44ch}
.es-m{overflow:hidden;border-radius:28px;background:color-mix(in srgb,var(--c) 14%,#0e0e13);aspect-ratio:16/10}.es-m.on{aspect-ratio:auto;width:fit-content;max-width:100%;justify-self:center;background:none}.es-m img{display:block;max-width:100%;height:auto;max-height:78svh}.es-p .es-m{box-shadow:0 40px 140px -40px color-mix(in srgb,var(--c) 70%,transparent)}
.es-d{max-width:42em;margin-bottom:8vh}.es-d p{color:#d8d8e0;font-size:clamp(17px,1.500vw,20px);overflow-wrap:anywhere}.es-d p+p{margin-top:18px}.es-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;align-items:start}*+.es-g{margin-top:8vh}.es-g :only-child{grid-column:1/-1}
.es-o.pd .fs p,.es-o.pd h2,.es-o.pd h3,.inf dd,.gr b,.gr span{overflow-wrap:anywhere}.es-o.pd>.inf:first-child{margin-top:0}.gr .es-c{background:linear-gradient(140deg,color-mix(in srgb,var(--c) 62%,#08080c),color-mix(in srgb,var(--c) 16%,#08080c));font-size:clamp(54px,8vw,104px);font-weight:800;font-stretch:125%;line-height:1;color:#fff}
.es-k .ch{background:radial-gradient(90% 120% at 100% 100%,color-mix(in srgb,var(--c) 46%,transparent),transparent 70%)}html .ch h1.es-h.es-h{white-space:normal!important;font-size:min(clamp(44px,15vw,210px),(100vw - 2*var(--pad))/(var(--wl)*.78))!important}
html:has(.es-p:not([hidden])) #jmp{display:none}
.es-wl{position:absolute;inset:50% 24px auto;margin:0;text-align:center;font:600 18px/1.45 Mona,system-ui,sans-serif;color:#f5f5f7}
@media(max-width:820px){.es-p:has(.es-m){grid-template-columns:minmax(0,1fr)}.es-m{border-radius:22px}.es-g{grid-template-columns:minmax(0,1fr)}}`;
const ICON={info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>',update:'<path d="M12 19V5M6 11l6-6 6 6"/>',stoerung:'<path d="M12 4 2.800 20h18.400zM12 10v4.500M12 17.300v.1"/>'};
const svg=(box,inner)=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox',box);s.setAttribute('aria-hidden','true');s.innerHTML=inner;return s}; /* nur feste Zeichnungen */
const anchor=(href,text,title)=>el('a',{href,text,...(title?{'aria-label':text+': '+title}:{}),...(href[0]==='#'?{}:{target:'_blank',rel:'noopener noreferrer'})});
/* Auch für die Vorschau im Admin-Bereich */
function bannerNode(b,onClose){const x=onClose&&el('button',{type:'button','aria-label':T('Hinweis schließen')},svg('0 0 16 16','<path d="M3 3l10 10M13 3L3 13"/>'));if(x)x.onclick=onClose;
 const p=el('p',{},el('span',{'data-own':'',text:b.text}));if(b.link)p.append(' ',anchor(b.link,T('Mehr dazu')));
 return el('div',{cls:'es-b','data-k':b.kind},el('b',{},svg('0 0 24 24',ICON[b.kind]),T(KINDS[b.kind])),p,x||null)}
const SEEN='enzi-banner',root=document.documentElement;let data=clean(null),gone='',timer=0;
const seen=()=>{try{return localStorage.getItem(SEEN)||gone}catch{return gone}};
const live=b=>!!b&&(!b.until||b.until>Date.now());
function banner(){clearTimeout(timer);$('#esb')?.remove();const b=data.banner;if(!live(b)||seen()===String(b.at))return;
 const n=bannerNode(b,()=>{gone=String(b.at);try{localStorage.setItem(SEEN,gone)}catch{}banner()});n.id='esb';n.setAttribute('role','region');n.setAttribute('aria-label',T('Hinweis'));
 document.body.append(n);
 if(b.until)timer=setTimeout(banner,Math.min(b.until-Date.now()+50,6e8))}
function news(){$$('#news .es-i').forEach(e=>e.remove());const ol=$('#news ol');if(!ol)return;const lang=root.lang||'de';
 for(const n of data.news){const li=el('li',{cls:'es-i',style:'--k:#6fb4ff'},el('time',{datetime:n.date,text:day(n.date).toLocaleDateString(lang,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}),el('div',{},el('h3',{'data-own':'',text:n.title}),el('p',{'data-own':'',text:n.text})),n.link?anchor(n.link,T('Mehr dazu'),n.title):null);
  const next=[...ol.children].find(x=>!x.classList.contains('es-i')&&(x.querySelector('time')?.getAttribute('datetime')||'')<=n.date);ol.insertBefore(li,next||null)}}
/* Projekt zu einem Spielen-Knopf */
const pid=b=>b.closest('[data-p]')?.dataset.p||'';
const lockedKeys=()=>new Set($$('[data-p] [data-play]').filter(b=>data.projects[pid(b)]?.lock).map(b=>b.dataset.play));

/* ---------- Bilder: einzeln, erst wenn sie fast im Bild sind, und nur geprüfte data-URLs ---------- */
const PICMAX=260000,okPic=v=>typeof v==='string'&&v.length<=PICMAX&&/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:'',pics=new Map();
const media=id=>{let m=pics.get(id);if(!m){m=req('GET','enziMedia/'+id,{ms:30000}).then(okPic);pics.set(id,m);m.catch(()=>pics.delete(id))}return m};
const eye=new IntersectionObserver(l=>{for(const x of l)if(x.isIntersecting){eye.unobserve(x.target);x.target._go()}},{rootMargin:'500px 0px'});
const later=(box,id,alt,done)=>{box._go=()=>media(id).then(u=>{if(!u||!box.isConnected)return;const i=el('img',{alt});i.onload=()=>done(i);i.src=u}).catch(()=>{});eye.observe(box);return box};

/* ---------- Eigene Projekte und Kategorien, Änderungen an eingebauten ----------
   page.html gibt mit window.EnziPage seine Listen und den Router heraus. Eingebaute Abschnitte werden nur umgehängt
   und beschriftet, nie neu gebaut, damit ihre Animationen heil bleiben. Vor jedem Umbau geht alles auf den Anfang zurück. */
const PG=window.EnziPage;let B=null,shown=null,sig='';
const plain=s=>s.replace(/[\u00ad…]/g,'').trim(),by=(a,b)=>a.order-b.order||(a.id<b.id?-1:1),paras=t=>t.split(/\s*\n\s*/).filter(Boolean);
function base(){if(B||!PG)return B;const ov=$('#ovl').children,links=q=>[...document.querySelectorAll(q)];
 B={cats:PG.C.map(([id,name,color],i)=>({id,name,color,i,short:name.replace(' für Schedule I','').replace(' und Videos',''),box:document.getElementById(id),ov:ov[i],tab:$(`#tabs a[href="#${id}"]`),acc:$(`.acc a[href="#${id}"]`)})),pro:[]};
 for(const[cat,,,l]of PG.C)l.forEach(([id,name,sub],i)=>{const secs=links(`[data-p="${id}"]`),pd=secs.find(s=>s.matches('.pd')),h=secs[0].querySelector('h2'),same=h&&[name,T(name)].some(n=>plain(n)===plain(h.textContent)),up=h?.parentElement,I=PG.P[id].i,row=k=>I.findIndex(x=>x[0]===k),val=k=>I[row(k)]?.[1]||'',near=up?.querySelector(':scope>p:not(.kind)')||(up?.parentElement.matches('.top,.hd')?up.parentElement.querySelector(':scope>p'):null);
  B.pro.push({id,name,sub,cat,i,secs,pd,h:same?h:null,kind:secs[0].querySelector('.kind'),intro:near,row,rows:[...pd.querySelector('.inf').children],text:near?.textContent.trim()||'',plat:val('Plattform').split(/,\s*/).filter(Boolean),version:val('Version'),status:val('Stand'),
   play:secs.some(s=>s.querySelector('[data-play]')),tiles:links(`#projekte .gr a[href="#${id}"]`),mq:links('#mq span').filter(s=>name.endsWith(s.textContent)),color:PG.P[id].c})});return B}
/* Kategorien mit ihren Projekten, wie sie gerade gelten. all: auch Ausgeblendetes, list: was Besucher sehen */
function model(d=data){if(!base())return[];
 const cats=B.cats.map(c=>{const o=d.cats[c.id]||{};return{...c,name:o.name||c.name,short:o.name||c.short,mine:!!o.name,order:o.order??c.i*10,hide:!!o.hide}});
 for(const[id,c]of Object.entries(d.cats))if(ID.cat.test(id))cats.push({...c,id,short:c.name,mine:true,own:true,order:c.order??900});
 cats.sort(by);const has=id=>cats.some(c=>c.id===id);
 const pro=B.pro.map(b=>{const o=d.over[b.id]||{},moved=has(o.cat)&&o.cat!==b.cat;return{b,id:b.id,over:o,name:o.name||b.name,mine:!!o.name,sub:o.sub||b.sub,color:b.color,play:b.play,cat:moved?o.cat:b.cat,order:o.order??b.i*10+(moved?1000:0),hide:!!o.hide}});
 for(const[id,p]of Object.entries(d.posts))pro.push({...p,id,own:true,mine:true,play:!!p.web,cat:has(p.cat)?p.cat:cats[0].id,order:p.order??2000});
 for(const c of cats){c.all=pro.filter(p=>p.cat===c.id).sort(by);c.list=c.all.filter(p=>!p.hide);c.on=!c.hide&&c.list.length>0}return cats}

const kept=new Map(),hid=new Set();
/* Text austauschen und das Original merken. Die alten Textknoten bleiben erhalten, lang.js kennt sie wieder. */
const put=(e,t,mine=true)=>{if(!e)return;if(!kept.has(e))kept.set(e,{n:[...e.childNodes],l:e.getAttribute('aria-label'),h:e.getAttribute('href')});e.replaceChildren(t);mine?e.setAttribute('data-own',''):e.removeAttribute('data-own')};
const hide=e=>{if(e&&!e.hidden){e.hidden=true;hid.add(e)}};
const to=(a,href)=>{if(!kept.has(a))kept.set(a,{n:[...a.childNodes],l:a.getAttribute('aria-label'),h:a.getAttribute('href')});a.setAttribute('href',href)};
function undo(){for(const[e,o]of kept){e.replaceChildren(...o.n);e.removeAttribute('data-own');e.classList.remove('es-h');for(const[k,v]of[['aria-label',o.l],['href',o.h]])v==null?e.removeAttribute(k):e.setAttribute(k,v)}kept.clear();
 for(const e of hid)e.hidden=false;hid.clear();
 for(const p of B.pro){const box=B.cats.find(c=>c.id===p.cat).box;for(const s of p.secs)if(s.parentElement!==box)box.querySelector(':scope>.nx').before(s)}
 $$('.es-o').forEach(e=>e.remove())}
/* Zu dunkle Farben aufhellen, bis Schrift darin auf Schwarz lesbar ist */
const lit=c=>{let v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));const L=()=>v.map(x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);while(L()<.2)v=v.map(x=>Math.round(x+(255-x)*.12)+1).map(x=>Math.min(255,x));return'#'+v.map(x=>x.toString(16).padStart(2,'0')).join('')};
const own=(tag,text,p={})=>el(tag,{'data-own':'',text,...p});
function tile(p){const a=el('a',{href:'#'+p.id,cls:'es-o',style:'--c:'+lit(p.color)}),ph=own('div',[...p.name][0]?.toUpperCase()||'?',{cls:'ph es-c','aria-hidden':'true'});a.append(ph,own('b',p.name),own('span',p.sub));
 return p.img?later(a,p.img,'',i=>ph.replaceWith(i)):a}
const pic=(id,alt)=>{const b=el('div',{cls:'es-m'});return later(b,id,alt,i=>{b.replaceChildren(i);b.classList.add('on')})};
const facts=p=>[['Plattform',p.plat?.join(', ')],['Version',p.version],['Stand',p.status]].filter(x=>x[1]).map(([k,v])=>[k,el('div',{cls:'es-o'},el('dt',{text:k}),el('dd',{text:v,...(STATUS.includes(v)||v==='Browser'?{}:{'data-own':''})}))]);
const prose=l=>el('div',{cls:'es-d es-o'},...l.map(t=>own('p',t)));
const foot=(c,n)=>{const a=(h,s,x)=>el('a',{href:'#'+h},el('span',{text:s}),el('b',{text:x.short||x.name,...(x.mine?{'data-own':''}:{})}));return el('div',{cls:'pn'},a(c.id,'Zurück zu',c),n?a(n.id,'Nächstes Projekt',n):null)};
/* Eine Projektseite im Aufbau der eingebauten: erst groß, dann Einzelheiten */
function page(p,c,next){const k=lit(p.color),l=paras(p.text),lead=l[0]?.length<=220?l.shift():'',many=p.feats.length||p.pics.length;
 const has=p.btns.length||p.web,go=()=>{const b=el('button',{type:'button',cls:'btn','data-play':'web:'+p.id}),s=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href','#play');s.append(u);b.append(s,el('span',{text:'Jetzt spielen'}));return b};
 const acts=()=>has?el('div',{cls:'btns'},p.web?go():null,...p.btns.map((b,i)=>{const a=anchor(b.u,b.t);a.className='btn'+(i||p.web?' ghost':'');a.setAttribute('data-own','');return a})):null;
 return[el('section',{id:p.id,'data-p':p.id,cls:'wrap es-o es-p',style:'--c:'+k},el('div',{cls:'es-t',id:p.id+(many&&has?'-oben':'-laden')},p.sub?own('p',p.sub,{cls:'kind'}):null,own('h2',p.name),lead?own('p',lead):null,acts()),p.img?pic(p.img,p.name):null),
  el('section',{cls:'wrap pd es-o','data-p':p.id},l.length?prose(l):null,p.feats.length?el('div',{cls:'fs'},...p.feats.map(f=>el('div',{},own('h3',f.t),f.x?own('p',f.x):null))):null,
   p.pics.length?el('div',{cls:'es-g'},...p.pics.map((x,i)=>pic(x,'Bild '+(i+1)))):null,facts(p).length?el('dl',{cls:'inf'},...facts(p).map(x=>x[1])):null,
   many&&has?el('div',{cls:'dl',id:p.id+'-laden'},el('div',{},own('h2',p.name),acts())):null,foot(c,next))]}
/* Eingebautes Projekt: nur die überschriebenen Stellen */
function patch({b,over:o,name,sub}){
 for(const a of b.tiles){if(o.name)put(a.querySelector('b'),name);if(o.sub)put(a.querySelector(':scope>span'),sub)}
 if(o.name)b.mq.forEach(s=>put(s,name));
 if(o.name&&b.h)put(b.h,name);if(b.kind&&(b.h?o.sub:o.name||o.sub))put(b.kind,b.h?sub:name+(o.sub?': '+sub:''));
 if(o.text){const l=paras(o.text);if(b.intro)l[0].length<=220?put(b.intro,l.shift()):hide(b.intro);if(l.length)b.pd.prepend(prose(l))}
 const box=b.pd.querySelector('.inf');for(const[k,n]of facts(o).reverse()){const r=b.rows[b.row(k)];if(r){hide(r);r.after(n)}else k==='Plattform'?box.prepend(n):box.append(n)}}
const all=c=>el('a',{href:'#'+c.id,'aria-label':c.name+': alle ansehen',text:'Alle ansehen'});
function pages(d=data){if(!base())return;const s=JSON.stringify([d.posts,d.over,d.cats]);if(s===sig||(!sig&&s==='[{},{},{}]'))return;sig=s;undo();
 const cats=model(d),on=cats.filter(c=>c.on),tabs=$('#tabs'),ovl=$('#ovl'),acc=$('.acc');shown=new Set(['projekte']);
 for(const c of on){shown.add(c.id);
  if(c.own){const k=lit(c.color);c.tab=own('a',c.name,{href:'#'+c.id,cls:'es-o'});c.ov=el('section',{cls:'es-o',style:'--c:'+k},el('h2',{},own('span',c.name),all(c)),el('div',{cls:'gr'}));
   c.box=el('div',{id:c.id,cls:'cat es-o es-k',style:'--c:'+k,hidden:true},el('header',{cls:'ch wrap','data-l':''},own('h1',c.name,{cls:'es-h'})),el('section',{cls:'wrap cg','data-l':''},el('div',{cls:'gr'})),el('a',{cls:'nx wrap','data-l':'',href:'#projekte'},el('span'),el('b')));
   $('#projekte').append(c.box);PG.THM[c.id]=[k,'#000']}
  else if(c.mine){put(c.tab,c.name);put(c.acc?.querySelector('h3'),c.name);const h=c.ov.querySelector('h2');put(h,own('span',c.name),false);h.append(all(c));const t=c.box.querySelector('.ch h1');put(t,c.name);t.removeAttribute('aria-label');t.classList.add('es-h')}
  if(c.mine)c.box.querySelector('.ch h1').style.setProperty('--wl',Math.max(4,...c.name.split(/\s+/).map(w=>w.length)));
  tabs.append(c.tab);ovl.append(c.ov);if(c.acc)acc.append(c.acc);
  const g=[c.ov.querySelector('.gr'),c.box.querySelector('.gr')],end=c.box.querySelector(':scope>.nx');
  c.list.forEach((p,i)=>{shown.add(p.id);const next=c.list.length>1?c.list[(i+1)%c.list.length]:null;
   if(p.own){PG.P[p.id]={c:lit(p.color),f:[],i:[],ln:[]};g.forEach(x=>x.append(tile(p)));end.before(...page(p,c,next))}
   else{g.forEach((x,j)=>x.append(p.b.tiles[j]));for(const s of p.b.secs)if(s.parentElement!==c.box)end.before(s);patch(p);
    const pn=p.b.pd.querySelector('.pn');hide(pn);pn.after(foot(c,next));pn.nextSibling.classList.add('es-o')}})}
 on.forEach((c,i)=>{const a=c.box.querySelector(':scope>.nx'),n=on[i+1];to(a,'#'+(n?n.id:'projekte'));const[x,y]=a.children;put(x,n?'Weiter mit':'Zurück zur',false);put(y,n?n.short:'Übersicht',!!n?.mine)});
 for(const c of cats)if(!c.on&&!c.own){hide(c.tab);hide(c.ov);hide(c.acc)}
 for(const c of cats)for(const p of c.all)if(p.b&&!shown.has(p.id)){p.b.tiles.forEach(hide);p.b.mq.forEach(hide)}
 PG.C.splice(0,PG.C.length,...on.map(c=>[c.id,c.name,c.color,c.list.map(p=>[p.id,p.name])]))}
/* Gibt es die Adresse nicht (mehr), geht es auf die Übersicht statt ins Leere */
const hash=()=>location.hash.slice(1);
const gone404=id=>{const e=id&&document.getElementById(id);if(!e)return/^[pk]-/.test(id);const c=e.closest('.cat');return!!shown&&!!c&&!shown.has(e.closest('[data-p]')?.dataset.p||c.id)};
/* ---------- Hochgeladene Spiele: #kurzname startet sofort, gespielt wird im abgeschotteten Rahmen ---------- */
const alias=id=>id&&!document.getElementById(id)?Object.keys(data.posts).find(k=>data.posts[k].web?.s===id)||'':'',unknown=id=>ID.any.test(id)&&id!=='modl'&&!document.getElementById(id);
const WEBMAX=3500000,webs=new Map(),okWeb=v=>typeof v==='string'&&v.length<=WEBMAX&&/^H4sI[A-Za-z0-9+/]+={0,2}$/.test(v)?v:'';
const unzip=b64=>new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
/* Einmal geladen bleibt ein Spiel im Zwischenspeicher, eine neue Fassung hat immer eine neue Kennung */
async function game(id){if(webs.has(id))return webs.get(id);const key='/enzi-web/'+id;let c=null,v='';try{c=await caches.open('enzi-web');v=await(await c.match(key))?.text()||''}catch{}
 if(!okWeb(v)){v=okWeb(await req('GET','enziWeb/'+id,{ms:90000}));if(!v)throw err('server');try{const live=Object.values(data.posts).map(p=>'/enzi-web/'+p.web?.id);for(const q of await c.keys())if(!live.includes(new URL(q.url).pathname))await c.delete(q);await c.put(key,new Response(v))}catch{}}
 return unzip(v)}
const wkey=id=>'enzi-web-'+id;
/* Der Rahmen hat keinen eigenen Speicher. Dieser Ersatz für localStorage reicht Änderungen an die Seite weiter, die sie je Spiel ablegt. */
const shim=(d,key)=>'<script>(()=>{const mk=(d,save)=>{const m=new Map(Object.entries(d));let q=0;const ch=()=>{if(save&&!q){q=1;queueMicrotask(()=>{q=0;parent.postMessage({enziWeb:"'+key+'",d:Object.fromEntries(m)},"*")})}};const a={getItem:k=>m.has(k=String(k))?m.get(k):null,setItem(k,v){m.set(String(k),String(v));ch()},removeItem(k){if(m.delete(String(k)))ch()},clear(){m.clear();ch()},key:i=>[...m.keys()][i]??null,get length(){return m.size}};return new Proxy(a,{get:(t,k)=>k in t?t[k]:m.has(k)?m.get(k):undefined,set(t,k,v){t.setItem(k,v);return true},deleteProperty(t,k){t.removeItem(k);return true},has:(t,k)=>k in t||m.has(k),ownKeys:()=>[...m.keys()],getOwnPropertyDescriptor:(t,k)=>m.has(k)?{value:m.get(k),writable:true,enumerable:true,configurable:true}:undefined})};for(const[n,v]of[["localStorage",mk('+JSON.stringify(d).replace(/</g,'\\u003c')+',1)],["sessionStorage",mk({})]])Object.defineProperty(window,n,{value:v,configurable:true});addEventListener("message",e=>{if(e.source!==parent||!e.data||e.data.enziBye!==1)return;e.stopImmediatePropagation();for(const n of["beforeunload","pagehide"])dispatchEvent(new Event(n))});try{let c="";Object.defineProperty(document,"cookie",{get:()=>c,set(){},configurable:true})}catch{}})()<\/script>';
/* Schlüssel je Start statt Vergleich mit dem Rahmen: So zählt auch noch, was ein Spiel beim Schließen speichert */
const keys=new Map();
function wrap(h,id){let d={};const key=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('');keys.set(key,id);try{d=obj(JSON.parse(localStorage.getItem(wkey(id))))}catch{}const s=shim(d,key),m=/<head(\s[^>]*)?>/i.exec(h)||/<html(\s[^>]*)?>/i.exec(h)||/<!doctype[^>]*>/i.exec(h),i=m?m.index+m[0].length:0;return(m?'':'<!doctype html>')+h.slice(0,i)+s+h.slice(i)}
let now=null,nth=0,playing='';
addEventListener('message',e=>{const id=typeof e.data?.enziWeb==='string'&&keys.get(e.data.enziWeb);if(!id)return;try{const s=JSON.stringify(obj(e.data.d));if(s.length<2e6)localStorage.setItem(wkey(id),s)}catch{}});
async function start(id,e,p=(now||data).posts[id]){if(!p?.web||!PG?.web||data.projects[id]?.lock)return;const g=PG.web(p.name,e);if(!g)return;const f=g.frame;const dlg=f.closest('dialog'),m=el('p',{cls:'es-wl',role:'status',text:T('Spiel wird geladen')});dlg.append(m);
 const C=window.EnziCloud,k='web-'+id,n=++nth,real=C&&p===data.posts[id];let on=0;
 dlg.addEventListener('close',()=>{m.remove();/* page.html sagt dem Spiel Bescheid (enziBye) und lässt ihm 200 ms, damit es noch speichern kann */if(on)setTimeout(()=>{if(n===nth||playing!==k)C.after(k)?.catch?.(()=>{})},350);if(hash()===p.web.s)try{history.replaceState(history.state,'','#'+id)}catch{}},{once:true});
 try{const w=await game(p.web.id);if(!g.on())return;if(real){on=1;playing=k;await C.before(k).catch(()=>{});if(!g.on())return}const h=wrap(w,id);f.addEventListener('load',()=>{m.remove();f.focus()},{once:true});f.srcdoc=h}catch{m.textContent=T('Das Spiel lässt sich gerade nicht laden. Prüf dein Internet und versuch es noch einmal.')}}
const over=()=>{try{history.replaceState(history.state,'','#projekte')}catch{}PG.show('projekte')};
function route(d){const w=root.classList.contains('es-w'),old=sig;try{pages(d)}finally{root.classList.remove('es-w');if(PG){const a=alias(hash()),id=a||hash(),y=scrollY;if(gone404(id))over();else if(w){PG.show(id);if(a)start(a)}else if(old!==sig&&!$('#projekte').hidden){PG.show(id);scrollTo({top:y,behavior:'instant'})}}}}
addEventListener('hashchange',e=>{root.classList.remove('es-w');const a=PG&&alias(hash());if(a){e.stopImmediatePropagation();const d=$('#pl');if(d.open){d.addEventListener('close',()=>{PG.show(a);start(a)},{once:true});d.close()}else{PG.show(a);start(a)}return}if(PG&&gone404(hash())){e.stopImmediatePropagation();over()}},true);
addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a||!PG||e.ctrlKey||e.metaKey||a.closest('dialog.ad-d')||!gone404(a.hash.slice(1)))return;e.preventDefault();e.stopImmediatePropagation();PG.show('projekte');location.hash='projekte'},true);

function projects(){$$('.es-n').forEach(e=>e.remove());$$('.es-l').forEach(b=>{b.classList.remove('es-l');b.disabled=false});const pill=t=>el('em',{cls:'es-n','data-own':'',text:t}),L=lockedKeys();
 for(const b of $$('[data-play]'))if(L.has(b.dataset.play)){b.classList.add('es-l');b.disabled=true}
 for(const[id,p]of Object.entries(data.projects)){const t=p.note||T('Gerade nicht spielbar');
  for(const a of $$('#projekte .gr a'))if(a.getAttribute('href')==='#'+id)a.append(pill(t));
  const bs=$$('[data-p] [data-play]').filter(b=>pid(b)===id);
  if(bs.length)for(const b of bs)b.after(pill(t));else document.getElementById(id+'-laden')?.querySelector('h2')?.after(pill(t))}}
/* Vor dem Klick-Empfänger der Seite: ein gesperrtes Spiel startet auch dann nicht, wenn der Knopf neu gezeichnet wurde */
addEventListener('click',e=>{const b=e.target.closest?.('[data-play]');if(b&&lockedKeys().has(b.dataset.play)){e.preventDefault();e.stopImmediatePropagation();projects()}},true);
const render=()=>{for(const f of[banner,news,projects])try{f()}catch{}};
/* Vorschau im Admin-Bereich: Daten zeigen, ohne sie zu übernehmen. Ohne Angabe wieder der echte Stand. */
const view=d=>{now=d||null;route(d);try{projects()}catch{}};
const apply=d=>{data=clean(d);window.EnziCloud?.web?.(Object.entries(data.posts).filter(([,p])=>p.web).map(([id,p])=>({id,name:p.name,key:wkey(id)})));try{route()}catch{}render();return data};

/* ---------- Admin-Rolle ---------- */
let me='',run=0,isAdmin=false,code;
const loadAdmin=()=>code||=new Promise((ok,no)=>{const v=VER&&'?v='+VER;document.head.append(el('link',{rel:'stylesheet',href:BASE+'admin.css'+v}));
 const s=el('script',{src:BASE+'admin.js'+v});s.onload=()=>ok();s.onerror=()=>{code=null;s.remove();no(err('offline'))};document.head.append(s)});
async function role(force){const u=window.EnziCloud?.user?.()||null,id=u?.uid||'';if(id===me&&!force)return;
 const n=++run;if(id!==me||!id){isAdmin=false;window.EnziAdmin?.stop()}me=id;if(!id)return;
 let yes;try{yes=await req('GET','enziAdmins/'+encodeURIComponent(id),{uid:id})===true}catch(e){if(e.code!=='denied')return void(n===run&&!isAdmin&&(me=''));yes=false}
 if(n!==run)return;if(!yes){isAdmin=false;window.EnziAdmin?.stop();return}
 try{await loadAdmin()}catch{if(n===run)me='';return}
 if(n===run){isAdmin=true;window.EnziAdmin.start(id)}}

window.EnziSite={refresh:render,apply,clean,link,day,live,bannerNode,el,svg,req,T,KINDS,cleanPost,model,view,tile,media,pics,okPic,anchor,start,webs,okWeb,WEBMAX,unzip,BASE,ID,MAX,STATUS,PICMAX,hash,show:id=>PG?.show(id),recheck:()=>role(true),
 get data(){return data}};
function init(){const st=el('style',{text:CSS});document.head.append(st);
 try{base()}catch{B=null}
 /* Direkt auf ein eigenes Projekt gekommen: Das gibt es erst mit den Daten, bis dahin nur ein Ladezeichen */
 if(PG&&(gone404(hash())||unknown(hash()))){PG.show('projekte');root.classList.add('es-w')}
 req('GET','enziSite',{ms:4000}).then(apply,()=>{try{route()}catch{}});
 window.EnziCloud?.on?.(()=>role());role();addEventListener('online',()=>role());addEventListener('enzi-lang',render)}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();
