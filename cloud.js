/* eNZi Konto + Cloud-Spielstände. Firebase nur per REST, kein SDK. */
(()=>{'use strict';
const noop=()=>Promise.resolve(),API=window.EnziCloud={ready:false,before:noop,after:noop,web(){}};
/* Eingebettet (ENZI_EMBED, z.B. Cave Builder): nur das Konto. Spielstände gleicht allein die Webseite ab. */
const EMB=!!window.ENZI_EMBED,BASE=(()=>{try{return new URL('.',document.currentScript.src).href}catch{return''}})();
const CF=window.ENZI_FIREBASE||{},KEY=String(CF.apiKey||'').trim(),DB=String(CF.databaseURL||'').trim().replace(/\/+$/,'');
if(!KEY||!DB)return;
const AUTH=String(CF.authBase||'https://identitytoolkit.googleapis.com').replace(/\/+$/,''),TOK=String(CF.tokenBase||'https://securetoken.googleapis.com').replace(/\/+$/,'');

/* main = Schlüssel mit echtem Fortschritt. Fehlen sie alle, gilt das Gerät als leer (z.B. nur Spracheinstellung). */
const GAMES={
 'steelbuster':{n:'Steelbuster',k:['steelbuster1'],i:v=>{const s=JSON.parse(v.steelbuster1);return 'Rekord '+num(s.best)+', Schrott '+num(s.scrap)}},
 'nz-store':{n:'Build a NZ Store',k:['bobrek-save-1','bobrek-save-1o','nz-slots'],main:['bobrek-save-1','nz-slots'],i:v=>{const s=JSON.parse(v['bobrek-save-1']);return 'Tag '+num(s.day)+', '+num(s.money)+' zł'}},
 'neon-dodge':{n:'Neon Dodge',k:['nd_best'],i:v=>'Rekord '+num(v.nd_best)},
 'dishbob':{n:'DishBob',k:['dishbob1'],i:v=>'Sterne '+num((JSON.parse(v.dishbob1).stars||[]).reduce((a,b)=>a+(b|0),0))},
 'building-builder':{n:'Building Builder',k:['bb-world'],i:v=>num(JSON.parse(v['bb-world']).length)+' Teile'}};
/* Hochgeladene Spiele aus dem Admin-Bereich: je Spiel ein Schlüssel, in dem der ganze Speicher des Spiels liegt */
const webs=l=>{for(const g in GAMES)if(g.startsWith('web-')&&!l.some(x=>'web-'+x.id===g)&&cur?.game!==g)delete GAMES[g];for(const x of l)GAMES['web-'+x.id]={n:x.name,k:[x.key],i:()=>''}};
const MAX=1500000,LIMIT=2400,TICK=CF.tick||20000,A_KEY='enzi-auth',S_KEY='enzi-sync';
const num=x=>Math.round(Number(x)||0).toLocaleString('de-DE');
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const err=(code,msg)=>Object.assign(new Error(msg||code),{code});

/* ---------- Gerätespeicher ---------- */
const mem={};
const get=k=>{try{return localStorage.getItem(k)}catch{return mem[k]??null}};
const set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch{if(k===A_KEY||k===S_KEY)mem[k]=v;return false}};
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return s.length.toString(36)+'-'+(b>>>0).toString(36)+(a>>>0).toString(36)};
const pack=(g,read)=>{const v={};for(const k of GAMES[g].k){const x=read(k);if(typeof x==='string')v[k]=x}
 const d=JSON.stringify(v);return{v,d,h:hash(d),empty:!(GAMES[g].main||GAMES[g].k).some(k=>k in v)}};
const local=g=>pack(g,get);
const remote=(g,d)=>{const o=parse(d);return o&&typeof o==='object'?pack(g,k=>Object.hasOwn(o,k)?o[k]:null):null};
const info=(g,p)=>{try{return GAMES[g].i(p.v)}catch{return ''}};
/* u: Abgleich je Konto und Spiel, own: wem der Stand auf dem Gerät gehört, lt: letzte Änderung, p: Uploads ohne Antwort */
const meta=()=>{const m=parse(get(S_KEY))||{};for(const k of['u','own','lt','p'])if(!m[k]||typeof m[k]!=='object')m[k]={};return m};
const edit=f=>{const m=meta();f(m);set(S_KEY,JSON.stringify(m))};
const synced=(g,s,r,h,t,e)=>edit(m=>{(m.u[s.uid]||={})[g]={r,h,t,e:e||null};m.own[g]=s.uid;delete m.p[s.uid+'/'+g]});
const touch=(g,now)=>{const h=local(g).h,o=meta().lt[g];if(!o||o.h!==h)edit(m=>m.lt[g]={h,t:now||o?Date.now():0})};
/* Ersetzt den Stand auf dem Gerät. Vorher Sicherung, bei vollem Speicher bleibt alles wie es war. */
const replace=(g,next)=>{const old=local(g);
 if(Object.keys(old.v).length&&!set('enzi-backup-'+g,JSON.stringify({t:Date.now(),uid:meta().own[g]||null,d:old.d})))throw err('full');
 const write=v=>GAMES[g].k.every(k=>set(k,v[k]??null));
 if(!write(next)){write({});write(old.v);throw err('full')}
 edit(m=>m.lt[g]={h:local(g).h,t:Date.now()})};

/* ---------- Netz ---------- */
async function http(url,o={},ms=20000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
 try{const r=await fetch(url,{cache:'no-store',credentials:'omit',...o,signal:c.signal});
  if(o.quiet&&r.ok){r.body?.cancel().catch(()=>{});return{r,b:null}}
  return{r,b:parse(await r.text())}}catch{throw err('offline')}finally{clearTimeout(t)}}
