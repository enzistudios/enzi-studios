/* eNZi Admin-Bereich. Wird von enzi-site.js erst geladen, wenn enziAdmins/<uid> in der Datenbank true ist.
   Dieser Code gibt keine Rechte: Ob etwas geschrieben werden darf, entscheiden allein die Datenbank-Regeln. */
(()=>{'use strict';
const E=window.EnziSite;if(!E||window.EnziAdmin)return;
const{el,svg,KINDS}=E,T=s=>s,$=s=>document.querySelector(s);
const fill=(s,o)=>T(s).replace(/\{(\w+)\}/g,(m,k)=>o[k]??m),lang=()=>'de';
const TXT={denied:'Die Datenbank hat das abgelehnt. Dein Konto hat dafür keine Rechte.',offline:'Keine Verbindung. Prüf dein Internet und versuch es noch einmal.',gone:'Du bist nicht mehr angemeldet.'};
const say=e=>T(TXT[e?.code]||'Der Server antwortet gerade nicht richtig. Versuch es gleich noch einmal.');
const btn=(text,cls,f,type='button')=>{const b=el('button',{type,cls:'b '+(cls||''),text:T(text)});if(f)b.onclick=f;return b};
const when=t=>new Date(t).toLocaleString(lang(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const pad=n=>String(n).padStart(2,'0'),dayOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),toInput=t=>{const d=new Date(t);return dayOf(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
let uid='',D,Q,ob,ui,run=0,drafts={};

/* ---------- Bausteine ---------- */
let fid=0;
const field=(label,input,o={})=>{const id=input.id='ad-'+(++fid),l=el('label',{for:id},T(label));if(o.count){const n=el('output',{for:id});l.append(n);const f=()=>n.textContent=input.value.length+' / '+input.maxLength;input.addEventListener('input',f);input._count=f;f()}
 if(o.hint)input.setAttribute('aria-describedby',id+'-h');return el('div',{cls:'f'},l,input,o.hint?el('small',{id:id+'-h',text:T(o.hint)}):null)};
const setV=(i,v)=>{i.value=v;i._count?.()};
const LINK='Eine Adresse mit https:// oder ein Bereich dieser Seite, zum Beispiel #store';
const linkIn=()=>el('input',{type:'text',inputmode:'url',maxlength:300,autocapitalize:'none',spellcheck:'false'});
/* '' = kein Link, null = ungültig */
const readLink=i=>{const v=i.value.trim();if(!v)return'';const l=E.link(v);return!l||(l[0]==='#'&&!document.getElementById(l.slice(1)))?null:l};
const BADLINK='Dieser Link geht nicht. Nimm eine Adresse mit https:// oder einen Bereich, den es auf der Seite gibt, zum Beispiel #store.';
const bad=(box,text,input)=>{for(const i of box.closest('.pa').querySelectorAll('[aria-invalid]'))i.removeAttribute('aria-invalid');box.textContent=text?T(text):'';if(text&&input){input.setAttribute('aria-invalid','true');input.focus()}};
const note=t=>{if(ui)ui.foot.textContent=t?T(t):''};
/* Rückfrage vor allem, was Besucher sehen */
function ask(title,text,yes,danger,extra,no='Abbrechen'){return new Promise(done=>{const h=el('h2',{id:'adqh',text:T(title)});
 Q.replaceChildren(h,el('p',{text}),...(extra?[extra]:[]),el('div',{cls:'bt'},btn(yes,'go '+(danger?'bad':''),()=>{done(true);Q.close()}),btn(no,'',()=>Q.close())));
 Q.onclose=()=>done(false);Q.showModal();Q.querySelectorAll('button')[danger?1:0].focus()})}
/* Schreiben, danach frisch lesen: angezeigt wird, was wirklich in der Datenbank steht.
   path '' mit PATCH: volle Pfade als Schlüssel, die Datenbank übernimmt dann alles oder nichts (Projekt samt Bildern). */
async function write(b,box,method,path,body,msg){const n=run,id=uid;bad(box,'');note('');b.disabled=true;b.setAttribute('aria-busy','true');
 try{await E.req(method,path&&'enziSite/'+path,{uid:id,body,ms:path?10000:90000});if(n!==run)return false;await load();if(n!==run)return false;note(msg);return true}
 catch(e){if(n!==run)return false;box.textContent=say(e)+(e.code==='denied'&&!path?' Oder die neuen Datenbank-Regeln sind noch nicht eingetragen.':'');if(e.code==='denied')E.recheck();return false}
 finally{b.disabled=false;b.removeAttribute('aria-busy')}}
async function load(){const n=run,[d,e]=await Promise.all([E.req('GET','enziSite',{ms:10000}),E.req('GET','enziDrafts',{uid,ms:10000}).catch(x=>{if(x.code==='denied')return null;throw x})]);if(n!==run)return;
 drafts={};for(const[id,v]of Object.entries(e&&typeof e==='object'?e:{}))try{if(E.ID.post.test(id))drafts[id]=E.cleanPost(JSON.parse(v))}catch{}
 E.apply(d);for(const k of LIVE)ui[k].show()}
const LIVE=['banner','news','projects','cats'];

/* ---------- Banner ---------- */
function bannerTab(){
 const text=el('textarea',{maxlength:160,rows:3}),until=el('input',{type:'datetime-local'}),link=linkIn(),st=el('p',{cls:'st'}),pv=el('div'),box=el('p',{cls:'err',role:'alert'});let dirty=false;
 const kinds=el('fieldset',{cls:'f'},el('legend',{text:T('Art')}),el('div',{cls:'sg'},...Object.keys(KINDS).map((k,i)=>el('label',{},el('input',{type:'radio',name:'ad-kind',value:k,checked:!i}),T(KINDS[k])))));
 const kind=()=>kinds.querySelector(':checked').value;
 const prev=()=>pv.replaceChildren(E.bannerNode({text:text.value.trim()||T('Dein Text erscheint hier.'),kind:kind(),link:readLink(link)||''}));
 const off=btn('Zurücknehmen','bad',async()=>{if(await ask('Banner zurücknehmen?',T('Besucher sehen den Hinweis dann nicht mehr.'),'Banner zurücknehmen',true)&&await write(off,box,'DELETE','banner',undefined,'Banner zurückgenommen.')){dirty=false;api.show()}});
 const go=btn('Veröffentlichen','go',null,'submit'),f=el('form',{novalidate:true},field('Text',text,{count:true}),kinds,el('div',{cls:'ad-2'},field('Läuft ab (optional)',until,{hint:'Danach verschwindet der Hinweis von selbst.'}),field('Link (optional)',link,{hint:LINK})),el('div',{cls:'pv'},el('span',{text:T('Vorschau')}),pv),box,el('div',{cls:'bt'},go,off));
 f.addEventListener('input',()=>{dirty=true;prev()});
 f.onsubmit=async e=>{e.preventDefault();const t=text.value.trim(),l=readLink(link),u=until.value?new Date(until.value).getTime():0;
  if(!t)return bad(box,'Schreib zuerst einen Text.',text);if(t.length>160)return bad(box,'Der Text ist zu lang.',text);
  if(until.validity.badInput||(until.value&&!(u>Date.now()+60000)))return bad(box,'Das Ablaufdatum muss in der Zukunft liegen.',until);
  if(l===null)return bad(box,BADLINK,link);bad(box,'');
  if(!await ask('Banner veröffentlichen?',T('Alle Besucher sehen diesen Hinweis ab dem nächsten Laden der Seite.')+(E.data.banner?' '+T('Der bisherige Hinweis wird ersetzt.'):''),'Für alle veröffentlichen'))return;
  const b={text:t,kind:kind(),at:Date.now()};if(u)b.until=u;if(l)b.link=l;
  if(await write(go,box,'PUT','banner',b,'Banner veröffentlicht.')){dirty=false;api.show()}};
 const api={node:el('div',{},st,f),show(){const b=E.data.banner;off.hidden=!b;st.replaceChildren();
   if(!b)st.textContent=T('Zurzeit ist kein Banner veröffentlicht.');else st.append(T(E.live(b)?'Zurzeit sichtbar:':'Abgelaufen, wird nicht mehr gezeigt:')+' ',el('b',{text:b.text}),b.until?' '+fill(E.live(b)?'Bis {d}.':'Seit {d}.',{d:when(b.until)}):'');
   if(!dirty){setV(text,b?.text||'');until.value=b?.until?toInput(b.until):'';link.value=b?.link||'';kinds.querySelector(`[value=${b?.kind||'info'}]`).checked=true}prev()}};return api}

/* ---------- Neuigkeiten ---------- */
function newsTab(){let edit='';
 const list=el('ul',{cls:'nw'}),empty=el('p',{text:T('Noch keine eigenen Einträge. Die festen Einträge der Startseite bleiben immer stehen.')}),head=el('h3',{tabindex:-1}),date=el('input',{type:'date',min:'2020-01-01',max:'2099-12-31'}),title=el('input',{type:'text',maxlength:80}),text=el('textarea',{maxlength:400,rows:4}),link=linkIn(),box=el('p',{cls:'err',role:'alert'});
 const go=btn('Eintrag veröffentlichen','go',null,'submit'),no=btn('Abbrechen','',()=>{reset();head.focus()});
 const reset=n=>{edit=n?.id||'';head.textContent=T(edit?'Eintrag bearbeiten':'Neuer Eintrag');go.textContent=T(edit?'Änderung veröffentlichen':'Eintrag veröffentlichen');no.hidden=!edit;date.value=n?.date||dayOf(new Date());setV(title,n?.title||'');setV(text,n?.text||'');link.value=n?.link||''};
 const f=el('form',{novalidate:true},head,el('div',{cls:'ad-2'},field('Datum',date),field('Link (optional)',link,{hint:LINK})),field('Überschrift',title,{count:true}),field('Text',text,{count:true}),box,el('div',{cls:'bt'},go,no));
 f.onsubmit=async e=>{e.preventDefault();const h=title.value.trim(),t=text.value.trim(),l=readLink(link);
  if(!E.day(date.value))return bad(box,'Wähl ein gültiges Datum.',date);if(l===null)return bad(box,BADLINK,link);if(!h)return bad(box,'Gib eine Überschrift ein.',title);if(!t)return bad(box,'Schreib einen Text.',text);
  if(!edit&&E.data.news.length>=30)return bad(box,'Mehr als 30 eigene Einträge machen die Seite langsam. Lösch zuerst einen alten.');bad(box,'');
  if(!await ask(edit?'Änderung veröffentlichen?':'Eintrag veröffentlichen?',fill('„{t}“ steht danach für alle Besucher unter Neuigkeiten.',{t:h}),'Für alle veröffentlichen'))return;
  const n={date:date.value,title:h,text:t,at:E.data.news.find(x=>x.id===edit)?.at||Date.now()};if(l)n.link=l;
  const id=edit||'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,6).padEnd(4,'0');
  if(await write(go,box,'PUT','news/'+id,n,edit?'Änderung veröffentlicht.':'Eintrag veröffentlicht.'))reset()};
 reset();
 return{node:el('div',{},el('h3',{text:T('Eigene Einträge')}),empty,list,f),show(){const a=E.data.news;empty.hidden=!!a.length;list.hidden=!a.length;
  list.replaceChildren(...a.map(n=>{const ed=btn('Bearbeiten','',()=>{reset(n);bad(box,'');head.scrollIntoView({block:'start'});title.focus({preventScroll:true})}),rm=btn('Löschen','bad',async()=>{if(await ask('Eintrag löschen?',fill('„{t}“ wird endgültig gelöscht.',{t:n.title}),'Endgültig löschen',true)&&await write(rm,box,'DELETE','news/'+n.id,undefined,'Eintrag gelöscht.')&&edit===n.id)reset()});
   ed.setAttribute('aria-label',T('Bearbeiten')+': '+n.title);rm.setAttribute('aria-label',T('Löschen')+': '+n.title);
   return el('li',{},el('div',{},el('b',{text:n.title}),el('span',{text:E.day(n.date).toLocaleDateString(lang(),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})})),ed,rm)}))}}}

/* ---------- Hinweise und Sperren: Liste kommt aus der Seite selbst ---------- */
function notesView(){const box=el('p',{cls:'err',role:'alert'}),list=el('ul',{cls:'pr'});let rows=[],key='';
 const build=()=>{const l=E.model().flatMap(c=>c.all),k=JSON.stringify(l.map(p=>[p.id,p.name]));if(k===key)return;key=k;const was=new Map(rows.map(r=>[r.id,val(r)]));
  rows=l.map(({id,name,play})=>{const nt=el('input',{type:'text',maxlength:40,placeholder:T('Hinweis, z. B. Wartung'),'aria-label':T('Hinweis')+': '+name}),ck=play?el('input',{type:'checkbox','aria-label':T('Spielen sperren')+': '+name}):null,v=was.get(id)||old({id});nt.value=v.note;if(ck)ck.checked=v.lock;return{id,name,nt,ck}});
  list.replaceChildren(...rows.map(r=>el('li',{},el('b',{text:r.name}),r.nt,r.ck?el('label',{cls:'ck'},r.ck,T('Gesperrt')):el('i'))))};
 const val=r=>({note:r.nt.value.trim(),lock:!!r.ck?.checked}),old=r=>E.data.projects[r.id]||{note:'',lock:false},diff=()=>rows.filter(r=>{const a=val(r),b=old(r);return a.note!==b.note||a.lock!==b.lock});
 let base='';const snap=()=>JSON.stringify(E.data.projects);
 const go=btn('Änderungen veröffentlichen','go',async()=>{const ch=diff();if(!ch.length)return;
  if(!await ask('Änderungen veröffentlichen?',fill('Betrifft: {p}. Gesperrte Spiele lassen sich auf der Seite nicht mehr starten.',{p:ch.map(r=>r.name).join(', ')}),'Für alle veröffentlichen'))return;
  /* PATCH nur mit den geänderten Projekten, alle anderen bleiben unberührt */
  const o={};for(const r of ch){const v=val(r);o[r.id]=v.note||v.lock?{...(v.note?{note:v.note}:{}),...(v.lock?{lock:true}:{})}:null}
  if(await write(go,box,'PATCH','projects',o,'Änderungen veröffentlicht.')){base='';show()}});
 const upd=()=>go.disabled=!diff().length;list.addEventListener('input',upd);
 const show=()=>{build();const s=snap();if(s!==base){base=s;for(const r of rows){const o=old(r);r.nt.value=o.note;if(r.ck)r.ck.checked=o.lock}}upd()};
 return{node:el('div',{},el('p',{style:'margin:0',text:T('Ein Hinweis erscheint auf der Übersicht und der Projektseite. „Gesperrt“ schaltet den Spielen-Knopf ab.')}),list,el('div',{style:'height:16px'}),box,el('div',{cls:'bt',style:'margin-top:4px'},go)),show}}

/* ---------- Bausteine für Projekte und Kategorien ---------- */
const PLAT=['Browser','Windows','Android','iPhone','Mac','Linux','PlayStation 5','Plate Station 5','Xbox','Nintendo Switch','Roblox','VR'],COLORS=['#36d6ff','#6fb4ff','#8fa2ff','#c08bff','#ff5fd2','#ff4f86','#ff7a47','#ffb84d','#ffe066','#3ddc62'];
const UP='<path d="M12 19V5M6 11l6-6 6 6"/>',DOWN='<path d="M12 5v14M6 13l6 6 6-6"/>',CROSS='<path d="M6 6l12 12M18 6L6 18"/>',GO='<path d="M9 5l7 7-7 7"/>',BACK='<path d="M15 5l-7 7 7 7"/>';
const ib=(label,path,f,o={})=>{const b=el('button',{type:'button',cls:'ib','aria-label':label,...o},svg('0 0 24 24',path));b.onclick=f;return b};
const by=(a,b)=>a.order-b.order||(a.id<b.id?-1:1),rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>(x%36).toString(36)).join('');
const line=(max,o)=>el('input',{type:'text',maxlength:max,...o}),changed=n=>n.dispatchEvent(new Event('input',{bubbles:true}));
const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]]},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const group=(label,...kids)=>el('fieldset',{cls:'f'},el('legend',{text:T(label)}),...kids);
/* Entwürfe liegen als Text unter enziDrafts, das nur Admins lesen können. Leere Felder werden nicht gespeichert. */
const slim=p=>Object.fromEntries(Object.entries(p).filter(([,v])=>v!==''&&v!=null&&!(Array.isArray(v)&&!v.length)));
const KEYS=['name','sub','text','cat','plat','version','status','color','img','pics','feats','btns','order','at'],pack=p=>JSON.stringify(slim(Object.fromEntries(KEYS.map(k=>[k,p[k]]))));
/* Alle Kategorien mit allen Projekten, auch Entwürfe und Ausgeblendetes */
const tree=()=>{const cats=E.model();for(const[id,p]of Object.entries(drafts))if(!E.data.posts[id])(cats.find(c=>c.id===p.cat)||cats[0]).all.push({...p,id,own:true,draft:true,order:p.order??2000});for(const c of cats)c.all.sort(by);return cats};
const catPick=(cats,v)=>{const s=el('select');s.append(...cats.map(c=>el('option',{value:c.id,text:c.name+(c.hide?' (ausgeblendet)':'')})));s.value=v;if(s.selectedIndex<0)s.selectedIndex=0;return s};

