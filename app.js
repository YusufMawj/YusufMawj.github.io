'use strict';
const VERSION='0.4.0',REPO='https://github.com/YusufMawj/YusufMawj.github.io';
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---- storage ---- */
const DEF={theme:'system',lang:'ar',speed:'1',hist:true,autoplay:true,type:'all',source:'archive'};
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('mawj.'+k))??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem('mawj.'+k,JSON.stringify(v))}catch{}}};
let S={...DEF,...store.get('settings',{})};const saveS=()=>store.set('settings',S);
const t=k=>(I18N[S.lang]||I18N.ar)[k]??k;
function applyI18n(){document.documentElement.lang=S.lang;document.documentElement.dir=S.lang==='ar'?'rtl':'ltr';
 const dark=S.theme==='dark'||(S.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=t(e.dataset.i18n));
 document.querySelectorAll('[data-i18n-ph]').forEach(e=>e.placeholder=t(e.dataset.i18nPh));
 document.querySelectorAll('[data-i18n-title]').forEach(e=>e.title=t(e.dataset.i18nTitle));}
/* ---- source adapters (MediaSource interface: search, trending, details) ---- */
const IA='https://archive.org';
const EXT={video:['mp4','webm','ogv','m4v'],audio:['mp3','ogg','oga','m4a','flac','opus','wav']};
const fileUrl=(id,n)=>`${IA}/download/${encodeURIComponent(id)}/${n.split('/').map(encodeURIComponent).join('/')}`;
async function getJSON(u){let r;try{r=await fetch(u)}catch{throw new Error('net')}
 if(r.status===429||r.status===503)throw new Error('rate');if(!r.ok)throw new Error('net');return r.json()}
