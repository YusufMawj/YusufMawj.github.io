'use strict';
const VERSION='0.2.0',REPO='https://github.com/YusufMawj/YusufMawj.github.io';
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---- storage ---- */
const DEF={theme:'system',lang:'ar',speed:'1',hist:true,autoplay:true,type:'all',source:'archive'};
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('mawj.'+k))??d}catch{return d}},set:(k,v)=>localStorage.setItem('mawj.'+k,JSON.stringify(v))};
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
const cardHTML=(it,i,list)=>`<div class="card" data-i="${i}" data-l="${list}"><img loading="lazy" alt="" src="${esc(it.thumb||'icon.svg')}" onerror="this.src='icon.svg'"><div><div class="t">${esc(it.title)}</div><small>${esc(it.by||sources[it.src]?.name||'')} · ${t(it.kind)}</small></div></div>`;
const lists={};let lid=0;
function grid(items){const id='l'+(lid++);lists[id]=items;return `<div class="grid">${items.map((it,i)=>cardHTML(it,i,id)).join('')}</div>`}
view.addEventListener('click',e=>{const c=e.target.closest('.card');if(c){const l=lists[c.dataset.l];queue=l.slice();play(l[+c.dataset.i],+c.dataset.i)}});
/* ---- pages ---- */
async function pageHome(){
 const h=store.get('history',[]);let o=`<h2>${t('recent')}</h2>`+(h.length?grid(h.slice(0,8).map(x=>x.item)):`<p class="muted">${t('noitems')}</p>`);
 const cont=h.filter(x=>x.pos>10).slice(0,4);if(cont.length)o=`<h2>${t('continue')}</h2>`+grid(cont.map(x=>x.item))+o;
 view.innerHTML=o+`<h2>${t('popular')}</h2><div id="pop" class="muted">${t('loading')}</div>`;
 try{const r=await sources.archive.trending(S.type);if(location.hash.length>2)return;$('#pop').outerHTML=grid(r)}catch(e){$('#pop').outerHTML=`<div class="err">${errMsg(e)} <button onclick="route()">↻</button></div>`}}
let curQ='',curType=null;
async function pageSearch(q,type){curQ=q;type=type||S.type;
 if(/^https?:\/\/([^\/]+\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(q)){view.innerHTML=`<div class="err">${t('yt')}</div>`;return}
 if(/^https?:\/\//i.test(q)){if(!validMediaUrl(q)){view.innerHTML=`<div class="err">${t('badurl')}</div>`;return}
  const it={src:'direct',id:q,title:q.split('/').pop()||q,kind:/\.(mp3|ogg|oga|m4a|flac|opus|wav)/i.test(q)?'audio':'video'};queue=[it];return play(it,0)}
 if(S.hist){const sh=store.get('shist',[]).filter(x=>x!==q);sh.unshift(q);store.set('shist',sh.slice(0,30))}
 const chips=['all','video','audio'].map(k=>`<span class="chip ${k===type?'on':''}" onclick="location.hash='#/search/'+encodeURIComponent(curQ)+'/${k}'">${t(k)}</span>`).join('');
 view.innerHTML=`<div class="row">${chips}</div><div id="res" class="muted">${t('loading')}</div>`;
 try{const r=await sources[S.source].search(q,{type});$('#res').outerHTML=r.length?grid(r):`<p>${t('nores')}</p>`}catch(e){$('#res').outerHTML=`<div class="err">${errMsg(e)}</div>`}}
async function pageExplore(){view.innerHTML=`<h2>${t('source')}</h2><p>Internet Archive · ${t('video')}/${t('audio')}<br><span class="muted">Direct link (https)</span></p><h2>${t('cats')}</h2><div class="row">${cats.map(c=>`<span class="chip" data-c="${c}">${c}</span>`).join('')}</div><div id="cres"></div>`;
 view.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{$('#cres').innerHTML=`<p class="muted">${t('loading')}</p>`;try{const r=await sources.archive.category(b.dataset.c);$('#cres').innerHTML=r.length?grid(r):`<p>${t('nores')}</p>`}catch(e){$('#cres').innerHTML=`<div class="err">${errMsg(e)}</div>`}})}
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
function perr(m){const e=$('#perr');e.hidden=!m;e.textContent=m||''}
async function play(it,i=0){qi=i;P.hidden=false;P.classList.remove('mini');perr();$('#ptitle').textContent=it.title;$('#pmedia').innerHTML=`<p class="muted">${t('loading')}</p>`;
 try{cur=await sources[it.src].details(it)}catch(e){$('#pmedia').innerHTML='';return perr(errMsg(e))}
 if(!cur.streams.length){$('#pmedia').innerHTML='';return perr(t('nostream'))}
 $('#pfile').innerHTML=cur.streams.map((s,k)=>`<option value="${k}">${esc(s.label)}</option>`).join('');load(0,0);
 const lic=cur.license?`<a href="${esc(cur.license)}" target="_blank" rel="noopener">${t('license')}</a>`:`${t('license')}: ${t('unknown')}`;
 $('#pmedia').insertAdjacentHTML('beforeend',`<small class="muted">${esc(cur.by?t('by')+' '+cur.by+' · ':'')}${lic} · <a href="${esc(cur.page)}" target="_blank" rel="noopener">${esc(sources[cur.src].name)}</a></small>`);
 if(S.hist){const h=store.get('history',[]).filter(x=>!(x.item.id===it.id&&x.item.src===it.src));h.unshift({item:{src:it.src,id:it.id,title:cur.title,by:cur.by,kind:it.kind,thumb:it.thumb},pos:0});store.set('history',h.slice(0,100))}
 if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:cur.title,artist:cur.by||'YusufMawj',artwork:it.thumb?[{src:it.thumb}]:[]});
  navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}}