/* Antippbare Auswahl mit eigenem Zusatz. max 1 = nur eins davon */
function chips(label,opts,max,add){let on=[],extra=[];const box=el('div',{cls:'cs'}),inp=line(40,{'aria-label':T(add),placeholder:T(add),enterkeyhint:'done'});
 const draw=()=>box.replaceChildren(...[...opts,...extra].map(o=>{const b=el('button',{type:'button','aria-pressed':String(on.includes(o)),text:o});b.onclick=()=>{on=on.includes(o)?on.filter(x=>x!==o):max===1?[o]:on.length<max?[...on,o]:on;const i=[...box.children].indexOf(b);draw();box.children[i].focus();changed(box)};return b}));
 const more=()=>{const v=inp.value.trim();if(!v)return;const o=[...opts,...extra].find(x=>x.toLowerCase()===v.toLowerCase())||v;if(![...opts,...extra].includes(o))extra.push(o);if(!on.includes(o))on=max===1?[o]:on.length<max?[...on,o]:on;inp.value='';draw();changed(box)};
 inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();more()}};
 return{node:group(label,box,el('div',{cls:'ad-a'},inp,btn('Hinzufügen','',more))),flush:more,get:()=>[...opts,...extra].filter(o=>on.includes(o)),set(v){on=[...v];extra=on.filter(o=>!opts.includes(o));inp.value='';draw()}}}