const TXT={
 popup:'Dein Browser hat das Anmeldefenster blockiert. Erlaube Pop-ups für diese Seite und tippe noch einmal.',other:'Zu dieser E-Mail gibt es schon ein Konto. Melde dich so an wie beim ersten Mal.',nosoc:'Diese Anmeldung ist gerade nicht aktiviert.',wrong:'Das ist ein anderes Konto. Nimm das, mit dem du hier angemeldet bist.',
 login:'E-Mail oder Passwort stimmt nicht.',exists:'Für diese E-Mail gibt es schon ein Konto. Melde dich an oder setz dein Passwort zurück.',
 many:'Zu viele Versuche. Warte ein paar Minuten und probier es dann noch einmal.',offline:'Keine Verbindung. Prüf dein Internet und versuch es noch einmal.',
 disabled:'Die Anmeldung ist auf dieser Seite gerade nicht aktiviert.',weak:'Das Passwort braucht mindestens 6 Zeichen.',mail:'Diese E-Mail-Adresse sieht nicht richtig aus.',
 blocked:'Dieses Konto wurde gesperrt.',expired:'Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.',server:'Der Server antwortet gerade nicht richtig. Versuch es gleich noch einmal.',
 denied:'Die Cloud hat den Zugriff abgelehnt.',big:'Zu groß für die Cloud (höchstens 1,5 MB)',full:'Der Speicher auf diesem Gerät ist voll.'};
const say=e=>TXT[e?.code]||TXT.server;
const fail=(r,b)=>{const m=String(b?.error?.message||b?.error||'');const is=(...a)=>a.some(x=>m.startsWith(x));
 if(is('INVALID_LOGIN','INVALID_PASSWORD','EMAIL_NOT_FOUND','MISSING_PASSWORD'))return err('login',m);if(is('EMAIL_EXISTS'))return err('exists',m);
 if(is('TOO_MANY','RESET_PASSWORD_EXCEED','QUOTA_EXCEEDED')||r.status===429)return err('many',m);if(is('WEAK_PASSWORD','PASSWORD_DOES_NOT'))return err('weak',m);if(is('INVALID_EMAIL','MISSING_EMAIL'))return err('mail',m);
 if(is('USER_DISABLED'))return err('blocked',m);if(is('TOKEN_EXPIRED','USER_NOT_FOUND','INVALID_REFRESH','INVALID_ID_TOKEN','CREDENTIAL_TOO_OLD','INVALID_GRANT'))return err('expired',m);
 if(is('OPERATION_NOT','PASSWORD_LOGIN_DISABLED','CONFIGURATION_NOT','ADMIN_ONLY','API key','API_KEY')||r.status===403)return err('disabled',m);return err('server',m)};
async function auth(op,body,headers){const{r,b}=await http(AUTH+'/v1/accounts:'+op+'?key='+encodeURIComponent(KEY),{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 if(!r.ok||!b)throw fail(r,b);return b}

/* ---------- Sitzung: dauerhaft nur Refresh-Token, uid, Name, E-Mail ---------- */
const loadS=()=>{const s=parse(get(A_KEY));return s&&s.uid&&s.rt?{rt:s.rt,uid:s.uid,name:s.name||'',email:s.email||'',via:s.via||''}:null};
let S=loadS(),notice='',hush=false,told;
/* Schnittstelle nach außen: nie mit Refresh-Token. on() meldet An-, Abmelden, Kontowechsel und neuen Namen, auch aus anderen Fenstern. */
const subs=new Set(),who=()=>S&&!hush?{uid:S.uid,name:S.name,email:S.email,via:S.via||'password'}:null;
const tell=()=>{const u=who(),k=u?u.uid+'\n'+u.name+'\n'+u.email:'';if(k===told)return;told=k;for(const f of[...subs])setTimeout(()=>{try{f(who())}catch{}})};
const keepS=()=>set(A_KEY,S&&JSON.stringify({rt:S.rt,uid:S.uid,name:S.name,email:S.email,via:S.via||undefined}));
const alive=s=>{if(!S||S.uid!==s.uid)throw err('gone')};
const open=(b,name,via)=>{S={via:via||'',uid:b.localId,rt:b.refreshToken,name:name||b.displayName||'',email:b.email||'',id:b.idToken,exp:Date.now()+(+b.expiresIn||3600)*1000};notice='';keepS();button();return S};
const drop=msg=>{S=null;notice=msg||'';set(A_KEY,null);button()};
function token(s,force){if(!force&&s.id&&s.exp-60000>Date.now())return Promise.resolve(s.id);
 return s.ref||=(async()=>{const{r,b}=await http(TOK+'/v1/token?key='+encodeURIComponent(KEY),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:s.rt}).toString()});
  if(!r.ok||!b){const e=fail(r,b);if((e.code==='expired'||e.code==='blocked')&&S===s)drop(say(e));throw e}
  s.id=b.id_token;s.exp=Date.now()+(+b.expires_in||3600)*1000;if(b.refresh_token&&b.refresh_token!==s.rt){s.rt=b.refresh_token;if(S===s)keepS()}return s.id})().finally(()=>s.ref=null)}
async function db(s,method,path,o={}){for(let n=0;;n++){const id=await token(s,n>0);
 const{r,b}=await http(DB+'/'+path.split('/').map(encodeURIComponent).join('/')+'.json?auth='+encodeURIComponent(id),{method,headers:o.headers||{},body:o.body,quiet:o.quiet,keepalive:!!o.keep});
 if(r.ok)return{b,e:r.headers.get('ETag')};
 if(r.status===412)throw err('stale');
 if(r.status===401||r.status===403){if(n<1&&!/permission/i.test(b?.error||''))continue;throw err('denied')}
 throw err('server')}}

