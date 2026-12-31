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
let uid='',D,Q,ob,ui,run=0;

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
function ask(title,text,yes,danger){return new Promise(done=>{const h=el('h2',{id:'adqh',text:T(title)});
 Q.replaceChildren(h,el('p',{text}),el('div',{cls:'bt'},btn(yes,'go '+(danger?'bad':''),()=>{done(true);Q.close()}),btn('Abbrechen','',()=>Q.close())));
 Q.onclose=()=>done(false);Q.showModal();Q.querySelectorAll('button')[danger?1:0].focus()})}
/* Schreiben, danach frisch lesen: angezeigt wird, was wirklich in der Datenbank steht */
async function write(b,box,method,path,body,msg){const n=run,id=uid;bad(box,'');note('');b.disabled=true;b.setAttribute('aria-busy','true');
 try{await E.req(method,'enziSite/'+path,{uid:id,body});if(n!==run)return false;await load();if(n!==run)return false;note(msg);return true}
 catch(e){if(n!==run)return false;box.textContent=say(e);if(e.code==='denied')E.recheck();return false}
 finally{b.disabled=false;b.removeAttribute('aria-busy')}}
async function load(){const n=run,d=await E.req('GET','enziSite',{ms:10000});if(n!==run)return;E.apply(d);for(const k of['banner','news','projects'])ui[k].show()}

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

/* ---------- Projekte: Liste kommt aus der Seite selbst ---------- */
function projectsTab(){const box=el('p',{cls:'err',role:'alert'}),list=el('ul',{cls:'pr'}),rows=[];
 for(const a of document.querySelectorAll('#ovl .gr a[href^="#"]')){const id=a.getAttribute('href').slice(1),name=a.querySelector('b')?.textContent||id;if(rows.some(r=>r.id===id))continue;
  const play=[...document.querySelectorAll('[data-p] [data-play]')].some(b=>b.closest('[data-p]').dataset.p===id),nt=el('input',{type:'text',maxlength:40,placeholder:T('Hinweis, z. B. Wartung'),'aria-label':T('Hinweis')+': '+name}),ck=play?el('input',{type:'checkbox','aria-label':T('Spielen sperren')+': '+name}):null;
  rows.push({id,name,nt,ck});list.append(el('li',{},el('b',{text:name}),nt,ck?el('label',{cls:'ck'},ck,T('Gesperrt')):el('i')))}
 const val=r=>({note:r.nt.value.trim(),lock:!!r.ck?.checked}),old=r=>E.data.projects[r.id]||{note:'',lock:false},diff=()=>rows.filter(r=>{const a=val(r),b=old(r);return a.note!==b.note||a.lock!==b.lock});
 let base='';const snap=()=>JSON.stringify(E.data.projects);
 const go=btn('Änderungen veröffentlichen','go',async()=>{const ch=diff();if(!ch.length)return;
  if(!await ask('Änderungen veröffentlichen?',fill('Betrifft: {p}. Gesperrte Spiele lassen sich auf der Seite nicht mehr starten.',{p:ch.map(r=>r.name).join(', ')}),'Für alle veröffentlichen'))return;
  /* PATCH nur mit den geänderten Projekten, alle anderen bleiben unberührt */
  const o={};for(const r of ch){const v=val(r);o[r.id]=v.note||v.lock?{...(v.note?{note:v.note}:{}),...(v.lock?{lock:true}:{})}:null}
  if(await write(go,box,'PATCH','projects',o,'Änderungen veröffentlicht.')){base='';show()}});
 const upd=()=>go.disabled=!diff().length;list.addEventListener('input',upd);
 const show=()=>{const s=snap();if(s!==base){base=s;for(const r of rows){const o=old(r);r.nt.value=o.note;if(r.ck)r.ck.checked=o.lock}}upd()};
 return{node:el('div',{},el('p',{style:'margin:0',text:T('Ein Hinweis erscheint auf der Übersicht und der Projektseite. „Gesperrt“ schaltet den Spielen-Knopf ab.')}),list,el('div',{style:'height:16px'}),box,el('div',{cls:'bt',style:'margin-top:4px'},go)),show}}

/* ---------- Konten: nur Name und verkürzte Kennung ---------- */
function usersTab(){const nr=el('p',{cls:'nr'}),sub=el('p'),box=el('p',{cls:'err',role:'alert'}),list=el('ul',{cls:'us'}),more=btn('Mehr anzeigen','',()=>draw(100)),again=btn('Neu laden','',()=>show());let all=[],shown=0;
 const draw=n=>{list.append(...all.slice(shown,shown+n).map(u=>el('li',{},el('b',{text:u.name}),el('code',{text:u.id}))));shown+=n;more.hidden=shown>=all.length};
 async function show(){const n=run;bad(box,'');again.disabled=true;sub.textContent=T('Wird geladen');
  try{const d=await E.req('GET','enziUsers',{uid});if(n!==run)return;all=Object.entries(d&&typeof d==='object'?d:{}).map(([k,v])=>({name:typeof v?.name==='string'?v.name.slice(0,24):T('Ohne Namen'),id:k.slice(0,6)+'…'})).sort((a,b)=>a.name.localeCompare(b.name,lang()));
   nr.textContent=all.length.toLocaleString(lang());sub.textContent=T(all.length===1?'Konto mit Spielernamen':'Konten mit Spielernamen');list.replaceChildren();shown=0;draw(100)}
  catch(e){if(n!==run)return;sub.textContent='';box.textContent=say(e);if(e.code==='denied')E.recheck()}finally{again.disabled=false}}
 more.hidden=true;return{node:el('div',{},nr,sub,box,list,el('div',{cls:'bt'},more,again),el('small',{text:T('E-Mail-Adressen und Spielstände sind privat und auch für Admins nicht lesbar.')})),show}}