function colors(){const own=el('input',{type:'color','aria-label':T('Eigene Farbe')}),box=el('div',{cls:'co'});let v=COLORS[0];
 const mark=()=>{for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.c===v);own.value=v};
 box.append(...COLORS.map((c,i)=>{const b=el('button',{type:'button','data-c':c,style:'--k:'+c,'aria-label':T('Farbe')+' '+(i+1)});b.onclick=()=>{v=c;mark();changed(box)};return b}),el('label',{},own,T('Eigene')));own.oninput=()=>{v=own.value.toLowerCase();mark()};
 return{node:group('Farbe',box),get:()=>v,set(c){v=c;mark()}}}

/* Liste aus Titel und Zusatz: hinzufügen, entfernen, sortieren */
function pairs(label,one,max,hint,make){let rows=[];const box=el('div',{cls:'pa2'}),add=btn(one+' hinzufügen','',()=>{rows.push(make());draw();rows.at(-1).t.focus();changed(box)});
 const draw=(at,k)=>{box.replaceChildren(...rows.map((r,i)=>{const mv=d=>()=>{swap(rows,i,i+d);draw(i+d,d);changed(box)},n=one+' '+(i+1);
   return el('div',{cls:'pw',role:'group','aria-label':n},el('div',{cls:'ph2'},el('b',{text:n}),ib(n+' nach oben',UP,mv(-1),{disabled:!i}),ib(n+' nach unten',DOWN,mv(1),{disabled:i===rows.length-1}),ib(n+' entfernen',CROSS,()=>{rows.splice(i,1);draw();add.focus();changed(box)})),...r.nodes)}));
  add.hidden=rows.length>=max;if(at!=null){const b=box.children[at].querySelectorAll('.ib');(b[k<0?0:1].disabled?b[k<0?1:0]:b[k<0?0:1]).focus()}};
 return{node:group(label,hint?el('small',{cls:'top',text:T(hint)}):null,box,add),rows:()=>rows,get:()=>rows.map(r=>r.get()),set(v){rows=v.map(x=>{const r=make();r.set(x);return r});draw()}}}
const feat=()=>{const t=line(60),x=el('textarea',{maxlength:300,rows:2});return{t,x,nodes:[field('Titel',t),field('Text',x,{count:true})],get:()=>({t:t.value.trim(),x:x.value.trim()}),set(v){t.value=v.t;setV(x,v.x)}}};
const link2=()=>{const t=line(40),u=linkIn();return{t,u,nodes:[field('Beschriftung',t),field('Link',u,{hint:LINK})],get:()=>({t:t.value.trim(),u:u.value.trim()}),set(v){t.value=v.t;u.value=v.u}}};