/* ---------- Abgleich ---------- */
let cur=null,chain=Promise.resolve(),asking=0;
const issues={};
const lock=f=>{const p=chain.then(f);chain=p.catch(()=>{});return p};
const running=g=>!!cur&&cur.game===g&&cur.started;
const PATH=(s,g)=>'enziSaves/'+s.uid+'/'+g;
async function push(g,s,L,base,etag,keep){
 const t=Date.now(),body=JSON.stringify({d:L.d,t,r:base+1}),size=new Blob([L.d]).size;if(size>MAX)throw err('big');
 alive(s);edit(m=>{const k=s.uid+'/'+g,p=m.p[k]||[];if(!p.includes(L.h))m.p[k]=[...p,L.h].slice(-6)});
 const headers={'Content-Type':'application/json','X-Firebase-ETag':'true'};if(etag)headers['if-match']=etag;
 let x;try{x=await db(s,'PUT',PATH(s,g),{body,headers,quiet:true,keep:keep&&new Blob([body]).size<60000})}
 catch(e){if(e.code==='denied'){const{b}=await db(s,'GET',PATH(s,g)+'/r');if((b||0)!==base)throw err('stale')}throw e}
 alive(s);synced(g,s,base+1,L.h,t,x.e);return'ok'}
async function step(g,s,o){
 const L=local(g),M=meta(),m=M.u[s.uid]?.[g],own=M.own[g],mine=!!m&&own===s.uid;
 if(mine&&!o.full){
  if(L.h!==m.h&&!L.empty&&m.e)return push(g,s,L,m.r,m.e,o.keep);
  const{b}=await db(s,'GET',PATH(s,g)+'/r');
  if((b||0)===m.r){if(L.h===m.h)return'ok';if(!L.empty)return push(g,s,L,m.r,m.e,o.keep)}}
 const{b:c,e}=await db(s,'GET',PATH(s,g),{headers:{'X-Firebase-ETag':'true'}});alive(s);
 const same=()=>{if(local(g).h!==L.h)throw err('stale')};
 const C=c&&typeof c.d==='string'?remote(g,c.d):null,rev=+c?.r||0;same();
 const take=()=>{if(running(g))return'hold';same();alive(s);replace(g,C?C.v:{});synced(g,s,rev,local(g).h,+c?.t||0,e);return'ok'};
 const choose=async kind=>{if(running(g)||!o.ask)return'hold';
  const a=await askUser(kind,g,L,meta().lt[g]?.t,C,c?.t);alive(s);
  if(a==='local')return push(g,s,local(g),rev,e);if(a==='cloud'||a==='fresh')return take();return'later'};
 if(!C){
  if(L.empty){synced(g,s,rev,L.h,0,e);return'ok'}
  return own&&own!==s.uid?choose('foreign'):push(g,s,L,rev,e,o.keep)}
 if(C.h===L.h){synced(g,s,rev,L.h,+c.t||0,e);return'ok'}
 if(L.empty)return take();
 if((!own||own===s.uid)&&M.p[s.uid+'/'+g]?.includes(C.h))return push(g,s,L,rev,e,o.keep);
 if(mine){if(L.h===m.h)return take();if(rev===m.r)return push(g,s,L,rev,e,o.keep);return choose('both')}
 /* Rückkehr zum eigenen Konto: der fremde Stand liegt vollständig in dessen Cloud, also ohne Verlust wechseln */
 if(m&&own&&M.u[own]?.[g]?.h===L.h)return take();
 return choose('both')}
async function sync(g,s,o={}){for(let i=0;i<5;i++)try{alive(s);const r=await step(g,s,o);issues[g]=r==='ok'?'':'choose';return r}
 catch(e){if(e.code!=='stale'){if(e.code!=='gone')issues[g]=e.code;throw e}o.full=true}
 issues[g]='server';throw err('server')}

/* ---------- Statusanzeige im Spiel ---------- */
const ST={load:'Spielstand wird geladen',ok:'In der Cloud gespeichert',save:'Wird gespeichert',offline:'Offline, wird später gespeichert',hold:'Zwei Stände, Auswahl beim Schließen',later:'Wird nicht in der Cloud gespeichert',
 big:'Spielstand zu groß für die Cloud',expired:'Nicht gespeichert, bitte neu anmelden',blocked:'Nicht gespeichert, Konto gesperrt',denied:'Speichern in der Cloud nicht möglich',full:'Speicher auf dem Gerät ist voll',server:'Cloud-Fehler, wird später gespeichert'};
function status(k){let e=$('cst');if(!e){const h=document.querySelector('#pl header');if(!h)return;e=document.createElement('span');e.id='cst';const x=h.querySelector('button');x?h.insertBefore(e,x):h.append(e)}
 if(!e.dataset.r){e.dataset.r=1;e.setAttribute('role','status')}
 e.hidden=!k;if(!k)return;const s=k==='ok'?'ok':k==='load'||k==='save'?'busy':'warn';if(e.dataset.s!==s)e.dataset.s=s;const t=ST[k]||ST.server;if(e.textContent!==t)e.textContent=t}
const settle=(c,k)=>{if(cur!==c)return;c.state=k;status(k)};
/* Spielt ein Konto auf einem Stand weiter, der (noch) nicht seiner ist, darf ihn danach niemand still übernehmen. */
const claim=c=>{if(!S||c.state==='ok')return;const o=meta().own[c.game];if(o===S.uid||local(c.game).h===c.h0)return;edit(m=>m.own[c.game]=o?'?':S.uid)};
function play(c,keep){if(cur!==c||!c.started||!S||c.busy)return;touch(c.game,1);claim(c);
 if(c.state==='hold'||c.state==='later')return;const L=local(c.game);if(c.state==='ok'&&meta().u[S.uid]?.[c.game]?.h===L.h)return;
 const s=S;if(c.state==='ok')status('save');c.busy=true;lock(()=>sync(c.game,s,{keep})).then(r=>settle(c,r),e=>settle(c,e.code==='gone'?'expired':e.code)).finally(()=>c.busy=false)}