function load(k,startAt){const s=cur.streams[k];const old=$('#pmedia small');const e=document.createElement(s.audio?'audio':'video');e.controls=true;e.playsInline=true;e.preload='metadata';e.src=s.url;
 const hist=store.get('history',[]);const hh=hist.find(x=>x.item.id===cur.id);if(startAt==null&&hh&&hh.pos>10)e.currentTime=hh.pos;
 e.playbackRate=+S.speed;e.loop=$('#ploop').classList.contains('pri');
 e.onerror=()=>perr(t('unsupported'));e.onplaying=()=>perr();e.onended=()=>{if(!e.loop)step(1)};
 let last=0;e.ontimeupdate=()=>{if(S.hist&&e.currentTime-last>5){last=e.currentTime;const h=store.get('history',[]);const x=h.find(x=>x.item.id===cur.id);if(x){x.pos=e.currentTime;store.set('history',h)}}};
 $('#pmedia').innerHTML='';if(!s.audio&&false){}if(s.audio&&cur.thumb){const im=new Image();im.src=cur.thumb;im.alt='';$('#pmedia').append(im)}$('#pmedia').append(e);if(old)$('#pmedia').append(old);
 el=e;$('#pspeed').value=S.speed;if(S.autoplay)e.play().catch(()=>{});}
function step(d){const n=qi+d;if(n<0||n>=queue.length)return;play(queue[n],n)}
$('#pfile').onchange=e=>{const t0=el?el.currentTime:0;load(+e.target.value,t0);el.addEventListener('loadedmetadata',()=>{el.currentTime=t0},{once:true})};
$('#pspeed').onchange=e=>{if(el)el.playbackRate=+e.target.value};
$('#ploop').onclick=e=>{e.target.classList.toggle('pri');if(el)el.loop=e.target.classList.contains('pri')};
$('#pnext').onclick=()=>step(1);$('#pprev').onclick=()=>step(-1);
$('#pmini').onclick=()=>P.classList.toggle('mini');
$('#pclose').onclick=()=>{if(el)el.pause();$('#pmedia').innerHTML='';P.hidden=true;el=null};
$('#ppip').onclick=async()=>{try{if(!el||el.tagName!=='VIDEO'||!document.pictureInPictureEnabled)throw 0;document.pictureInPictureElement?await document.exitPictureInPicture():await el.requestPictureInPicture()}catch{perr(S.lang==='ar'?'النافذة العائمة غير متاحة لهذا الملف أو المتصفح.':'Floating window is unavailable for this file or browser.')}};
const slim=()=>({src:cur.src,id:cur.id,title:cur.title,by:cur.by,kind:cur.kind,thumb:cur.thumb});
$('#pbm').onclick=()=>{if(!cur)return;const b=store.get('bookmarks',[]);if(!b.some(x=>x.id===cur.id))b.unshift(slim());store.set('bookmarks',b);perr();$('#pbm').textContent=t('saved')+' ✓';setTimeout(()=>$('#pbm').textContent=t('bookmark'),1500)};
$('#pq').onclick=()=>{if(!cur)return;const p=store.get('playlists',{});const n=Object.keys(p);if(!n.length){perr(S.lang==='ar'?'أنشئ قائمة أولًا من المكتبة.':'Create a playlist in Library first.');return}
 const name=prompt(n.join(' / '),n[0]);if(name&&p[name]){p[name].push(slim());store.set('playlists',p);$('#pq').textContent=t('added')+' ✓';setTimeout(()=>$('#pq').textContent=t('addq'),1500)}};