/* Bild auf dem Gerät verkleinern: längste Seite 1280, höchstens 250.000 Zeichen als data-URL. webp, sonst jpeg (Safari). */
async function shrink(file){const url=URL.createObjectURL(file);try{const i=new Image();i.src=url;await i.decode();const w=i.naturalWidth,h=i.naturalHeight,c=el('canvas'),g=c.getContext('2d');if(!w||!h)throw 0;
  for(let k=Math.min(1,1280/Math.max(w,h));;k*=.75){c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));g.drawImage(i,0,0,c.width,c.height);const webp=c.toDataURL('image/webp',.8).startsWith('data:image/webp');
   if(!webp){g.globalCompositeOperation='destination-over';g.fillStyle='#0e0e13';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='source-over'}
   for(const q of[.86,.76,.64,.5]){const d=c.toDataURL(webp?'image/webp':'image/jpeg',q);if(d.length<=250000&&E.okPic(d))return d}if(c.width<200&&c.height<200)throw 0}}
 finally{URL.revokeObjectURL(url)}}
const fresh=new Map(); /* neue Bilder, die noch nicht gespeichert sind */
const newPic=(id,d)=>{fresh.set(id,d);E.pics.set(id,Promise.resolve(d))};
let busy=0;
function shots(label,max,box){let ids=[];const list=el('div',{cls:'sh'}),inp=el('input',{type:'file',accept:'image/*',multiple:max>1}),txt=el('span'),add=el('label',{cls:'b'},inp,txt);
 const draw=()=>{list.hidden=!ids.length;list.replaceChildren(...ids.map((id,i)=>{const im=el('img',{alt:T(label)+' '+(i+1)});E.media(id).then(u=>{if(u)im.src=u},()=>{});
   return el('div',{},im,i?ib('Bild '+(i+1)+' nach vorn',BACK,()=>{swap(ids,i,i-1);draw();changed(list)}):null,ib((max>1?'Bild '+(i+1):label)+' entfernen',CROSS,()=>{ids.splice(i,1);draw();inp.focus();changed(list)}))}));
  txt.textContent=T(max>1?'Bilder hinzufügen':ids.length?'Bild ersetzen':'Bild auswählen');add.hidden=max>1&&ids.length>=max};
 inp.onchange=async()=>{const fs=[...inp.files].slice(0,max>1?max-ids.length:1);inp.value='';if(!fs.length)return;busy++;bad(box,'');add.setAttribute('aria-busy','true');txt.textContent=T('Wird verkleinert');const mine=ids;
  for(const f of fs)try{const d=await shrink(f),id='m'+rnd(15);if(mine!==ids)break;newPic(id,d);max>1?ids.push(id):ids.splice(0,1,id)}catch{box.textContent=T('Dieses Bild lässt sich nicht öffnen. Nimm ein JPG, PNG oder WebP.')}
  busy--;add.removeAttribute('aria-busy');draw();changed(list)};
 return{node:group(label,list,add),get:()=>[...ids],set(v){ids=[...v];draw()}}}

/* Zeilen mit Öffnen-Knopf und Pfeilen. Die Reihenfolge wird erst gesammelt und dann auf einmal veröffentlicht. */
const items=(l,{tag,open,move,dot})=>el('ul',{cls:'it'},...l.map((x,i)=>{const o=el('button',{type:'button',cls:'op'+(x.off?' off':'')},dot?el('i',{style:'--k:'+(x.color||'#8a8a95')}):null,el('span',{},el('b',{text:x.name||T('Ohne Namen')}),el('small',{text:tag(x)})),svg('0 0 24 24',GO));o.onclick=()=>open(x);
 return el('li',{'data-i':x.id},o,ib('Nach oben: '+x.name,UP,()=>move(i,-1),{disabled:!i}),ib('Nach unten: '+x.name,DOWN,()=>move(i,1),{disabled:i===l.length-1}))}));
const refocus=(box,id,d)=>{const b=box.querySelector(`[data-i="${id}"]`)?.querySelectorAll('.ib');if(b)(b[d<0?0:1].disabled?b[d<0?1:0]:b[d<0?0:1]).focus()};
const orderBar=(box,save,drop)=>{const go=btn('Reihenfolge veröffentlichen','go',()=>save(go));return el('div',{cls:'ab',hidden:true},box,el('div',{cls:'bt'},go,btn('Verwerfen','',drop)))};

/* Was noch nicht gespeichert ist: jede Ansicht meldet sich hier selbst */
let guards=[],peek=null;const unsaved=()=>guards.some(g=>g.dirty());
async function leave(list=guards){const l=list.filter(g=>g.dirty());if(!l.length)return true;if(!await ask('Änderungen verwerfen?',T('Du hast etwas geändert, das noch nicht gespeichert ist.'),'Verwerfen',true,null,'Weiter bearbeiten'))return false;l.forEach(g=>g.drop());return true}
addEventListener('beforeunload',e=>{if(D&&unsaved())e.preventDefault()});
/* Sicherung im Tab: Eingaben überleben Neuladen und einen abgelaufenen Login */
const SAVE='enzi-admin-edit',store=v=>{try{v?sessionStorage.setItem(SAVE,v):sessionStorage.removeItem(SAVE);return true}catch{return false}};
const backup=()=>{try{const b=JSON.parse(sessionStorage.getItem(SAVE));return b&&b.uid===uid&&b.state?b:null}catch{return null}};