async function before(g){
 if(!GAMES[g])return;if(cur)clearInterval(cur.timer);const c=cur={game:g,started:false,state:'load'};touch(g);
 const s=S;if(!s){status('')}else{status('load');
  let done=false;const job=lock(()=>sync(g,s,{ask:true})).then(r=>settle(c,r),e=>settle(c,e.code==='gone'?'expired':e.code)).finally(()=>done=true);
  let left=LIMIT,last=performance.now();while(!done&&left>0){await Promise.race([job,wait(40)]);const n=performance.now();if(asking)left=LIMIT;else left-=n-last;last=n}
  if(!done){c.state='offline';status('offline')}}
 c.h0=local(g).h;c.started=true;c.timer=setInterval(()=>play(c),TICK)}
async function after(g){
 if(!GAMES[g])return;const c=cur&&cur.game===g?cur:null;if(c){clearInterval(c.timer);c.started=false;cur=null}
 /* Manche Spiele speichern erst beim Entladen: warten, bis der iframe wirklich leer ist */
 for(let i=0;i<30;i++){let u;try{const w=$('plf')?.contentWindow;u=!w||w.location.href==='about:blank'}catch{u=true}if(u)break;await wait(40)}
 touch(g,1);if(!S)return;if(c)claim(c);
 const s=S;try{await lock(()=>sync(g,s,{ask:c?.state!=='later'}))}catch{}}
/* Seite wird verlassen: letzter Versuch ohne Warten. Klappt er nicht, holt der nächste Besuch es nach. */
let leaving=false;
function flush(){const c=cur;if(!c||!c.started||!S||c.state==='hold'||c.state==='later')return;const s=S,g=c.game,L=local(g),M=meta(),m=M.u[s.uid]?.[g];touch(g,1);claim(c);
 if(!m||M.own[g]!==s.uid||L.empty||L.h===m.h||M.p[s.uid+'/'+g]?.includes(L.h)||!s.id||s.exp<Date.now())return;push(g,s,L,m.r,m.e,true).catch(()=>{})}
/* Liegengebliebenes nachreichen (nur eigene, geänderte Stände, ohne Rückfrage) */
function catchUp(){const s=S;if(!s)return;const M=meta();for(const g in GAMES){const m=M.u[s.uid]?.[g];if(m&&M.own[g]===s.uid&&local(g).h!==m.h&&!running(g))lock(()=>running(g)||sync(g,s)).catch(()=>{})}
 if(s.np||!s.name)naming(s).catch(()=>{})}
async function naming(s,first){if(first){const{b}=await db(s,'GET','enziUsers/'+s.uid+'/name');if(typeof b==='string'){if(S===s){s.name=b;keepS();button()}return}if(!s.name)return;s.np=1}
 if(s.np){await db(s,'PUT','enziUsers/'+s.uid+'/name',{body:JSON.stringify(s.name),quiet:true});s.np=0}
 else{const{b}=await db(s,'GET','enziUsers/'+s.uid+'/name');if(typeof b==='string'&&S===s){s.name=b;keepS();button()}}}

/* ---------- Google, GitHub, Facebook: Anmeldefenster kommt aus social.js, wird erst bei Bedarf geladen ---------- */
const SOC={google:['Google','<path fill="#4285f4" d="M23.500 12.270c0-.8-.07-1.570-.2-2.310H12v4.370h6.450a5.520 5.520 0 0 1-2.390 3.620v3h3.870c2.260-2.090 3.570-5.160 3.570-8.680z"/><path fill="#34a853" d="M12 24c3.240 0 5.950-1.070 7.930-2.910l-3.870-3c-1.070.72-2.440 1.150-4.060 1.150-3.120 0-5.770-2.110-6.710-4.950H1.290v3.110A12 12 0 0 0 12 24z"/><path fill="#fbbc05" d="M5.290 14.290a7.200 7.200 0 0 1 0-4.580V6.600H1.290a12 12 0 0 0 0 10.800z"/><path fill="#ea4335" d="M12 4.760c1.760 0 3.340.6 4.590 1.790l3.430-3.430C17.940 1.190 15.240 0 12 0A12 12 0 0 0 1.290 6.600l4 3.110C6.230 6.870 8.880 4.760 12 4.760z"/>'],
 github:['GitHub','<path fill="#fff" d="M12 .5a12 12 0 0 0-3.790 23.390c.6.11.82-.26.82-.58v-2.030c-3.340.73-4.040-1.610-4.040-1.610-.55-1.390-1.340-1.760-1.340-1.760-1.090-.75.080-.73.080-.73 1.210.09 1.840 1.240 1.840 1.240 1.070 1.840 2.810 1.310 3.500 1 .11-.78.42-1.310.76-1.610-2.670-.3-5.470-1.330-5.470-5.930 0-1.310.47-2.380 1.240-3.220-.12-.31-.54-1.530.12-3.180 0 0 1.010-.32 3.300 1.230a11.500 11.500 0 0 1 6.010 0c2.290-1.550 3.300-1.230 3.300-1.230.66 1.650.24 2.870.12 3.180.77.84 1.240 1.910 1.240 3.220 0 4.610-2.810 5.620-5.490 5.920.43.37.82 1.100.82 2.220v3.290c0 .32.22.7.83.58A12 12 0 0 0 12 .5z"/>'],
 facebook:['Facebook','<path fill="#1877f2" d="M24 12a12 12 0 1 0-13.880 11.850v-8.380H7.080V12h3.040V9.360c0-3.010 1.790-4.670 4.530-4.670 1.310 0 2.690.23 2.690.23v2.950h-1.520c-1.490 0-1.950.93-1.950 1.870V12h3.330l-.53 3.470h-2.800v8.380A12 12 0 0 0 24 12z"/>']};