/* ---- contact (links copied from https://linktr.ee/yusufezzat, none invented) ---- */
const CONTACTS=[
['WhatsApp','💬','https://api.whatsapp.com/send?phone=201020173243','#25D366'],
['Email','✉️','mailto:yusuffezzat.g@gmail.com','#e5383b'],
['Instagram','📷','https://instagram.com/Yusuffezzat.g','#E1306C'],
['Facebook','👍','https://www.facebook.com/share/1B9RWwNfaY/','#1877F2'],
['YouTube','▶️','https://youtube.com/@yusuffezzat.g?si=JspReiquLagtZkw-','#FF0000'],
['TikTok','🎵','https://tiktok.com/@yusuffezzat.g','#69C9D0'],
['X','✖️','https://x.com/yusuffezzat_g','#8899a6'],
['Threads','🧵','https://www.threads.com/yusuffezzat.g','#999'],
['Snapchat','👻','https://www.snapchat.com/add/yusufezzat.g?share_id=2BWuLem9ReE&locale=ar-AA','#FFFC00']];
function pageContact(){view.innerHTML=`<div class="about"><h1>${t('ctitle')}</h1><p class="muted">${t('csub')}</p></div><div class="cgrid">`+
 CONTACTS.map((c,i)=>`<div class="ccard" style="border-color:${c[3]}"><a href="${esc(c[2])}" ${c[2].startsWith('http')?'target="_blank" rel="noopener noreferrer"':''}><span class="cic">${c[1]}</span><b>${esc(c[0])}</b></a><button data-ci="${i}">${t('ccopy')}</button></div>`).join('')+
 `</div><p class="muted" style="text-align:center;margin-top:16px">${t('csrc')}</p>`;
 view.querySelectorAll('[data-ci]').forEach(b=>b.onclick=async()=>{const u=CONTACTS[b.dataset.ci][2].replace(/^mailto:/,'');try{await navigator.clipboard.writeText(u);b.textContent=t('ccopied')}catch{prompt('',u)}setTimeout(()=>b.textContent=t('ccopy'),1500)})}
/* ---- router ---- */
function route(){const raw=location.hash.slice(1)||'/';const dc=x=>{try{return decodeURIComponent(x)}catch{return x}};const [,p,a0,b0]=raw.split('/');const a=a0&&dc(a0),b=b0&&dc(b0),h=dc(raw);
 document.querySelectorAll('.tabs a').forEach(x=>x.classList.toggle('on',x.getAttribute('href')==='#'+(h.startsWith('/search')?'/':h)));
 ({'':pageHome,contact:pageContact,explore:pageExplore,library:pageLibrary,settings:pageSettings,about:pageAbout,search:()=>pageSearch(a,b)}[p||'']||pageHome)();}
$('#searchForm').onsubmit=e=>{e.preventDefault();const q=$('#q').value.trim();if(q)location.hash='#/search/'+encodeURIComponent(q)};
$('#q').oninput=async e=>{const v=e.target.value.toLowerCase();$('#sugg').innerHTML=store.get('shist',[]).filter(x=>x.toLowerCase().includes(v)).slice(0,6).map(x=>`<option value="${esc(x)}">`).join('')};
addEventListener('hashchange',route);applyI18n();route();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