/* ---------- Ein Projekt bearbeiten: eigenes (alles) oder eingebautes (nur Abweichungen vom Original) ---------- */
function editor(done){let x=null,start='',tm=0,cardKey='',card;
 const box=el('p',{cls:'err',role:'alert'}),head=el('h3',{tabindex:-1}),info=el('p'),name=line(60),sub=line(80),text=el('textarea',{maxlength:4000,rows:6}),cat=el('select'),version=line(24),hide=el('input',{type:'checkbox'}),pv=el('div',{cls:'gr'});
 const plat=chips('Plattformen',PLAT,E.MAX.plat,'Eigene Plattform'),status=chips('Stand',E.STATUS,1,'Eigener Stand'),color=colors(),cover=shots('Titelbild',1,box),more=shots('Weitere Bilder',E.MAX.pics,box);
 const feats=pairs('Funktionen','Funktion',E.MAX.feats,'',feat),btns=pairs('Knöpfe','Knopf',E.MAX.btns,'Zum Beispiel „Herunterladen“ oder „Trailer ansehen“.',link2);
 const own=el('div',{},color.node,cover.node,more.node,feats.node,btns.node),scan=el('p',{text:T('In einer anderen Kategorie erscheint der Hinweis auf MLVScan bei diesem Mod nicht mehr.')}),off=el('label',{cls:'ck'},hide,T('Auf der Seite ausblenden'));
 const pub=btn('Veröffentlichen','go',null,'submit'),dr=btn('Als Entwurf speichern','',()=>save(true)),rm=btn('Projekt löschen','bad',()=>remove()),back=btn('Auf Original zurücksetzen','bad',()=>reset());
 const f=el('form',{novalidate:true,cls:'adf'},ibBack(async()=>{if(await leave([api]))done()}),head,info,field('Name',name,{count:true}),field('Kurzzeile',sub,{count:true,hint:'Steht klein unter dem Namen, zum Beispiel „Kochspiel im Browser“.'}),field('Beschreibung',text,{count:true,hint:'Eine neue Zeile beginnt einen neuen Absatz.'}),field('Kategorie',cat),scan,plat.node,field('Version',version),status.node,own,off,
  el('div',{cls:'pv'},el('span',{text:T('Vorschau')}),pv,btn('Ganze Seite ansehen','',()=>full())),el('div',{cls:'bt end'},rm,back),el('div',{cls:'ab'},box,el('div',{cls:'bt'},pub,dr)));
 const get=()=>({name:name.value.trim(),sub:sub.value.trim(),text:text.value.trim(),cat:cat.value,plat:plat.get(),version:version.value.trim(),status:status.get()[0]||'',color:color.get(),img:cover.get()[0]||'',pics:more.get(),feats:feats.get(),btns:btns.get(),hide:hide.checked});
 const set=v=>{setV(name,v.name);setV(sub,v.sub);setV(text,v.text);cat.value=v.cat;if(cat.selectedIndex<0)cat.selectedIndex=0;plat.set(v.plat);version.value=v.version;status.set(v.status?[v.status]:[]);color.set(v.color);cover.set(v.img?[v.img]:[]);more.set(v.pics);feats.set(v.feats);btns.set(v.btns);hide.checked=!!v.hide};
 const used=v=>[v.img,...v.pics].filter(Boolean);
 /* Nur neu bauen, wenn Bild oder Farbe wechseln, sonst flackert die Vorschau beim Tippen */
 const draw=()=>{const v=get(),k=JSON.stringify([x.id,v.color,v.img,v.name[0]]);scan.hidden=x.own||x.b.cat!=='mods'||v.cat==='mods';
  if(k!==cardKey){cardKey=k;card=x.own?E.tile({...v,id:x.id,name:v.name||'?'}):x.b.tiles[0].cloneNode(true);card.hidden=false;card.querySelectorAll('.es-n').forEach(e=>e.remove());card.tabIndex=-1;pv.replaceChildren(card)}
  card.querySelector('b').textContent=v.name||(x.own?T('Ohne Namen'):x.b.name);card.querySelector(':scope>span').textContent=v.sub||(x.own?'':x.b.sub)};
 const keep=()=>{const b={uid,id:x.id,own:!!x.own,isNew:!!x.isNew,state:get()},p=[...fresh].filter(([id])=>used(b.state).includes(id));if(!store(JSON.stringify({...b,pics:p})))store(JSON.stringify({...b,pics:[]}))};
 f.addEventListener('input',()=>{draw();clearTimeout(tm);tm=setTimeout(()=>{if(x&&api.dirty())keep()},300)});
 const clear=()=>{clearTimeout(tm);store('');fresh.clear();x=null;start=''};
 /* So steht es in der Datenbank. null = Fehler, schon angezeigt */
 function own2(draft){for(const c of[plat,status])c.flush();const v=get();if(!draft&&!v.name)return bad(box,'Gib dem Projekt einen Namen.',name),null;
  for(const r of feats.rows())if(r.x.value.trim()&&!r.t.value.trim())return bad(box,'Diese Funktion braucht noch einen Titel.',r.t),null;
  for(const r of btns.rows()){const t=r.t.value.trim(),u=r.u.value.trim();if(!t&&!u)continue;if(!t)return bad(box,'Dieser Knopf braucht eine Beschriftung.',r.t),null;if(!readLink(r.u))return bad(box,u?BADLINK:'Dieser Knopf braucht einen Link.',r.u),null}
  const c=tree().find(c=>c.id===v.cat);delete v.hide;
  return slim({...v,feats:v.feats.filter(a=>a.t).map(slim),btns:v.btns.filter(a=>a.t).map(a=>({t:a.t,u:E.link(a.u)})),order:x.cat===v.cat&&!x.isNew?x.order:last(c),at:x.at||Date.now()})}
 function over2(){for(const c of[plat,status])c.flush();const v=get(),b=x.b,o={};for(const k of['name','sub','text','version','status'])if(v[k]&&v[k]!==b[k])o[k]=v[k];if(v.plat.length&&!same([...v.plat].sort(),[...b.plat].sort()))o.plat=v.plat;if(v.cat!==b.cat)o.cat=v.cat;if(v.hide)o.hide=true;if(v.cat===x.cat&&x.over.order!=null)o.order=x.over.order;return o}
 async function save(draft){if(busy)return bad(box,'Das Bild wird noch verkleinert. Einen Moment.');bad(box,'');const o={},id=x.id,b=draft?dr:pub;let p;
  if(x.own){p=own2(draft);if(!p)return;const now=used({pics:[],...p});for(const[k,d]of fresh)if(now.includes(k))o['enziMedia/'+k]=d;for(const k of x.had)if(!now.includes(k))o['enziMedia/'+k]=null;
   o['enziSite/posts/'+id]=draft?null:p;o['enziDrafts/'+id]=draft?pack(p):null}
  else{p=over2();o['enziSite/over/'+id]=Object.keys(p).length?p:null}
  const live=!!E.data.posts[id],n=p.name||x.name;
  if(draft?live&&!await ask('Zurück in die Entwürfe?',fill('„{t}“ verschwindet dann von der Seite. Du kannst es jederzeit wieder veröffentlichen.',{t:n}),'Als Entwurf speichern'):!await ask(x.own&&!live?'Projekt veröffentlichen?':'Änderungen veröffentlichen?',fill(p.hide?'„{t}“ ist danach für Besucher nicht mehr zu sehen.':'„{t}“ steht danach so für alle Besucher auf der Seite.',{t:n}),'Für alle veröffentlichen'))return;
  if(await write(b,box,'PATCH','',o,draft?'Entwurf gespeichert. Nur Admins sehen ihn.':'Projekt veröffentlicht.')){clear();done(id)}}
 async function remove(){if(!await ask('Projekt löschen?',fill('„{t}“ wird mit allen Bildern endgültig gelöscht.',{t:name.value.trim()||T('Ohne Namen')}),'Endgültig löschen',true))return;const o={};for(const p of['enziSite/posts/','enziDrafts/','enziSite/projects/'])o[p+x.id]=null;for(const k of x.had)o['enziMedia/'+k]=null;if(await write(rm,box,'PATCH','',o,'Projekt gelöscht.')){clear();done()}}
 async function reset(){if(!await ask('Auf Original zurücksetzen?',fill('Alle deine Änderungen an „{t}“ werden gelöscht, auch Kategorie und Platz in der Reihenfolge.',{t:x.name}),'Für alle zurücksetzen',true))return;const id=x.id;if(await write(back,box,'PATCH','',{['enziSite/over/'+id]:null},'Original wiederhergestellt.')){clear();done(id)}}
 /* Echte Projektseite mit den ungespeicherten Eingaben. Der Dialog geht so lange zu. */
 function full(){const v=get(),d=structuredClone(E.data),id=x.id,h=E.hash(),y=scrollY,pa=f.closest('.pa'),top=pa.scrollTop;
  if(x.own)d.posts[id]=E.cleanPost({...v,name:v.name||T('Ohne Namen'),order:x.order??99999});else{d.over[id]=over2();delete d.over[id].hide}if(d.cats[v.cat])d.cats[v.cat].hide=false;
  const bar=el('div',{id:'adv','data-own':'',lang:'de'},el('span',{text:T('Vorschau, noch nicht veröffentlicht')}),btn('Zurück zum Bearbeiten','go',()=>peek()));
  peek=()=>{peek=null;bar.remove();E.view();E.show(E.hash());if(E.hash()===h)scrollTo({top:y,behavior:'instant'});if(uid&&D){D.showModal();pa.scrollTop=top}};
  D.close();E.view(d);E.show(id);document.body.append(bar);bar.lastChild.focus({preventScroll:true})}
 f.onsubmit=e=>{e.preventDefault();save(false)};
 const api={node:f,dirty:()=>!!x&&JSON.stringify(get())!==start,drop:()=>{clear();done()},open(t,state){note('');x=t;x.had=x.own&&!x.isNew?used(x):[];cardKey='';bad(box,'');cat.replaceChildren(...catPick(tree(),x.cat).childNodes);
  const o=x.own?x:{...x,text:x.over.text||x.b.text,plat:x.over.plat||x.b.plat,version:x.over.version||x.b.version,status:x.over.status||x.b.status,img:'',pics:[],feats:[],btns:[]};
  own.hidden=!x.own;off.hidden=x.own;dr.hidden=!x.own;rm.hidden=!x.own||x.isNew;back.hidden=x.own||!Object.keys(x.over).length;head.textContent=x.isNew?T('Neues Projekt'):x.name||T('Ohne Namen');pub.textContent=T(x.own&&(x.isNew||x.draft)?'Veröffentlichen':'Änderungen veröffentlichen');
  info.textContent=T(x.own?x.draft?'Entwurf. Besucher sehen ihn erst, wenn du ihn veröffentlichst.':x.isNew?'Nur der Name ist Pflicht. Alles andere kannst du später ergänzen.':'Für alle sichtbar.':'Eingebautes Projekt. Die Animation bleibt, wie sie ist. Leere Felder zeigen wieder das Original.');
  set(o);start=JSON.stringify(get());if(state)set(state);draw();requestAnimationFrame(()=>{f.closest('.pa').scrollTop=0;head.focus({preventScroll:true})})}};
 return api}