const sources={
 archive:{name:'Internet Archive',
  async search(q,{type='all',page=1}={}){const mt=type==='video'?'movies':type==='audio'?'audio':'(movies OR audio)';
   const clean=q.replace(/[()"\\:\/\[\]{}^~*?!+\-&|]/g,' ').replace(/\s+/g,' ').trim()||'a';const qq=`(${clean}) AND mediatype:${mt}`;
   return this._q(qq,'',page)},
  async trending(type='all'){const mt=type==='video'?'movies':type==='audio'?'audio':'(movies OR audio)';return this._q(`mediatype:${mt}`,'downloads desc',1)},
  async category(c,type){return this._q(`subject:"${c.replace(/"/g,'')}" AND mediatype:(movies OR audio)`,'downloads desc',1)},
  async _q(q,sort,page){const u=`${IA}/advancedsearch.php?q=${encodeURIComponent(q+' AND -access-restricted-item:true')}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=mediatype&fl[]=downloads&rows=24&page=${page}&output=json`+(sort?`&sort[]=${encodeURIComponent(sort)}`:'');
   const j=await getJSON(u);return j.response.docs.map(d=>({src:'archive',id:d.identifier,title:d.title||d.identifier,by:[].concat(d.creator||[]).join(', '),kind:d.mediatype==='audio'?'audio':'video',thumb:`${IA}/services/img/${encodeURIComponent(d.identifier)}`}))},
  async details(it){const j=await getJSON(`${IA}/metadata/${encodeURIComponent(it.id)}`);const m=j.metadata||{};
   const files=(j.files||[]).filter(f=>f.source!=='metadata'||true).map(f=>({name:f.name,ext:(f.name.split('.').pop()||'').toLowerCase(),size:+f.size||0,format:f.format})).filter(f=>EXT.video.includes(f.ext)||EXT.audio.includes(f.ext));
   const pref=it.kind==='audio'?EXT.audio:EXT.video;files.sort((a,b)=>(pref.includes(b.ext)-pref.includes(a.ext))||(a.size-b.size));
   const streams=files.filter(f=>!/_(thumb|sample)|\.afpk/i.test(f.name)).map(f=>({label:`${f.ext.toUpperCase()} · ${f.size?(f.size/1048576).toFixed(1)+' MB':'?'}`,url:fileUrl(it.id,f.name),audio:EXT.audio.includes(f.ext)}));
   return {...it,title:m.title||it.title,by:[].concat(m.creator||[]).join(', '),license:m.licenseurl||'',desc:[].concat(m.description||[]).join(' ').replace(/<[^>]+>/g,' ').slice(0,400),page:`${IA}/details/${encodeURIComponent(it.id)}`,streams}}},
 direct:{name:'Direct link',
  async details(it){return {...it,streams:[{label:'URL',url:it.id,audio:/\.(mp3|ogg|oga|m4a|flac|opus|wav)(\?|#|$)/i.test(it.id)}],page:it.id}}}};
const cats=['Animation','Documentary','Classical music','Jazz','Education','Science','History','Nature','Podcast','Comedy','Short film','Audiobook'];
function validMediaUrl(u){try{const x=new URL(u);return x.protocol==='https:'||x.protocol==='http:'}catch{return false}}
/* ---- ui helpers ---- */
const view=$('#view');
const errMsg=e=>t(e.message==='rate'?'rate':'neterr');
const isFav=it=>store.get('bookmarks',[]).some(x=>x.id===it.id&&x.src===it.src);
function toggleFav(it){const b=store.get('bookmarks',[]);const k=b.findIndex(x=>x.id===it.id&&x.src===it.src);if(k>=0)b.splice(k,1);else b.unshift({src:it.src,id:it.id,title:it.title,by:it.by,kind:it.kind,thumb:it.thumb});store.set('bookmarks',b);return k<0}
const cardHTML=(it,i,list)=>`<div class="card" data-i="${i}" data-l="${list}"><button type="button" class="fav ${isFav(it)?'on':''}" aria-pressed="${isFav(it)}" aria-label="${esc(t('fav'))}">${isFav(it)?'♥':'♡'}</button><img loading="lazy" decoding="async" width="320" height="200" alt="" src="${esc(it.thumb||'icon.svg')}" onerror="this.src='icon.svg'"><div><div class="t">${esc(it.title)}</div><small>${esc(it.by||sources[it.src]?.name||'')} · ${t(it.kind)}</small></div></div>`;
const lists={};let lid=0;
function grid(items){const id='l'+(lid++);lists[id]=items;return `<div class="grid">${items.map((it,i)=>cardHTML(it,i,id)).join('')}</div>`}
view.addEventListener('click',e=>{const c=e.target.closest('.card');if(c&&e.target.closest('.fav')){const it=lists[c.dataset.l][+c.dataset.i],on=toggleFav(it),b=e.target.closest('.fav');b.classList.toggle('on',on);b.textContent=on?'♥':'♡';b.setAttribute('aria-pressed',on);if(cur&&cur.id===it.id)favBtn();return}if(c){const l=lists[c.dataset.l];queue=l.slice();play(l[+c.dataset.i],+c.dataset.i)}});
/* ---- pages ---- */
async function pageHome(){
 const h=store.get('history',[]);let o=`<h2>${t('recent')}</h2>`+(h.length?grid(h.slice(0,8).map(x=>x.item)):`<p class="muted">${t('noitems')}</p>`);
 const cont=h.filter(x=>x.pos>10).slice(0,4);if(cont.length)o=`<h2>${t('continue')}</h2>`+grid(cont.map(x=>x.item))+o;
 const fv=store.get('bookmarks',[]);if(fv.length)o+=`<h2>${t('favs')}</h2>`+grid(fv.slice(0,8));
 view.innerHTML=o+`<h2>${t('popular')}</h2><div id="pop" class="muted">${t('loading')}</div>`;
 try{const r=await sources.archive.trending(S.type);if(location.hash.length>2)return;$('#pop').outerHTML=grid(r)}catch(e){$('#pop').outerHTML=`<div class="err">${errMsg(e)} <button onclick="route()">↻</button></div>`}}
let curQ='',curType=null,rtok=0;
async function pageSearch(q,type){curQ=q;type=type||S.type;
 if(/^https?:\/\/([^\/]+\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(q)){view.innerHTML=`<div class="err">${t('yt')}</div>`;return}
 if(/^https?:\/\//i.test(q)){if(!validMediaUrl(q)){view.innerHTML=`<div class="err">${t('badurl')}</div>`;return}
  const it={src:'direct',id:q,title:q.split('/').pop()||q,kind:/\.(mp3|ogg|oga|m4a|flac|opus|wav)/i.test(q)?'audio':'video'};queue=[it];return play(it,0)}
 if(S.hist){const sh=store.get('shist',[]).filter(x=>x!==q);sh.unshift(q);store.set('shist',sh.slice(0,30))}
 const chips=['all','video','audio'].map(k=>`<span class="chip ${k===type?'on':''}" onclick="location.hash='#/search/'+encodeURIComponent(curQ)+'/${k}'">${t(k)}</span>`).join('');
 view.innerHTML=`<div class="row">${chips}</div><div id="res" class="muted">${t('loading')}</div>`;
 const my=rtok;try{const r=await sources[S.source].search(q,{type});if(my!==rtok||!$('#res'))return;$('#res').outerHTML=r.length?grid(r):`<p>${t('nores')}</p>`}catch(e){if(my!==rtok||!$('#res'))return;$('#res').outerHTML=`<div class="err">${errMsg(e)} <button onclick="route()">↻</button></div>`}}
async function pageExplore(){view.innerHTML=`<h2>${t('source')}</h2><p>Internet Archive · ${t('video')}/${t('audio')}<br><span class="muted">Direct link (https)</span></p><h2>${t('cats')}</h2><div class="row">${cats.map(c=>`<span class="chip" data-c="${c}">${c}</span>`).join('')}</div><div id="cres"></div>`;
 view.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const my=rtok;$('#cres').innerHTML=`<p class="muted">${t('loading')}</p>`;try{const r=await sources.archive.category(b.dataset.c);if(my!==rtok||!$('#cres'))return;$('#cres').innerHTML=r.length?grid(r):`<p>${t('nores')}</p>`}catch(e){if(my!==rtok||!$('#cres'))return;$('#cres').innerHTML=`<div class="err">${errMsg(e)}</div>`}})}
function listRows(arr,kind){return arr.map((x,i)=>`<div class="li"><span>${esc(x.title)}</span><button data-act="play" data-kind="${kind}" data-i="${i}">${t('play')}</button><button data-act="rm" data-kind="${kind}" data-i="${i}">✕</button></div>`).join('')||`<p class="muted">${t('noitems')}</p>`}
function pageLibrary(){const h=store.get('history',[]).map(x=>x.item),b=store.get('bookmarks',[]),p=store.get('playlists',{}),sh=store.get('shist',[]);
 let o=`<h2>${t('queue')}</h2>${queue.length?listRows(queue,'queue'):`<p class="muted">${t('noitems')}</p>`}`;
 o+=`<h2>${t('bookmarks')}</h2>${listRows(b,'bm')}<h2>${t('history')} <button data-act="clr" data-kind="history">${t('clear')}</button></h2>${listRows(h,'hist')}`;
 o+=`<h2>${t('playlists')}</h2><form id="plf" class="row"><input id="pln" placeholder="${t('plname')}" required><button class="pri">${t('create')}</button></form>`;
 for(const n in p)o+=`<details><summary>${esc(n)} (${p[n].length})</summary>${listRows(p[n],'pl:'+n)}<button data-act="delpl" data-kind="${esc(n)}">${t('remove')}</button></details>`;
 o+=`<h2>${t('searches')} <button data-act="clr" data-kind="shist">${t('clear')}</button></h2><div class="row">${sh.map(s=>`<span class="chip" data-s="${esc(s)}">${esc(s)}</span>`).join('')||`<span class="muted">${t('noitems')}</span>`}</div>`;
 view.innerHTML=o;$('#plf').onsubmit=e=>{e.preventDefault();const p=store.get('playlists',{});p[$('#pln').value.trim()]??=[];store.set('playlists',p);pageLibrary()};
 view.querySelectorAll('[data-s]').forEach(c=>c.onclick=()=>location.hash='#/search/'+encodeURIComponent(c.dataset.s));
 view.querySelectorAll('[data-act]').forEach(btn=>btn.onclick=()=>{const k=btn.dataset.kind,i=+btn.dataset.i,a=btn.dataset.act;
  const get=()=>k==='queue'?queue:k==='bm'?store.get('bookmarks',[]):k==='hist'?store.get('history',[]).map(x=>x.item):store.get('playlists',{})[k.slice(3)];
  if(a==='play'){queue=get().slice();play(queue[i],i)}
  else if(a==='rm'){if(k==='queue')queue.splice(i,1);else if(k==='bm'){const x=store.get('bookmarks',[]);x.splice(i,1);store.set('bookmarks',x)}else if(k==='hist'){const x=store.get('history',[]);x.splice(i,1);store.set('history',x)}else{const x=store.get('playlists',{});x[k.slice(3)].splice(i,1);store.set('playlists',x)}pageLibrary()}
  else if(a==='clr'){store.set(k,[]);pageLibrary()}else if(a==='delpl'){const x=store.get('playlists',{});delete x[k];store.set('playlists',x);pageLibrary()}})}
function pageSettings(){const sel=(id,opts,v)=>`<select id="${id}">${opts.map(([k,l])=>`<option value="${k}" ${k==v?'selected':''}>${l}</option>`).join('')}</select>`;
 view.innerHTML=`<h2>${t('settings')}</h2><table>
 <tr><td>${t('theme')}</td><td>${sel('s_theme',[['system',t('system')],['light',t('light')],['dark',t('dark')]],S.theme)}</td></tr>
 <tr><td>${t('lang')}</td><td>${sel('s_lang',[['ar','العربية'],['en','English']],S.lang)}</td></tr>
 <tr><td>${t('defspeed')}</td><td>${sel('s_speed',['0.5','0.75','1','1.25','1.5','2'].map(x=>[x,x+'x']),S.speed)}</td></tr>
 <tr><td>${t('deftype')}</td><td>${sel('s_type',[['all',t('all')],['video',t('video')],['audio',t('audio')]],S.type)}</td></tr>
 <tr><td>${t('source')}</td><td>${sel('s_source',[['archive','Internet Archive']],S.source)}</td></tr>
 <tr><td>${t('keephist')}</td><td><input type="checkbox" id="s_hist" ${S.hist?'checked':''}></td></tr>
 <tr><td>${t('autoplay')}</td><td><input type="checkbox" id="s_auto" ${S.autoplay?'checked':''}></td></tr></table>
 <div class="row"><button id="exp">${t('export')}</button><label class="chip">${t('import')} <input id="imp" type="file" accept="application/json" hidden></label><button id="rst">${t('reset')}</button></div><p id="msg" class="muted"></p>`;
 const ch=()=>{S={...S,theme:$('#s_theme').value,lang:$('#s_lang').value,speed:$('#s_speed').value,type:$('#s_type').value,source:$('#s_source').value,hist:$('#s_hist').checked,autoplay:$('#s_auto').checked};saveS();applyI18n();pageSettings();$('#msg').textContent=t('saved')};
 view.querySelectorAll('select,input[type=checkbox]').forEach(e=>e.onchange=ch);
 $('#exp').onclick=()=>{const d={};for(const k in localStorage)if(k.startsWith('mawj.'))d[k]=localStorage[k];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download='mawj-backup.json';a.click()};
 $('#imp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());for(const k in d)if(k.startsWith('mawj.'))localStorage[k]=d[k];S={...DEF,...store.get('settings',{})};applyI18n();pageSettings()}catch{$('#msg').textContent='Invalid file'}};
 $('#rst').onclick=()=>{if(confirm(t('confirm'))){Object.keys(localStorage).filter(k=>k.startsWith('mawj.')).forEach(k=>localStorage.removeItem(k));S={...DEF};applyI18n();pageSettings()}}}
let aboutTab='about';
function pageAbout(){const faq=t('faqs').map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('');
 const lic=`<h2>${t('lic_app')}</h2><p>MIT License · © 2026 YusufMawj contributors</p><pre>Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED. IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY.</pre><h2>${t('lic_third')}</h2><p>${t('lic_none')}</p><p>${t('lic_content')}</p>`;
 view.innerHTML=`<div class="about"><img src="icon.svg" width="96" height="96" alt="YusufMawj"><h1>YusufMawj</h1><p>${t('ver')} ${VERSION}</p><p class="muted">${t('tagline')}</p>
 <div class="row" style="justify-content:center"><span class="chip ${aboutTab==='about'?'on':''}" data-tab="about">${t('tab_about')}</span><span class="chip ${aboutTab==='lic'?'on':''}" data-tab="lic">${t('tab_lic')}</span></div></div>`+
 (aboutTab==='about'?`<p>${t('descr')}</p><h2>${t('faq')}</h2>${faq}<h2>${t('contrib')}</h2><p>${t('contribtext')}</p><p><a href="${REPO}" target="_blank" rel="noopener">${t('repo')}</a> · <a href="${REPO}/issues" target="_blank" rel="noopener">Issues</a></p><h2>${t('privacy')}</h2><p>${t('privtext')}</p>`:lic);
 view.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{aboutTab=b.dataset.tab;pageAbout()})}
/* ---- player ---- */
let queue=[],qi=0,cur=null,el=null;const P=$('#player');
function perr(m,retry){const e=$('#perr');e.hidden=!m;e.textContent=m||'';if(m&&retry){const b=document.createElement('button');b.type='button';b.textContent=t('retry');b.onclick=retry;e.append(' ',b)}}
let ptok=0,retries=0;
async function play(it,i=0){const my=++ptok;retries=0;qi=i;P.hidden=false;P.classList.remove('mini');perr();$('#ptitle').textContent=it.title;$('#pmedia').innerHTML=`<p class="muted">${t('loading')}</p>`;
 let det;try{det=await sources[it.src].details(it)}catch(e){if(my!==ptok)return;$('#pmedia').innerHTML='';return perr(errMsg(e),()=>play(it,i))}
 if(my!==ptok)return;cur=det;
 if(!cur.streams.length){$('#pmedia').innerHTML='';return perr(t('nostream'))}
 $('#pfile').innerHTML=cur.streams.map((s,k)=>`<option value="${k}">${esc(s.label)}</option>`).join('');load(0);
 const lic=cur.license?`<a href="${esc(cur.license)}" target="_blank" rel="noopener">${t('license')}</a>`:`${t('license')}: ${t('unknown')}`;
 $('#pmedia').insertAdjacentHTML('beforeend',`<small class="muted">${esc(cur.by?t('by')+' '+cur.by+' · ':'')}${lic} · <a href="${esc(cur.page)}" target="_blank" rel="noopener">${esc(sources[cur.src].name)}</a></small>`);
 if(S.hist){const h0=store.get('history',[]),pv=h0.find(x=>x.item.id===it.id&&x.item.src===it.src),h=h0.filter(x=>x!==pv);h.unshift({item:{src:it.src,id:it.id,title:cur.title,by:cur.by,kind:it.kind,thumb:it.thumb},pos:pv?pv.pos:0});store.set('history',h.slice(0,100))}
 if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:cur.title,artist:cur.by||'YusufMawj',artwork:it.thumb?[{src:it.thumb}]:[]});
  navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}}
function load(k,startAt){const s=cur.streams[k];const old=$('#pmedia small');const e=document.createElement(s.audio?'audio':'video');e.controls=true;e.playsInline=true;e.setAttribute('playsinline','');e.setAttribute('webkit-playsinline','');e.setAttribute('x-webkit-airplay','allow');e.preload='metadata';e.src=s.url;
 const hist=store.get('history',[]);const hh=hist.find(x=>x.item.id===cur.id&&x.item.src===cur.src);if(startAt==null&&hh&&hh.pos>10)e.addEventListener('loadedmetadata',()=>{if(!e.duration||hh.pos<e.duration-5)e.currentTime=hh.pos},{once:true});
 e.playbackRate=+S.speed;e.loop=$('#ploop').classList.contains('pri');
 e.onerror=()=>{const pos=e.currentTime||0;if(retries<3&&navigator.onLine!==false&&e.error&&e.error.code===2){retries++;perr(t('reconnect'));setTimeout(()=>{if(el===e){load(k,pos)}},1500*retries)}else perr(e.error&&e.error.code===2?t('neterr'):t('unsupported'),e.error&&e.error.code===2?()=>{retries=0;load(k,pos)}:null)};e.onplaying=()=>{perr();retries=0;P.classList.remove('buf');plabel()};e.onwaiting=()=>P.classList.add('buf');e.oncanplay=()=>P.classList.remove('buf');e.onpause=plabel;e.onplay=plabel;e.onended=()=>{if(!e.loop)step(1)};
 let last=0;e.ontimeupdate=()=>{if(S.hist&&e.currentTime-last>5){last=e.currentTime;const h=store.get('history',[]);const x=h.find(x=>x.item.id===cur.id&&x.item.src===cur.src);if(x){x.pos=e.currentTime;store.set('history',h)}}};
 $('#pmedia').innerHTML='';if(!s.audio&&false){}if(s.audio&&cur.thumb){const im=new Image();im.src=cur.thumb;im.alt='';$('#pmedia').append(im)}$('#pmedia').append(e);if(old)$('#pmedia').append(old);
 el=e;if('mediaSession' in navigator){const ms=navigator.mediaSession,h=(n,f)=>{try{ms.setActionHandler(n,f)}catch{}};
  h('play',()=>e.play());h('pause',()=>e.pause());h('seekbackward',d=>{e.currentTime=Math.max(0,e.currentTime-((d&&d.seekOffset)||10))});h('seekforward',d=>{e.currentTime=Math.min(e.duration||1e9,e.currentTime+((d&&d.seekOffset)||10))});
  h('seekto',d=>{if(d&&d.seekTime!=null)e.currentTime=d.seekTime});e.addEventListener('play',()=>{ms.playbackState='playing'});e.addEventListener('pause',()=>{ms.playbackState='paused'})}
 $('#pspeed').value=S.speed;if(S.autoplay)e.play().catch(()=>{});favBtn();$('#ppip').hidden=!(!s.audio&&((document.pictureInPictureEnabled&&e.requestPictureInPicture)||(e.webkitSupportsPresentationMode&&e.webkitSupportsPresentationMode('picture-in-picture'))));plabel()}
function step(d){const n=qi+d;if(n<0||n>=queue.length)return;play(queue[n],n)}
$('#pfile').onchange=e=>{const t0=el?el.currentTime:0;load(+e.target.value,t0);el.addEventListener('loadedmetadata',()=>{el.currentTime=t0},{once:true})};
$('#pspeed').onchange=e=>{if(el)el.playbackRate=+e.target.value};
$('#ploop').onclick=e=>{e.target.classList.toggle('pri');if(el)el.loop=e.target.classList.contains('pri')};
$('#pnext').onclick=()=>step(1);$('#pprev').onclick=()=>step(-1);
$('#pmini').onclick=()=>{P.classList.toggle('mini');miniUI()};
$('#pclose').onclick=()=>{if(el)el.pause();$('#pmedia').innerHTML='';P.hidden=true;P.classList.remove('mini','buf');el=null;ptok++;if('mediaSession' in navigator)navigator.mediaSession.metadata=null};
$('#ppip').onclick=async()=>{try{if(!el||el.tagName!=='VIDEO')throw 0;
 if(document.pictureInPictureEnabled&&el.requestPictureInPicture){document.pictureInPictureElement?await document.exitPictureInPicture():await el.requestPictureInPicture()}
 else if(el.webkitSupportsPresentationMode&&el.webkitSupportsPresentationMode('picture-in-picture')){el.webkitSetPresentationMode(el.webkitPresentationMode==='picture-in-picture'?'inline':'picture-in-picture')}
 else throw 0}catch{perr(t('pipna'))}};
const slim=()=>({src:cur.src,id:cur.id,title:cur.title,by:cur.by,kind:cur.kind,thumb:cur.thumb});
$('#pbm').onclick=()=>{if(!cur)return;const b=store.get('bookmarks',[]);if(!b.some(x=>x.id===cur.id))b.unshift(slim());store.set('bookmarks',b);perr();$('#pbm').textContent=t('saved')+' ✓';setTimeout(()=>$('#pbm').textContent=t('bookmark'),1500)};
$('#pq').onclick=()=>{if(!cur)return;const p=store.get('playlists',{});const n=Object.keys(p);if(!n.length){perr(S.lang==='ar'?'أنشئ قائمة أولًا من المكتبة.':'Create a playlist in Library first.');return}
 const name=prompt(n.join(' / '),n[0]);if(name&&p[name]){p[name].push(slim());store.set('playlists',p);$('#pq').textContent=t('added')+' ✓';setTimeout(()=>$('#pq').textContent=t('addq'),1500)}};
/* ---- contact (links copied from https://linktr.ee/yusufezzat, none invented). Icons: Simple Icons (CC0 files; brands belong to their owners) ---- */
const ICONS={"whatsapp": "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z", "gmail": "M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z", "instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077", "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z", "youtube": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z", "tiktok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z", "x": "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z", "threads": "M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z", "snapchat": "M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.299 4.847l-.003.06c-.012.18-.022.345-.03.51.075.045.203.09.401.09.3-.016.659-.12 1.033-.301.165-.088.344-.104.464-.104.182 0 .359.029.509.09.45.149.734.479.734.838.015.449-.39.839-1.213 1.168-.089.029-.209.075-.344.119-.45.135-1.139.36-1.333.81-.09.224-.061.524.12.868l.015.015c.06.136 1.526 3.475 4.791 4.014.255.044.435.27.42.509 0 .075-.015.149-.045.225-.24.569-1.273.988-3.146 1.271-.059.091-.12.375-.164.57-.029.179-.074.36-.134.553-.076.271-.27.405-.555.405h-.03c-.135 0-.313-.031-.538-.074-.36-.075-.765-.135-1.273-.135-.3 0-.599.015-.913.074-.6.104-1.123.464-1.723.884-.853.599-1.826 1.288-3.294 1.288-.06 0-.119-.015-.18-.015h-.149c-1.468 0-2.427-.675-3.279-1.288-.599-.42-1.107-.779-1.707-.884-.314-.045-.629-.074-.928-.074-.54 0-.958.089-1.272.149-.211.043-.391.074-.54.074-.374 0-.523-.224-.583-.42-.061-.192-.09-.389-.135-.567-.046-.181-.105-.494-.166-.57-1.918-.222-2.95-.642-3.189-1.226-.031-.063-.052-.15-.055-.225-.015-.243.165-.465.42-.509 3.264-.54 4.73-3.879 4.791-4.02l.016-.029c.18-.345.224-.645.119-.869-.195-.434-.884-.658-1.332-.809-.121-.029-.24-.074-.346-.119-1.107-.435-1.257-.93-1.197-1.273.09-.479.674-.793 1.168-.793.146 0 .27.029.383.074.42.194.789.3 1.104.3.234 0 .384-.06.465-.105l-.046-.569c-.098-1.626-.225-3.651.307-4.837C7.392 1.077 10.739.807 11.727.807l.419-.015h.06z"};
const WA_TXT={ar:'مرحبًا مهندس يوسف، أتواصل معك من موقعك YusufMawj.',en:'Hello Yusuf, I am contacting you from your YusufMawj site.'};
const MAIL_SUB={ar:'تواصل من موقع YusufMawj',en:'Contact from the YusufMawj site'};
const CONTACTS=[
['WhatsApp','whatsapp','https://api.whatsapp.com/send?phone=201020173243','#25D366',1],
['Email','gmail','mailto:yusuffezzat.g@gmail.com','#EA4335',1],
['Instagram','instagram','https://instagram.com/Yusuffezzat.g','#E1306C'],
['Facebook','facebook','https://www.facebook.com/share/1B9RWwNfaY/','#1877F2'],
['YouTube','youtube','https://youtube.com/@yusuffezzat.g?si=JspReiquLagtZkw-','#FF0000'],
['TikTok','tiktok','https://tiktok.com/@yusuffezzat.g','#00b8c4'],
['X','x','https://x.com/yusuffezzat_g','#8899a6'],
['Threads','threads','https://www.threads.com/yusuffezzat.g','#999999'],
['Snapchat','snapchat','https://www.snapchat.com/add/yusufezzat.g?share_id=2BWuLem9ReE&locale=ar-AA','#e6c800']];
const svg=(k,c)=>`<svg class="cic" viewBox="0 0 24 24" width="32" height="32" fill="${c}" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
function cHref(c){const l=S.lang==='en'?'en':'ar';
 if(c[0]==='WhatsApp')return c[2]+'&text='+encodeURIComponent(WA_TXT[l]);
 if(c[0]==='Email')return c[2]+'?subject='+encodeURIComponent(MAIL_SUB[l])+'&body='+encodeURIComponent(WA_TXT[l]);
 return c[2]}
const cAttr=h=>h.startsWith('http')?'target="_blank" rel="noopener noreferrer"':'';
function quickMenu(){const m=document.createElement('div');m.className='qm';m.innerHTML=`<div class="qmbox" role="dialog" aria-label="${esc(t('cmenu'))}"><b>${t('cmenu')}</b>`+
 CONTACTS.slice(0,2).map(c=>`<a class="qmi" href="${esc(cHref(c))}" ${cAttr(c[2])}>${svg(c[1],c[3])}<span>${esc(c[0])}</span></a>`).join('')+`<button class="qmx">${t('close')}</button></div>`;
 m.onclick=e=>{if(e.target===m||e.target.classList.contains('qmx'))m.remove()};document.body.appendChild(m)}
function pageContact(){view.innerHTML=`<div class="about"><h1>${t('ctitle')}</h1><p class="muted">${t('csub')}</p><button class="cme" id="cme">${t('cme')}</button></div><div class="cgrid">`+
 CONTACTS.map((c,i)=>`<div class="ccard" style="border-color:${c[3]}"><a href="${esc(cHref(c))}" ${cAttr(c[2])}>${svg(c[1],c[3])}<b>${esc(c[0])}</b></a><button data-ci="${i}">${t('ccopy')}</button></div>`).join('')+
 `</div><footer class="cfoot muted"><p>${t('csrc')}</p><p>© 2026 Yusuf Ezzat · YusufMawj</p></footer>`;
 $('#cme').onclick=quickMenu;
 view.querySelectorAll('[data-ci]').forEach(b=>b.onclick=async()=>{const u=CONTACTS[b.dataset.ci][2].replace(/^mailto:/,'');try{await navigator.clipboard.writeText(u);b.textContent=t('ccopied')}catch{prompt('',u)}setTimeout(()=>b.textContent=t('ccopy'),1500)})}
/* ---- router ---- */
function route(){rtok++;if(!P.hidden&&el&&!P.classList.contains('mini'))P.classList.add('mini');miniUI();const raw=location.hash.slice(1)||'/';const dc=x=>{try{return decodeURIComponent(x)}catch{return x}};const [,p,a0,b0]=raw.split('/');const a=a0&&dc(a0),b=b0&&dc(b0),h=dc(raw);
 document.querySelectorAll('.tabs a').forEach(x=>{const on=x.getAttribute('href')==='#'+(h.startsWith('/search')?'/':h);x.classList.toggle('on',on);if(on)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});
 ({'':pageHome,contact:pageContact,explore:pageExplore,library:pageLibrary,settings:pageSettings,about:pageAbout,search:()=>pageSearch(a,b)}[p||'']||pageHome)();}
$('#searchForm').onsubmit=e=>{e.preventDefault();const q=$('#q').value.trim();if(q)location.hash='#/search/'+encodeURIComponent(q)};
$('#q').oninput=async e=>{const v=e.target.value.toLowerCase();$('#sugg').innerHTML=store.get('shist',[]).filter(x=>x.toLowerCase().includes(v)).slice(0,6).map(x=>`<option value="${esc(x)}">`).join('')};
addEventListener('hashchange',route);applyI18n();route();
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='127.0.0.1'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
/* iOS Safari: one dismissible hint on how to install (hidden once installed / in standalone mode) */
(()=>{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(!ios||navigator.standalone||matchMedia('(display-mode:standalone)').matches||store.get('iosHint',false))return;
 const b=document.createElement('div');b.className='iosbar';b.innerHTML=`<span>${t('iosinstall')}</span><button class="pri" type="button">${t('iosok')}</button>`;
 b.querySelector('button').onclick=()=>{store.set('iosHint',true);b.remove()};document.querySelector('.top').after(b)})();

/* ---- V2 (v0.4.0): favorites, mini-player controls, keyboard, gestures, layout ---- */
Object.assign(I18N.ar,{fav:'مفضلة',favs:'المفضلة',unfav:'إزالة من المفضلة',retry:'إعادة المحاولة',reconnect:'انقطع الاتصال، جارٍ إعادة المحاولة…',play:I18N.ar.play||'تشغيل',pause:'إيقاف مؤقت',expand:'تكبير',buffering:'جارٍ التحميل…',pip_unsupported:'غير مدعوم'});
Object.assign(I18N.en,{fav:'Favorite',favs:'Favorites',unfav:'Remove from favorites',retry:'Retry',reconnect:'Connection lost, retrying…',pause:'Pause',expand:'Expand',buffering:'Buffering…'});
function favBtn(){const b=$('#pfav');if(!cur){return}const on=isFav(cur);b.textContent=on?'♥':'♡';b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.title=on?t('unfav'):t('fav')}
$('#pfav').onclick=()=>{if(!cur)return;toggleFav(cur);favBtn();if(location.hash==='#/library'||location.hash==='#/'||location.hash==='')route0()};
function route0(){const y=scrollY;const m=P.classList.contains('mini');route();if(!m)P.classList.remove('mini');miniUI();scrollTo(0,y)}
function plabel(){const b=$('#pplay');if(!b)return;const playing=el&&!el.paused&&!el.ended;b.textContent=playing?'⏸':'▶';b.title=b.ariaLabel=playing?t('pause'):t('play')}
function miniUI(){const m=P.classList.contains('mini'),b=$('#pmini');b.textContent=m?'▴':'▾';b.title=b.ariaLabel=m?t('expand'):t('minimize')}
$('#pplay').onclick=()=>{if(!el)return;el.paused?el.play().catch(()=>{}):el.pause()};
$('#pmedia').addEventListener('click',()=>{if(P.classList.contains('mini')){P.classList.remove('mini');miniUI()}},true);
if('ResizeObserver' in window)new ResizeObserver(()=>document.body.style.setProperty('--ph',P.hidden?'0px':P.offsetHeight+'px')).observe(P);
new MutationObserver(()=>document.body.style.setProperty('--ph',P.hidden?'0px':P.offsetHeight+'px')).observe(P,{attributes:true,attributeFilter:['hidden','class']});
addEventListener('online',()=>{if(el&&el.error){retries=0;const pos=el.currentTime||0,k=+$('#pfile').value||0;load(k,pos)}});
addEventListener('keydown',e=>{if(!el||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg.closest&&tg.closest('input,select,textarea,button,a,summary,[contenteditable]'))return;
 const k=e.key;let h=true;
 if(k===' '||k==='k')el.paused?el.play().catch(()=>{}):el.pause();
 else if(k==='ArrowLeft')el.currentTime=Math.max(0,el.currentTime-(e.shiftKey?10:5));
 else if(k==='ArrowRight')el.currentTime=Math.min(el.duration||1e9,el.currentTime+(e.shiftKey?10:5));
 else if(k==='ArrowUp')el.volume=Math.min(1,el.volume+.1);
 else if(k==='ArrowDown')el.volume=Math.max(0,el.volume-.1);
 else if(k==='m')el.muted=!el.muted;
 else if(k==='f'&&el.tagName==='VIDEO'){document.fullscreenElement?document.exitFullscreen():(el.requestFullscreen||el.webkitEnterFullscreen||(()=>{})).call(el)}
 else if(k==='Escape'&&!document.fullscreenElement&&!P.classList.contains('mini')){P.classList.add('mini');miniUI()}
 else h=false;if(h)e.preventDefault()});
/* double-tap / double-click on the left or right third of the video seeks 10 s (the control bar area is left to the native UI) */
$('#pmedia').addEventListener('dblclick',e=>{const v=e.target;if(!el||v!==el||v.tagName!=='VIDEO')return;const r=v.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(y>.8)return;
 if(x<.33){e.preventDefault();v.currentTime=Math.max(0,v.currentTime-10)}else if(x>.67){e.preventDefault();v.currentTime=Math.min(v.duration||1e9,v.currentTime+10)}});
applyI18n();miniUI();plabel();
