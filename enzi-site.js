/* eNZi: Hinweise des Betreibers (Banner, Neuigkeiten, Projekt-Status) für alle Besucher.
   Genau ein GET von enziSite pro Besuch. Geht er schief, bleibt die Seite, wie sie ist.
   Angemeldete Konten: ein kleiner GET auf enziAdmins/<uid>; nur bei true wird admin.js geladen.
   Die Rechte selbst liegen allein in den Datenbank-Regeln, nicht hier. */
(()=>{'use strict';
const CF=window.ENZI_FIREBASE||{},DB=String(CF.databaseURL||'').trim().replace(/\/+$/,'');
if(!DB||!CF.apiKey||window.ENZI_EMBED)return;
const BASE=(()=>{try{return new URL('.',document.currentScript.src).href}catch{return''}})();
const VER='7de1f7f1'; /* setzt build_public.py, gegen alte Zwischenspeicher */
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
function clean(d){d=obj(d);const o={banner:null,news:[],projects:{}},b=obj(d.banner),t=str(b.text,160);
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
[data-play].es-l{opacity:.45;cursor:not-allowed;filter:none;transform:none}`;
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
function projects(){$$('.es-n').forEach(e=>e.remove());$$('.es-l').forEach(b=>{b.classList.remove('es-l');b.disabled=false});const pill=t=>el('em',{cls:'es-n','data-own':'',text:t}),L=lockedKeys();
 for(const b of $$('[data-play]'))if(L.has(b.dataset.play)){b.classList.add('es-l');b.disabled=true}
 for(const[id,p]of Object.entries(data.projects)){const t=p.note||T('Gerade nicht spielbar');
  for(const a of $$('.gr a'))if(a.getAttribute('href')==='#'+id)a.append(pill(t));
  const bs=$$('[data-p] [data-play]').filter(b=>pid(b)===id);
  if(bs.length)for(const b of bs)b.after(pill(t));else document.getElementById(id+'-laden')?.querySelector('h2')?.after(pill(t))}}
/* Vor dem Klick-Empfänger der Seite: ein gesperrtes Spiel startet auch dann nicht, wenn der Knopf neu gezeichnet wurde */
addEventListener('click',e=>{const b=e.target.closest?.('[data-play]');if(b&&lockedKeys().has(b.dataset.play)){e.preventDefault();e.stopImmediatePropagation();projects()}},true);
const render=()=>{for(const f of[banner,news,projects])try{f()}catch{}};
const apply=d=>{data=clean(d);render();return data};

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

window.EnziSite={refresh:render,apply,clean,link,day,live,bannerNode,el,svg,req,T,KINDS,recheck:()=>role(true),
 get data(){return data}};
function init(){const st=el('style',{text:CSS});document.head.append(st);
 req('GET','enziSite',{ms:4000}).then(apply,()=>{});
 window.EnziCloud?.on?.(()=>role());role();addEventListener('online',()=>role());addEventListener('enzi-lang',render)}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();