const ibBack=f=>{const b=el('button',{type:'button',cls:'bk'},svg('0 0 24 24',BACK),T('Zur Liste'));b.onclick=f;return b};
const last=c=>Math.max(-10,...(c?.all||[]).map(p=>p.order))+10;

/* ---------- Projekte ---------- */
function projectsTab(){let ids={};const box=el('p',{cls:'err',role:'alert'}),lists=el('div'),rest=el('div',{cls:'rs'}),notes=notesView();
 const ed=editor(id=>{go('list');if(id)lists.querySelector(`[data-i="${id}"] .op`)?.focus()});
 const fresh1=btn('Neues Projekt','go',()=>{if(Object.keys({...E.data.posts,...drafts}).length>=E.MAX.posts)return bad(box,'Mehr als 60 eigene Projekte machen die Seite langsam. Lösch zuerst ein altes.');edit(blank('p-'+Date.now().toString(36)+rnd(5)))});
 const blank=id=>({...E.cleanPost({cat:tree()[0].id,color:COLORS[0]}),id,own:true,isNew:true});
 const bar=orderBar(box,async b=>{const o={},t=tree();for(const[c,l]of Object.entries(ids))l.forEach((id,i)=>{const p=t.find(k=>k.id===c)?.all.find(p=>p.id===id);if(!p||p.order===i*10)return;p.draft?o['enziDrafts/'+id]=pack({...p,order:i*10}):o['enziSite/'+(p.own?'posts/':'over/')+id+'/order']=i*10});
   if(!await ask('Reihenfolge veröffentlichen?',T('Alle Besucher sehen die Projekte dann in dieser Reihenfolge.'),'Für alle veröffentlichen'))return;if(await write(b,box,'PATCH','',o,'Reihenfolge veröffentlicht.')){ids={};paint()}},()=>{ids={};paint()});
 const seg=el('div',{cls:'sw',role:'group','aria-label':T('Ansicht')},...[['list','Bearbeiten'],['notes','Hinweise und Sperren']].map(([k,t])=>{const b=el('button',{type:'button','data-v':k,text:T(t)});b.onclick=()=>go(k);return b}));
 const view={list:el('div',{},rest,el('div',{cls:'bt'},fresh1),lists,bar),notes:notes.node,edit:ed.node};
 const go=k=>{for(const v in view)view[v].hidden=v!==k;seg.hidden=k==='edit';for(const b of seg.children)b.setAttribute('aria-pressed',b.dataset.v===k);if(k==='list')paint()};
 const edit=(p,s)=>{go('edit');ed.open(p,s)};
 const tag=p=>[p.draft?'Entwurf':p.own?'Eigenes Projekt':p.hide?'Ausgeblendet':Object.keys(p.over).some(k=>k!=='order')?'Geändert':'',p.sub].filter(Boolean).join(' · ');
 function paint(){const b=backup(),t=tree();rest.hidden=!b||ed.dirty();if(b)rest.replaceChildren(el('p',{},T('Nicht gespeicherte Eingaben:')+' ',el('b',{text:String(b.state.name||T('Ohne Namen')).slice(0,60)})),el('div',{cls:'bt'},btn('Weiterbearbeiten','',()=>resume(b)),btn('Verwerfen','bad',()=>{store('');paint()})));
  lists.replaceChildren(...t.map(c=>{const l=ids[c.id]?.map(i=>c.all.find(p=>p.id===i)).filter(Boolean)||c.all;if(l.length!==c.all.length){delete ids[c.id];l.splice(0,l.length,...c.all)}
   return el('section',{cls:'gp'},el('h3',{text:c.name}),c.hide?el('p',{text:T('Kategorie ist ausgeblendet, Besucher sehen nichts davon.')}):null,l.length?items(l.map(p=>({...p,off:p.draft||p.hide||c.hide})),{tag,open:x=>{const p=c.all.find(p=>p.id===x.id);leave([order]).then(k=>k&&edit({...p}))},move(i,d){const a=l.map(p=>p.id),id=a[i];swap(a,i,i+d);same(a,c.all.map(p=>p.id))?delete ids[c.id]:ids[c.id]=a;paint();refocus(lists,id,d)}}):el('p',{text:T('Noch leer. Besucher sehen die Kategorie erst mit dem ersten Projekt.')}))}));
  bar.hidden=!order.dirty()&&!box.textContent;bar.lastChild.hidden=!order.dirty()}
 /* Gesicherte Eingaben wieder in das Formular holen */
 function resume(b){for(const[id,d]of Array.isArray(b.pics)?b.pics:[])if(E.ID.pic.test(id)&&E.okPic(d))newPic(id,d);const p=tree().flatMap(c=>c.all).find(p=>p.id===b.id);if(!p&&!(b.own&&E.ID.post.test(b.id))){store('');return paint()}
  const s=E.cleanPost(b.state),had=p?.own?[p.img,...p.pics]:[],ok=i=>fresh.has(i)||had.includes(i);edit(p?{...p}:blank(b.id),{...s,btns:(b.state.btns||[]).map(v=>({t:String(v?.t||''),u:String(v?.u||'')})),feats:(b.state.feats||[]).map(v=>({t:String(v?.t||''),x:String(v?.x||'')})),img:ok(s.img)?s.img:'',pics:s.pics.filter(ok),hide:b.state.hide===true})}
 const order={dirty:()=>Object.keys(ids).length>0,drop(){ids={};paint()}};guards.push(ed,order);
 const node=el('div',{},seg,view.list,view.notes,view.edit);go('list');
 return{node,show(){notes.show();if(!view.list.hidden)paint()}}}