const WEB=!EMB||(/^https?:$/.test(location.protocol)&&!window.CBApp&&/^((www\.)?enzistudios\.fun|localhost|127\.0\.0\.1)$/.test(location.hostname)),ALL=(CF.authDomain&&Array.isArray(CF.providers)?CF.providers:[]).filter(p=>SOC[p]),ON=WEB?ALL:[];let socJs;
const loadSoc=()=>socJs||=new Promise((y,n)=>{if(window.EnziSocial)return y();const e=document.createElement('script');e.src=BASE+'social.js?v=53225e12';e.onload=()=>y();e.onerror=()=>{socJs=null;e.remove();n(err('offline'))};document.head.append(e)});
async function popup(p){await loadSoc();try{return await window.EnziSocial(p,CF)}catch(e){const c=String(e?.code||'').replace('auth/','');
 throw err({'popup-closed-by-user':'cancel','cancelled-popup-request':'cancel','user-cancelled':'cancel','popup-blocked':'popup','account-exists-with-different-credential':'other','network-request-failed':'offline','user-disabled':'blocked','too-many-requests':'many','operation-not-allowed':'nosoc','unauthorized-domain':'nosoc','configuration-not-found':'nosoc'}[c]||'server',c)}}
async function social(b){const p=b.dataset.soc,all=[...D.querySelectorAll('[data-soc],form .main')];if(b.getAttribute('aria-busy'))return;error('');for(const x of all)x.disabled=true;b.setAttribute('aria-busy','true');
 const free=()=>{for(const x of all)x.disabled=false;b.removeAttribute('aria-busy')};
 try{const u=await popup(p);if(view==='remove'){if(!S||u.localId!==S.uid)throw err('wrong');await wipe(u,S.name,p);show('gone');return}
  const s=open(u,u.displayName.trim().slice(0,20),p);naming(s,1).catch(()=>{});await enter()}
 catch(e){if(!b.isConnected)return;free();if(e.code!=='cancel')error(say(e))}}

/* ---------- Oberfläche ---------- */
let D,view='',mail='',answer=null;
const X='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
const when=t=>{if(!t)return'';const d=new Date(+t),n=new Date(),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),z=Math.round((day(n)-day(d))/864e5),h=d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
 return(z===0?'Heute':z===1?'Gestern':d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}))+', '+h+' Uhr'};