/* ---------- Dialog ---------- */
function build(){D=el('dialog',{id:'adm','data-own':'',lang:'de','aria-labelledby':'admh'});Q=el('dialog',{id:'adq','data-own':'',lang:'de','aria-labelledby':'adqh'});ui={banner:bannerTab(),news:newsTab(),projects:projectsTab(),users:usersTab(),foot:el('p',{role:'status'})};
 const names={banner:'Banner',news:'Neuigkeiten',projects:'Projekte',users:'Konten'},keys=Object.keys(names),tabs={},pans={};
 for(const k of keys){tabs[k]=el('button',{type:'button',role:'tab',id:'adt-'+k,'aria-controls':'adp-'+k,text:T(names[k])});tabs[k].onclick=()=>pick(k);pans[k]=el('div',{cls:'pa',role:'tabpanel',id:'adp-'+k,'aria-labelledby':'adt-'+k,tabindex:-1},ui[k].node)}
 const pick=k=>{note('');for(const x of keys){const on=x===k;tabs[x].setAttribute('aria-selected',on);tabs[x].tabIndex=on?0:-1;pans[x].hidden=!on}tabs[k].scrollIntoView({block:'nearest',inline:'nearest'});ui.tab=k;if(k==='users')ui.users.show()};ui.pick=pick;
 const bar=el('div',{cls:'tb',role:'tablist','aria-label':T('Admin-Bereich')},...keys.map(k=>tabs[k]));
 bar.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;const k=keys[(keys.indexOf(ui.tab)+d+keys.length)%keys.length];pick(k);tabs[k].focus()};
 const x=el('button',{type:'button',cls:'x','aria-label':T('Schließen')},svg('0 0 16 16','<path d="M3 3l10 10M13 3L3 13"/>'));x.onclick=()=>D.close();
 D.append(el('header',{},el('h2',{id:'admh',tabindex:-1,text:T('Admin-Bereich')}),x),bar,el('div',{style:'display:grid;min-height:0'},...keys.map(k=>pans[k])),el('footer',{},ui.foot));
 /* Klicks bleiben im Dialog, außer auf Links in der Vorschau: die sollen nicht wegführen */
 D.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.pv a'))e.preventDefault()});D.addEventListener('input',e=>{if(e.target.hasAttribute('aria-invalid')){e.target.removeAttribute('aria-invalid');const x=e.target.closest('.pa').querySelector('.err');if(x)x.textContent=''}});D.addEventListener('close',()=>{note('');$('#acct')?.focus()});
 document.body.append(D,Q);for(const k of['banner','news','projects'])ui[k].show();pick('banner')}
function open(){if(!uid)return;window.EnziCloud?.close?.();if(D&&D.lang!==lang()){D.remove();Q.remove();D=null}if(!D){build();D.lang=lang()}D.showModal();$('#admh').focus();ui.pick(ui.tab);const n=run;load().catch(e=>{if(n===run)note(TXT[e.code]||'Der aktuelle Stand konnte nicht geladen werden.')})}

/* ---------- Abzeichen am Konto-Knopf und im Konto-Dialog, ohne Eingriff in cloud.js ---------- */
const mark=()=>{const h=$('#acd .in .nm');if(!uid||!h||$('#acd .ad-o'))return;h.append(el('span',{cls:'ad-b',text:'Admin'}));const b=el('button',{type:'button',cls:'ad-o','data-own':'',text:T('Admin-Bereich')});b.onclick=open;($('#acd .in .ml')||h).after(b)};
function start(id){if(uid===id)return;stop();uid=id;run++;$('#acct')?.after(el('span',{id:'adb',cls:'ad-b',text:'Admin'}));
 const box=$('#acd .in');if(box){ob=new MutationObserver(mark);ob.observe(box,{childList:true});mark()}}
function stop(){run++;uid='';ob?.disconnect();ob=null;for(const d of[Q,D])if(d){d.onclose=null;if(d.open)d.close();d.remove()}D=Q=ui=null;for(const e of document.querySelectorAll('#adb,#acd .ad-b,#acd .ad-o'))e.remove()}
window.EnziAdmin={start,stop,open};
})();