/* ---------- Kategorien ---------- */
function catsTab(){let ids=null,x=null,start='';const box=el('p',{cls:'err',role:'alert'}),list=el('div'),err=el('p',{cls:'err',role:'alert'}),head=el('h3',{tabindex:-1}),info=el('p'),name=line(40),color=colors(),hide=el('input',{type:'checkbox'});
 const get=()=>JSON.stringify([name.value.trim(),color.get(),hide.checked]),go=e=>{one.hidden=!e;all.hidden=e;if(!e)paint()},done=()=>{x=null;go(false)};
 const pub=btn('Veröffentlichen','go',null,'submit'),rm=btn('Kategorie löschen','bad',()=>remove()),back=btn('Auf Original zurücksetzen','bad',()=>reset());
 const one=el('form',{novalidate:true,cls:'adf',hidden:true},ibBack(async()=>{if(await leave([form]))done()}),head,info,field('Name',name,{count:true}),color.node,el('label',{cls:'ck'},hide,T('Mit allen Projekten darin ausblenden')),el('div',{cls:'bt end'},rm,back),el('div',{cls:'ab'},err,el('div',{cls:'bt'},pub)));
 const bar=orderBar(box,async b=>{const o={},c=tree();ids.forEach((id,i)=>{if(c.find(k=>k.id===id)?.order!==i*10)o['enziSite/cats/'+id+'/order']=i*10});if(!await ask('Reihenfolge veröffentlichen?',T('Menü und Übersicht zeigen die Kategorien dann in dieser Reihenfolge.'),'Für alle veröffentlichen'))return;if(await write(b,box,'PATCH','',o,'Reihenfolge veröffentlicht.')){ids=null;paint()}},()=>{ids=null;paint()});
 const all=el('div',{},el('div',{cls:'bt'},btn('Neue Kategorie','go',()=>{if(tree().filter(c=>c.own).length>=15)return void(box.textContent=T('Mehr als 15 eigene Kategorien passen nicht ins Menü.'),bar.hidden=false);open({id:'k-'+Date.now().toString(36)+rnd(5),own:true,isNew:true,name:'',color:COLORS[0],all:[]})})),list,bar);
 function paint(){const t=tree(),l=ids&&ids.length===t.length&&ids.every(i=>t.some(c=>c.id===i))?ids.map(i=>t.find(c=>c.id===i)):(ids=null,t);
  list.replaceChildren(items(l.map(c=>({...c,off:c.hide})),{dot:true,tag:c=>[c.hide?'Ausgeblendet':c.own?'Eigene Kategorie':c.mine?'Umbenannt':'',c.all.length?c.all.length+(c.all.length===1?' Projekt':' Projekte'):'Noch leer'].filter(Boolean).join(' · '),open:c=>leave([order]).then(k=>k&&open(c)),move(i,d){const a=l.map(c=>c.id),id=a[i];swap(a,i,i+d);ids=same(a,t.map(c=>c.id))?null:a;paint();refocus(list,id,d)}}));bar.hidden=!ids&&!box.textContent;bar.lastChild.hidden=!ids}
 function open(c){note('');x=c;go(true);bad(err,'');setV(name,c.name);color.set(c.color);color.node.hidden=!c.own;hide.checked=!!c.hide;rm.hidden=!c.own||c.isNew;back.hidden=c.own||!E.data.cats[c.id];head.textContent=c.isNew?T('Neue Kategorie'):c.name;pub.textContent=T(c.isNew?'Veröffentlichen':'Änderungen veröffentlichen');
  info.textContent=T(c.own?'Erscheint im Menü und in der Übersicht, sobald ein Projekt darin steht.':'Eingebaute Kategorie. Ein leerer Name zeigt wieder das Original.');start=get();requestAnimationFrame(()=>{one.closest('.pa').scrollTop=0;head.focus({preventScroll:true})})}
 one.onsubmit=async e=>{e.preventDefault();bad(err,'');const n=name.value.trim(),old=E.data.cats[x.id],b=x.own?null:E.model({...E.data,cats:{}}).find(c=>c.id===x.id);if(x.own&&!n)return bad(err,'Gib der Kategorie einen Namen.',name);if(tree().some(c=>c.id!==x.id&&c.name.toLowerCase()===n.toLowerCase()))return bad(err,'Eine Kategorie mit diesem Namen gibt es schon.',name);
  const o=slim({name:b&&n===b.name?'':n,color:x.own?color.get():'',order:x.isNew?Math.max(-10,...tree().map(c=>c.order))+10:old?.order});if(hide.checked)o.hide=true;
  if(!await ask(x.isNew?'Kategorie veröffentlichen?':'Änderungen veröffentlichen?',fill(o.hide?'„{t}“ und alle Projekte darin sind danach für Besucher nicht zu sehen.':'„{t}“ gilt danach für alle Besucher.',{t:n||b.name}),'Für alle veröffentlichen'))return;
  if(await write(pub,err,'PATCH','',{['enziSite/cats/'+x.id]:Object.keys(o).length?o:null},'Kategorie veröffentlicht.'))done()};
 async function reset(){if(await ask('Auf Original zurücksetzen?',fill('Name, Platz und Sichtbarkeit von „{t}“ sind danach wieder wie am Anfang.',{t:x.name}),'Für alle zurücksetzen',true)&&await write(back,err,'PATCH','',{['enziSite/cats/'+x.id]:null},'Original wiederhergestellt.'))done()}
 /* Projekte ziehen im selben Schreibvorgang um, sonst stünden sie kurz ohne Kategorie da */
 async function remove(){const c=tree().find(c=>c.id===x.id),n=c?.all.length||0,s=n?catPick(tree().filter(c=>c.id!==x.id),''):null;
  if(!await ask('Kategorie löschen?',fill(n?'In „{t}“ '+(n===1?'steht noch ein Projekt. Wohin soll es umziehen?':'stehen noch {n} Projekte. Wohin sollen sie umziehen?'):'„{t}“ wird endgültig gelöscht.',{t:x.name,n}),n?'Umziehen und löschen':'Endgültig löschen',true,s&&el('div',{cls:'f'},el('label',{for:'adqs',text:T('Neue Kategorie')}),Object.assign(s,{id:'adqs'}))))return;
  const o={['enziSite/cats/'+x.id]:null},t=s&&tree().find(k=>k.id===s.value);let pos=last(t);
  for(const p of c?.all||[]){if(p.draft)o['enziDrafts/'+p.id]=pack({...p,cat:t.id,order:pos});else if(p.own){o['enziSite/posts/'+p.id+'/cat']=t.id;o['enziSite/posts/'+p.id+'/order']=pos}else{const{cat,order,...v}=p.over;if(p.b.cat!==t.id)Object.assign(v,{cat:t.id,order:pos});o['enziSite/over/'+p.id]=Object.keys(v).length?v:null}pos+=10}
  if(await write(rm,err,'PATCH','',o,'Kategorie gelöscht.'))done()}
 const form={dirty:()=>!!x&&get()!==start,drop:done},order={dirty:()=>!!ids,drop(){ids=null;paint()}};guards.push(form,order);
 return{node:el('div',{},all,one),show(){if(!all.hidden)paint()}}}