const button=()=>{tell();const b=$('acct');if(!b)return;b.hidden=false;const t=S?S.name||S.email.split('@')[0]||'Konto':'Anmelden';b.textContent=t;b.classList.toggle('in',!!S);b.setAttribute('aria-haspopup','dialog');S?b.setAttribute('aria-label','Konto von '+t):b.removeAttribute('aria-label')};
const field=(id,label,type,ac,o={})=>`<div class="f"><label for="ac-${id}">${label}</label><div class="i"><input id="ac-${id}" name="${id}" type="${type}" autocomplete="${ac}" required ${o.a||''} value="${esc(o.v)}" aria-describedby="${o.h?'ac-'+id+'-h ':''}ac-err">${type==='password'?`<button type="button" class="eye" data-eye aria-controls="ac-${id}" aria-pressed="false">Zeigen</button>`:''}</div>${o.h?`<small id="ac-${id}-h">${o.h}</small>`:''}</div>`;
const mailF=()=>field('email','E-Mail','email','email',{v:mail,a:'inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254"'});
const ERR='<p class="err" id="ac-err" role="alert"></p>',go=t=>`<button class="btn main" type="submit">${t}</button>`,lk=(v,t)=>`<button type="button" class="lk" data-go="${v}">${t}</button>`;
const socB=()=>ON.length?`<div class="soc${ON.length>1?' s'+ON.length:''}">${ON.map(p=>`<button type="button" data-soc="${p}" aria-label="Mit ${SOC[p][0]} anmelden"><svg viewBox="0 0 24 24" aria-hidden="true">${SOC[p][1]}</svg><span>${ON.length>1?SOC[p][0]:'Mit '+SOC[p][0]+' anmelden'}</span></button>`).join('')}</div><div class="or"><span>oder mit E-Mail</span></div>`:ALL.length?`<p>Mit ${SOC[ALL[0]][0]} anmelden geht nur auf enzistudios.fun.</p>`:'';
const V={
 login:()=>`<h2 id="ach">Anmelden</h2><p>${EMB?'Mit deinem Konto von enzistudios.fun hast du Freunde und Figuren auf jedem Gerät. Alte Builder-Konten gelten nicht mehr.':'Spiel auf jedem Gerät dort weiter, wo du aufgehört hast.'}</p>${socB()}<form novalidate>${mailF()}${field('password','Passwort','password','current-password')}${ERR}${go('Anmelden')}</form><div class="alt">${lk('forgot','Passwort vergessen')}<span>Neu hier? ${lk('signup','Konto erstellen')}</span></div>`,
 signup:()=>`<h2 id="ach">Konto erstellen</h2><p>${EMB?'Ein Konto für enzistudios.fun und alle Spiele dort.':'Deine Spielstände liegen dann sicher in der Cloud.'}</p>${socB()}<form novalidate>${field('name','Spielername','text','nickname',{a:'maxlength="20" spellcheck="false"'})}${mailF()}${field('password','Passwort','password','new-password',{h:'Mindestens 6 Zeichen',a:'minlength="6"'})}${ERR}${go('Konto erstellen')}</form><small class="note">${EMB?'Gespeichert werden Name, E-Mail, Freunde und Figuren bei Google Firebase.':'Gespeichert werden Name, E-Mail und Spielstände bei Google Firebase.'} Du kannst dein Konto jederzeit löschen. <a href="${BASE}datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></small><div class="alt"><span>Schon dabei? ${lk('login','Anmelden')}</span></div>`,
 forgot:()=>`<h2 id="ach">Passwort vergessen</h2><p>Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.</p><form novalidate>${mailF()}${ERR}${go('Link schicken')}</form><div class="alt">${lk('login','Zurück zur Anmeldung')}</div>`,
 sent:()=>`<h2 id="ach">Schau in dein Postfach</h2><p>Falls es zu <b>${esc(mail)}</b> ein Konto gibt, ist der Link unterwegs. Sieh auch im Spam-Ordner nach.</p><button type="button" class="btn main" data-go="login">Zurück zur Anmeldung</button>`,
 pwsent:()=>`<h2 id="ach">Schau in dein Postfach</h2><p>Der Link für ein neues Passwort ist unterwegs. Danach meldest du dich neu an.</p><button type="button" class="btn main" data-close>Fertig</button>`,
 account:()=>EMB?`<h2 id="ach" class="nm">${esc(S.name||'Dein Konto')}</h2><p class="ml">${esc(S.email)}</p><p>Dieses Konto gilt für enzistudios.fun und alle Spiele dort.</p>${ERR}<button type="button" class="btn main" data-close>Fertig</button><div class="alt"><button type="button" class="lk" data-do="logout">Abmelden</button>${S.via?'':'<button type="button" class="lk" data-do="pw">Passwort ändern</button>'}${lk('remove','Konto löschen').replace('lk"','lk bad"')}</div>`:`<h2 id="ach" class="nm">${esc(S.name||'Dein Konto')}</h2><p class="ml">${esc(S.email)}</p><ul class="gs">${Object.keys(GAMES).map(g=>`<li data-g="${g}"><b>${esc(GAMES[g].n)}</b><span>Wird geprüft</span></li>`).join('')}</ul>${ERR}<button type="button" class="btn main" data-do="save">Jetzt speichern</button><div class="alt">${`<button type="button" class="lk" data-do="logout">Abmelden</button>`}${lk('remove','Konto löschen').replace('lk"','lk bad"')}</div>`,
 remove:()=>`<h2 id="ach">Konto löschen</h2><p>Dein Konto, alle Spielstände in der Cloud und dein Profil im Dungeon Tile Builder werden endgültig gelöscht. Was auf diesem Gerät liegt, bleibt.</p>${S.via&&SOC[S.via]?`${ERR}<button type="button" class="btn main danger" data-soc="${S.via}">Mit ${SOC[S.via][0]} bestätigen und löschen</button><div class="alt">${lk('account','Abbrechen')}</div>`:`<form novalidate><input type="email" name="user" autocomplete="username" value="${esc(S.email)}" hidden readonly>${field('password','Passwort zur Bestätigung','password','current-password')}${ERR}<button class="btn main danger" type="submit">Endgültig löschen</button></form><div class="alt">${lk('account','Abbrechen')}</div>`}`,
 gone:()=>`<h2 id="ach">Konto gelöscht</h2><p>${EMB?'Deine Daten in der Cloud sind weg. Ohne Konto kannst du einfach weiterbauen.':'Deine Cloud-Spielstände sind weg. Auf diesem Gerät kannst du einfach weiterspielen.'}</p><button type="button" class="btn main" data-close>Fertig</button>`};
function show(v,focus=true){if(!S&&(v==='account'||v==='remove'))v='login';if(S&&['login','signup','forgot','sent'].includes(v))v='account';
 view=v;D.querySelector('.in').innerHTML=V[v]();D.classList.remove('q');D.querySelector('.x').hidden=false;if(!D.open)D.showModal();D.scrollTop=0;
 if(v==='login'&&notice){error(notice);notice=''}
 if(v==='account'&&!EMB)list();if(D.querySelector('[data-soc]'))loadSoc().catch(()=>{});if(focus)focusIn()}
const focusIn=()=>{const i=[...D.querySelectorAll('.in input:not([hidden])')],t=i.find(x=>!x.value)||i[0];if(t)return t.focus();const h=$('ach');h.tabIndex=-1;h.focus()};
const error=(t,f)=>{const e=$('ac-err');if(e)e.textContent=t;for(const i of D.querySelectorAll('input'))i.removeAttribute('aria-invalid');if(f){const i=$('ac-'+f);i?.setAttribute('aria-invalid','true');i?.focus()}};
const row=(g,t,k)=>{const l=D.querySelector(`li[data-g="${g}"]`);if(!l)return;const s=l.querySelector('span');s.textContent=t;s.className=k||'';l.querySelector('button')?.remove();
 if(k==='ac-pick'){const b=document.createElement('button');b.type='button';b.className='pick';b.dataset.pick=g;b.textContent='Auswählen';b.setAttribute('aria-label','Spielstand für '+GAMES[g].n+' auswählen');l.append(b)}};
async function list(){const s=S;await Promise.all(Object.keys(GAMES).map(async g=>{let t,k='';
 try{const{b}=await db(s,'GET',PATH(s,g)+'/t');t=b?'Cloud: '+when(b):local(g).empty?'Noch nicht gespielt':'Noch nicht gespeichert';if(b)k='ok'}catch(e){t=e.code==='offline'?'Offline, Stand unbekannt':say(e);k='w'}
 if(issues[g]==='choose'){t='Zwei verschiedene Spielstände';if(meta().own[g]&&meta().own[g]!==s.uid&&k!=='ok')t='Stand von einem anderen Konto';k='ac-pick'}else if(issues[g]==='big'||issues[g]==='full'){t=TXT[issues[g]];k='w'}
 if(S===s&&view==='account')row(g,t,k)}));if(!S&&view==='account'&&D.open)show('login')}
async function syncAll(ask,only){const s=S;let bad=null;for(const g of only?[only]:Object.keys(GAMES))try{await lock(()=>sync(g,s,{ask}))}catch(e){bad=e;if(e.code==='gone'||e.code==='expired'||e.code==='offline')break}return bad}
const busy=(b,on,t)=>{if(!b)return;if(on){b.dataset.t=b.textContent;b.textContent=t||'Moment';b.disabled=true;b.setAttribute('aria-busy','true')}else{b.textContent=b.dataset.t;b.disabled=false;b.removeAttribute('aria-busy')}};
const SUBMIT={
 async login(v){open(await auth('signInWithPassword',{email:v.email,password:v.password,returnSecureToken:true}));await enter()},
 async signup(v){const b=await auth('signUp',{email:v.email,password:v.password,returnSecureToken:true});const s=open({...b,email:b.email||v.email},v.name);s.np=1;
  await Promise.allSettled([auth('update',{idToken:b.idToken,displayName:v.name,returnSecureToken:false}),naming(s)]);await enter()},
 async forgot(v){try{await auth('sendOobCode',{requestType:'PASSWORD_RESET',email:v.email},{'X-Firebase-Locale':window.EnziLang?.lang||'de'})}catch(e){if(!/^(EMAIL_NOT_FOUND|USER_NOT_FOUND|USER_DISABLED)/.test(e.message))throw e}show('sent')},
 async remove(v){const o=S;const b=await auth('signInWithPassword',{email:o.email,password:v.password,returnSecureToken:true});if(b.localId!==o.uid)throw err('login');await wipe(b,o.name);show('gone')}};
/* Vor dem Löschen überall abmelden, sonst schreibt ein offenes Fenster die Daten gleich wieder. Klappt es nicht, gilt die Anmeldung weiter. */
async function wipe(b,name,via){await lock(async()=>{const s=open(b,name,via);hush=true;tell();set(A_KEY,null);
  try{await wait(300);for(const p of['cave/presence/','cave/users/'])try{await db(s,'DELETE',p+s.uid,{quiet:true})}catch(e){if(e.code!=='denied')throw e} /* denied = Regeln für cave/ fehlen noch, dann liegt dort auch nichts */
   await db(s,'DELETE','enziSaves/'+s.uid,{quiet:true});await db(s,'DELETE','enziUsers/'+s.uid,{quiet:true});await auth('delete',{idToken:s.id})}
  catch(e){hush=false;if(S===s)keepS();button();throw e}
  hush=false;edit(m=>{delete m.u[s.uid];for(const k in m.p)if(k.startsWith(s.uid+'/'))delete m.p[k]});for(const g in GAMES)issues[g]='';drop()})}
const inform=()=>{try{if(parent!==window)parent.EnziCloud?.sync?.()}catch{}}; /* anderer Ursprung (App, Datei): nichts zu tun */
async function enter(){if(EMB){if(S&&!S.name)await naming(S).catch(()=>{});inform();if(D.open)D.close();return}
 for(const g in GAMES)issues[g]='';if(S&&!S.name)await naming(S).catch(()=>{});await syncAll(false);if(D.open)show('account')}
async function submit(f){const v=Object.fromEntries(new FormData(f));if(v.email!=null)mail=v.email=v.email.trim();if(v.name!=null)v.name=v.name.trim();
 if(v.name==='')return error('Gib einen Spielernamen ein.','name');
 if(v.email!=null&&!/^\S+@\S+\.\S+$/.test(v.email))return error(v.email?TXT.mail:'Gib deine E-Mail-Adresse ein.','email');
 if(v.password==='')return error('Gib dein Passwort ein.','password');if(view==='signup'&&v.password.length<6)return error(TXT.weak,'password');
 const w=view,b=f.querySelector('[type=submit]');if(b.disabled)return;error('');busy(b,1);
 try{await SUBMIT[w](v)}catch(e){if(view===w&&f.isConnected){busy(b,0);const n={login:'password',weak:'password',exists:'email',mail:'email'}[e.code];error(w==='remove'&&e.code==='login'?'Das Passwort stimmt nicht.':say(e),n)}}}
async function act(b){const k=b.dataset.do;
 if(k==='save'||b.dataset.pick){busy(b,1,'Speichert');error('');const e=await syncAll(true,b.dataset.pick);if(!D.open)return;const held=Object.keys(GAMES).some(g=>issues[g]&&(!b.dataset.pick||g===b.dataset.pick));show('account',false);
  const m=D.querySelector('[data-do=save]');if(!m)return;m.focus();if(e)error(e.code==='offline'?TXT.offline:say(e));else if(!held){m.textContent='Alles gespeichert';setTimeout(()=>{if(m.isConnected)m.textContent='Jetzt speichern'},2200)}}
 if(k==='pw'){busy(b,1);error('');try{await auth('sendOobCode',{requestType:'PASSWORD_RESET',email:S.email},{'X-Firebase-Locale':window.EnziLang?.lang||'de'});show('pwsent')}catch(e){busy(b,0);error(say(e))}}
 if(k==='logout'){busy(b,1);await logout();EMB?D.close():show('login')}}