/* ---------- Konten: nur Name und verkürzte Kennung ---------- */
function usersTab(){const nr=el('p',{cls:'nr'}),sub=el('p'),box=el('p',{cls:'err',role:'alert'}),list=el('ul',{cls:'us'}),more=btn('Mehr anzeigen','',()=>draw(100)),again=btn('Neu laden','',()=>show());let all=[],shown=0;
 const draw=n=>{list.append(...all.slice(shown,shown+n).map(u=>el('li',{},el('b',{text:u.name}),el('code',{text:u.id}))));shown+=n;more.hidden=shown>=all.length};
 async function show(){const n=run;bad(box,'');again.disabled=true;sub.textContent=T('Wird geladen');
  try{const d=await E.req('GET','enziUsers',{uid});if(n!==run)return;all=Object.entries(d&&typeof d==='object'?d:{}).map(([k,v])=>({name:typeof v?.name==='string'?v.name.slice(0,24):T('Ohne Namen'),id:k.slice(0,6)+'…'})).sort((a,b)=>a.name.localeCompare(b.name,lang()));
   nr.textContent=all.length.toLocaleString(lang());sub.textContent=T(all.length===1?'Konto mit Spielernamen':'Konten mit Spielernamen');list.replaceChildren();shown=0;draw(100)}
  catch(e){if(n!==run)return;sub.textContent='';box.textContent=say(e);if(e.code==='denied')E.recheck()}finally{again.disabled=false}}
 more.hidden=true;return{node:el('div',{},nr,sub,box,list,el('div',{cls:'bt'},more,again),el('small',{text:T('E-Mail-Adressen und Spielstände sind privat und auch für Admins nicht lesbar.')})),show}}

/* ---------- Dialog ---------- */
function build(){guards=[];D=el('dialog',{id:'adm',cls:'ad-d','data-own':'',lang:'de','aria-labelledby':'admh'});Q=el('dialog',{id:'adq','data-own':'',lang:'de','aria-labelledby':'adqh'});ui={banner:bannerTab(),news:newsTab(),projects:projectsTab(),cats:catsTab(),users:usersTab(),foot:el('p',{role:'status'})};
 const names={banner:'Banner',news:'Neuigkeiten',projects:'Projekte',cats:'Kategorien',users:'Konten'},keys=Object.keys(names),tabs={},pans={};
 for(const k of keys){tabs[k]=el('button',{type:'button',role:'tab',id:'adt-'+k,'aria-controls':'adp-'+k,text:T(names[k])});tabs[k].onclick=()=>pick(k);pans[k]=el('div',{cls:'pa',role:'tabpanel',id:'adp-'+k,'aria-labelledby':'adt-'+k,tabindex:-1},ui[k].node)}
 const pick=k=>{note('');for(const x of keys){const on=x===k;tabs[x].setAttribute('aria-selected',on);tabs[x].tabIndex=on?0:-1;pans[x].hidden=!on}tabs[k].scrollIntoView({block:'nearest',inline:'nearest'});ui.tab=k;if(k==='users')ui.users.show()};ui.pick=pick;
 const bar=el('div',{cls:'tb',role:'tablist','aria-label':T('Admin-Bereich')},...keys.map(k=>tabs[k]));
 bar.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;const k=keys[(keys.indexOf(ui.tab)+d+keys.length)%keys.length];pick(k);tabs[k].focus()};
 const x=el('button',{type:'button',cls:'x','aria-label':T('Schließen')},svg('0 0 16 16','<path d="M3 3l10 10M13 3L3 13"/>'));x.onclick=async()=>{if(await leave())D.close()};D.addEventListener('cancel',e=>{if(e.target===D&&unsaved()){e.preventDefault();x.click()}});
 D.append(el('header',{},el('h2',{id:'admh',tabindex:-1,text:T('Admin-Bereich')}),x),bar,el('div',{style:'display:grid;min-height:0'},...keys.map(k=>pans[k])),el('footer',{},ui.foot));
 /* Klicks bleiben im Dialog, außer auf Links in der Vorschau: die sollen nicht wegführen */
 D.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.pv a'))e.preventDefault()});D.addEventListener('input',e=>{if(e.target.hasAttribute('aria-invalid')){e.target.removeAttribute('aria-invalid');for(const x of e.target.closest('.pa').querySelectorAll('.err'))x.textContent=''}});D.addEventListener('close',()=>{if(peek)return;note('');$('#acct')?.focus()});
 document.body.append(D,Q);for(const k of LIVE)ui[k].show();pick('banner')}
function open(){if(!uid)return;window.EnziCloud?.close?.();if(D&&D.lang!==lang()){D.remove();Q.remove();D=null}if(!D){build();D.lang=lang()}D.showModal();$('#admh').focus();ui.pick(ui.tab);const n=run;load().catch(e=>{if(n===run)note(TXT[e.code]||'Der aktuelle Stand konnte nicht geladen werden.')})}

/* ---------- Abzeichen am Konto-Knopf und im Konto-Dialog, ohne Eingriff in cloud.js ---------- */
const mark=()=>{const h=$('#acd .in .nm');if(!uid||!h||$('#acd .ad-o'))return;h.append(el('span',{cls:'ad-b',text:'Admin'}));const b=el('button',{type:'button',cls:'ad-o','data-own':'',text:T('Admin-Bereich')});b.onclick=open;($('#acd .in .ml')||h).after(b)};
function start(id){if(uid===id)return;stop();uid=id;run++;$('#acct')?.after(el('span',{id:'adb',cls:'ad-b',text:'Admin'}));
 const box=$('#acd .in');if(box){ob=new MutationObserver(mark);ob.observe(box,{childList:true});mark()}}
function stop(){run++;uid='';peek?.();drafts={};ob?.disconnect();ob=null;for(const d of[Q,D])if(d){d.onclose=null;if(d.open)d.close();d.remove()}D=Q=ui=null;for(const e of document.querySelectorAll('#adb,#acd .ad-b,#acd .ad-o'))e.remove()}
window.EnziAdmin={start,stop,open};
})();