async function logout(){const s=S;if(!s)return;if(!EMB)await Promise.race([syncAll(false),wait(LIMIT)]);if(S&&S!==s)return;drop();mail='';for(const g in GAMES)issues[g]=''}
function askUser(kind,g,L,lt,C,ct){
 const was=D.open&&view!=='ask'?view:'',card=(a,t,time,p,tag)=>`<button type="button" class="card" data-a="${a}"><b>${t}</b>${tag?'<i>Neuer</i>':''}<span>${esc(time||'Zeit unbekannt')}</span><span>${esc(p?info(g,p):'')}</span></button>`;
 const f=kind==='foreign';view='ask';asking++;D.classList.add('q');D.querySelector('.x').hidden=true;
 D.querySelector('.in').innerHTML=`<h2 id="ach">${f?'Spielstand übernehmen?':'Welchen Spielstand behalten?'}</h2><p><b>${esc(GAMES[g].n)}</b>: ${f?'Auf diesem Gerät liegt ein Stand, der nicht zu deinem Konto gehört.':'Auf diesem Gerät und in der Cloud liegen verschiedene Stände.'}</p><div class="cs">${f?card('local','Übernehmen',when(lt),L)+`<button type="button" class="card" data-a="fresh"><b>Neu anfangen</b><span>Der alte Stand bleibt als Sicherung auf dem Gerät</span></button>`:card('local','Dieses Gerät',when(lt),L,lt&&ct&&lt>ct)+card('cloud','Cloud',when(ct),C,lt&&ct&&ct>lt)}</div>${f?'':'<small class="note">„Dieses Gerät“ überschreibt den Stand in der Cloud. Bei „Cloud“ bleibt der Stand vom Gerät als Sicherung erhalten.</small>'}<div class="alt"><button type="button" class="lk" data-a="later">Später entscheiden</button></div>`;
 if(!D.open)D.showModal();D.scrollTop=0;const h=$('ach');h.tabIndex=-1;h.focus();
 return new Promise(r=>answer=a=>{answer=null;asking--;D.classList.remove('q');D.querySelector('.x').hidden=false;if(was)show(was,false);else if(D.open)D.close();r(a)})}
function build(){D=document.createElement('dialog');D.id='acd';D.setAttribute('aria-labelledby','ach');D.innerHTML=`<button type="button" class="x" data-close aria-label="Schließen">${X}</button><div class="in"></div>`;document.body.append(D);
 D.addEventListener('submit',e=>{e.preventDefault();submit(e.target)});
 let down=null;D.addEventListener('pointerdown',e=>down=e.target);
 D.addEventListener('click',e=>{e.stopPropagation();if(e.target===D&&down===D&&!answer){const r=D.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)D.close();return}
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.a)answer?.(b.dataset.a);else if('close'in b.dataset)D.close();else if(b.dataset.go){const i=$('ac-email');if(i)mail=i.value.trim();show(b.dataset.go)}
  else if('eye'in b.dataset){const i=$(b.getAttribute('aria-controls')),on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'Verbergen':'Zeigen';b.setAttribute('aria-pressed',on);i.focus()}
  else if(b.dataset.soc)social(b);else if(b.dataset.do||b.dataset.pick)act(b)});
 D.addEventListener('cancel',e=>{if(answer){e.preventDefault();answer('later')}});D.addEventListener('close',()=>{if(answer)answer('later');else if(!D.open){view='';D.querySelector('.in').textContent=''}});
 document.addEventListener('click',e=>{if(e.target.closest?.('#acct'))show(S?'account':'login')});button()}

const safe=f=>async g=>{try{await f(g)}catch{if(cur&&cur.game===g&&f===before)cur.started=true}};
Object.assign(API,{open(v){show(v||(S?'account':'login'))},close(){if(D.open&&!answer)D.close()},user:who,logout,web:webs,on(f){subs.add(f);return()=>subs.delete(f)},
 /* Kurzlebiges Token für die Datenbank. uid: nur, wenn dieses Konto noch angemeldet ist. force: neu holen, wenn der Server das alte ablehnt. */
 async token(uid,force){const s=S;if(!s||hush||(uid&&s.uid!==uid))throw err('gone');const t=await token(s,force);alive(s);if(hush)throw err('gone');return t},
 /* Eingebettetes Fenster hat angemeldet: Spielstände der Webseite abgleichen */
 sync(){if(EMB)return;const n=loadS();if(n&&(!S||S.uid!==n.uid)){S=n;button()}if(S)syncAll(false).catch(()=>{})}});
const onStore=e=>{if(e.key!==A_KEY||hush)return;const n=loadS();if(n&&S&&n.uid===S.uid){S.rt=n.rt;S.name=n.name;return button()}S=n;button();if(D.open&&!answer){if(EMB&&S)D.close();else show(S?'account':'login',false)}};
function init(){if(EMB)try{build();addEventListener('storage',onStore);API.ready=true;
 const f=new FontFace('Mona','url('+BASE+'img/mona.woff2)',{weight:'200 900',stretch:'75% 125%'});document.fonts.add(f);return}catch{return}
 try{build();API.before=safe(before);API.after=safe(after);API.ready=true;
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&cur){const c=cur;setTimeout(()=>play(c,true),30)}});
 addEventListener('pagehide',()=>{leaving=true;flush()});addEventListener('pageshow',()=>leaving=false);
 $('plf')?.addEventListener('load',()=>{try{$('plf').contentWindow.addEventListener('pagehide',()=>{if(leaving)flush()})}catch{}});
 addEventListener('online',()=>{cur?play(cur):catchUp()});
 addEventListener('storage',onStore);
 setTimeout(catchUp,CF.tick?300:2500)}catch{API.ready=false}}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();
