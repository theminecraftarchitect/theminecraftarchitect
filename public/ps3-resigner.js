import { BATCH_MAX, BATTLE_CATEGORY, filteredLibrary, orderedLibrary, categoryName, selectWorld, switchBattleSize, validBatch } from './ps3-library-selection.js?v=2';
import { createProgressDisplay } from './ps3-resigner-progress.js?v=1';
import { RATE_RETRIES, SERVICE_RETRIES, BATCH_PAUSE_MS, retryableStatus, retryDelaySeconds, nextBatchPause } from './ps3-resigner-retry.js?v=1';
(()=>{
const API='/api/ps3-resigner', $=id=>document.getElementById(id), MAX=16*1024*1024, RESIGN_TIMEOUT_MS=180000;
const displayProgress=createProgressDisplay($);
const S={mode:'library',base:null,source:null,selected:new Map(),batch:new Map(),busy:false,pending:0,url:null,usedSlots:[],batchPauseMs:BATCH_PAUSE_MS}; let worlds=[],libraryError='',capsReady=false,capsError='',caps={crossRegion:false,newSlot:false};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
function retrySeconds(value){if(!value)return null;const n=Number(value);if(Number.isFinite(n)&&n>=0)return n;const date=Date.parse(value);return Number.isFinite(date)?Math.max(0,(date-Date.now())/1000):null;}
async function request(path,opt){let r;try{r=await fetch(API+path,{credentials:'same-origin',...opt})}catch(e){const err=Error(opt?.signal?.aborted?'The resigning request timed out.':'Could not reach the server. Check your connection and try again.');err.transient=true;throw err;}
 if(!r.ok){const d=await r.json().catch(()=>null);const detail=typeof d?.error==='string'?d.error:null;const ray=r.headers.get('CF-Ray');const err=Error((detail||(r.status===404?'The resigner API is not deployed yet.':r.status===413?'That upload is too large.':r.status>=500?`The server could not process this request (HTTP ${r.status}).`:'The server could not process this request.')).replace(/\bMiB\b/g,'MB')+(ray&&r.status>=500?` (Cloudflare Ray ID: ${ray})`:''));err.status=r.status;err.retryAfter=retrySeconds(r.headers.get('Retry-After'));err.transient=retryableStatus(r.status,detail);throw err;}return r;}
async function api(path,opt){const r=await request(path,opt);try{return await r.json()}catch{throw Error('The resigner API is not deployed or returned an invalid response.')}}
const crossAllowed=()=>caps.crossRegion;
const chosen=()=>S.mode==='library'?[...S.selected.values()]:S.source?[S.source]:[];
const multiple=()=>S.mode==='library'&&S.selected.size>1;
const battleSize=()=>$('battleSize').value;
const newSlot=()=>caps.newSlot;
const REGIONS={NPUB:'US Digital',NPEB:'EU Digital',NPJB:'Japan Digital',NPHB:'Asia Digital',BLUS:'US Disc',BCUS:'US Disc',BLES:'EU Disc',BCES:'EU Disc',BLJM:'Japan Disc',BLJS:'Japan Disc',BCJS:'Japan Disc',BLAS:'Asia Disc',BCAS:'Asia Disc'};
const region=id=>REGIONS[String(id||'').slice(0,4).toUpperCase()]||id;
function sourceEdition(src){if(S.mode==='custom')return src?.format==='mcs'?S.base?.titleId:src?.titleId;const ids=src?.supportedTitleIds||[];return ids.includes(S.base?.titleId)?S.base.titleId:crossAllowed()?[...ids].sort()[0]:null;}
function available(w){return !S.base||w.supportedTitleIds?.includes(S.base.titleId)||(crossAllowed()&&w.supportedTitleIds?.length);}
function compatibility(){const b=S.base,src=chosen();if(!b||!src.length)return null;return src.every(w=>{const id=sourceEdition(w);return !!id&&(id===b.titleId||crossAllowed());});}
function summary(){const b=S.base,src=chosen(),ok=compatibility(),sourceIds=[...new Set(src.map(sourceEdition).filter(Boolean))],multi=multiple();const name=$('worldName').value.trim();const count=src.length,hasRaw=src.some(w=>w.format==='mcs'||w.rawTitleIds?.includes(sourceEdition(w)));
 const rows=[['Worlds to resign',multi?`${count} library worlds selected`:count?(src[0].name+(src[0].size?' ('+src[0].size+')':'')):null],['Base world',b?.name],['Source edition',S.mode==='custom'&&src[0]?.format==='mcs'?'Raw world data (no title ID)':[...new Set(sourceIds.map(region))].join(' / ')],['Your edition',b&&(REGIONS[String(b.titleId||'').slice(0,4)]||b.edition||b.titleId)],['Output save slot',multi?'Separate new slot for each world':'New slot (your existing world is kept)'],['PS3 menu name',multi?'Original world names':name||'Original save name']];
 $('summary').replaceChildren(...rows.flatMap(([k,v])=>[el('dt',k),el('dd',v||'Not selected yet')]));
 $('betaOptions').hidden=!caps.newSlot;$('nameRow').hidden=multi;
 const badName=newSlot()&&!multi&&(new TextEncoder().encode(name).length>127||/[\x00-\x1f\x7f]/.test(name));
 $('compat').textContent=!capsReady?(capsError||'Checking resigner availability…'):!caps.newSlot?'Resigning is unavailable right now because the server cannot create a new save slot.':ok===null?'Select your base world and at least one world to resign.':!ok?'One or more selected worlds are not compatible with your PS3 edition.':badName?'The display name must contain at most 127 UTF-8 bytes and no control characters.':hasRaw?'Raw worlds will use your PS3 base save. Their game-data compatibility is not verified.':sourceIds.some(id=>id!==b.titleId)?'Selected worlds will be resigned to your PS3 edition.':'Your PS3 edition matches.';
 $('go').disabled=!capsReady||S.busy||S.pending>0||!caps.newSlot||!ok||badName||(S.mode==='library'&&!validBatch(src,battleSize()));
 $('go').textContent=S.busy?'Resigning…':S.batch.size&&multi?`Resume resigning (${S.batch.size}/${count})`:multi?`Resign ${count} worlds`:'Resign World';
 document.querySelectorAll('[name=mode], .pc3-drop button, .pc3-drop select, .pc3-dd-trigger, #worldName, #q').forEach(x=>x.disabled=S.busy);
 document.querySelectorAll('.pc3-card').forEach(x=>x.disabled=S.busy||(!S.selected.has(x.dataset.worldId)&&(x.dataset.incompatible==='yes'||S.selected.size>=BATCH_MAX)));
 $('clearSelection').disabled=S.busy||!S.selected.size;
 $('selectAll').disabled=S.busy||S.selected.size>=BATCH_MAX||!shownWorlds().some(w=>available(w)&&!S.selected.has(w.id));
}
function clearOutput(){if(S.url)URL.revokeObjectURL(S.url);S.url=null;$('dl').removeAttribute('href');$('dl').hidden=true;$('nextWorld').hidden=true;$('status').textContent='';}
function reset(){clearOutput();S.batch.clear();S.batchPauseMs=BATCH_PAUSE_MS;displayProgress.reset();summary();}
function appendFiles(f,key,files){f.append(key+'Paths',JSON.stringify(files.map(x=>x.webkitRelativePath||x.name)));files.forEach(x=>f.append(key,x,x.name));}
function drop(box){const role=box.dataset.role,rawAllowed=role==='source',accepted=name=>/\.zip$/i.test(name)||(rawAllowed&&/\.mcs$/i.test(name)),invalid=rawAllowed?'Choose a ZIP or .mcs world file.':'Only ZIP files can be uploaded as base saves. Compress your complete save folder and try again.',out=el('div',null,'pc3-upload-result'),pick=el('div',null,'pc3-pick');
 const input=()=>{const i=el('input');i.type='file';i.hidden=true;i.accept=rawAllowed?'.zip,.mcs':'.zip';i.onchange=()=>{send([...i.files]);i.value=''};const b=el('button',rawAllowed?'Choose ZIP or MCS file':'Choose ZIP file');b.type='button';b.onclick=()=>i.click();pick.append(b,i)};
 input();const clear=el('button','Remove upload');clear.type='button';clear.dataset.clearRole=role;clear.onclick=()=>{seq++;S[role]=null;out.replaceChildren();reset();library()};pick.append(clear);box.append(el('p',rawAllowed?'Drop a ZIP or .mcs here, or':'Drop a ZIP here, or'),pick,out);
 let seq=0;
 async function send(files){if(!files.length||S.busy)return;const n=++seq;S[role]=null;reset();if(files.length!==1||!accepted(files[0].name)){library();out.replaceChildren(el('p',invalid));return;}if(files.reduce((a,x)=>a+x.size,0)>MAX){out.replaceChildren(el('p','Maximum 16 MB per upload.'));return;}S.pending++;summary();out.replaceChildren(el('p','Uploading and checking your world…'));const f=new FormData();f.append('role',role);if(role==='base')f.append('compactBase','yes');appendFiles(f,'files',files);
 try{const d=await api('/uploads',{method:'POST',body:f});if(n!==seq)return;if(!d.saves?.length)throw Error('No Minecraft PS3 save was found.');out.replaceChildren();const show=s=>{if(S.busy)return;let template=null;if(role==='base'&&typeof s.baseTemplate==='string'){try{if(s.baseTemplate.length>180000)throw Error('Too large');template=new Blob([Uint8Array.from(atob(s.baseTemplate),c=>c.charCodeAt(0))],{type:'application/zip'});}catch{template=null;}}const {baseTemplate,...info}=s;S[role]={...info,files,template};const dl=el('dl',null,'pc3-facts');(s.format==='mcs'?[['World',s.name],['Format','Raw .mcs world data'],['Status','Received; profile metadata will be rebuilt']]:[['World',s.name],['Edition',REGIONS[String(s.titleId||'').slice(0,4)]||s.edition],['Title ID',s.titleId],['Save folder',s.folder],['Status','Save hashes verified']]).forEach(([k,v])=>dl.append(el('dt',k),el('dd',v||'Unknown')));out.querySelector('dl')?.remove();out.append(dl);reset();library()};if(d.saves.length>1){const sel=el('select');sel.setAttribute('aria-label','Choose which save to use');d.saves.forEach((s,i)=>sel.add(new Option(s.name+' ('+s.folder+')',i)));sel.onchange=()=>show(d.saves[sel.value]);out.append(el('p','Several saves found. Pick one:'),sel)}show(d.saves[0]);}catch(e){if(n===seq)out.replaceChildren(el('p',e.message))}finally{S.pending--;summary();}}
 box.ondragover=e=>{e.preventDefault();if(!S.busy)box.classList.add('over')};box.ondragleave=()=>box.classList.remove('over');box.ondrop=e=>{e.preventDefault();box.classList.remove('over');if(S.busy)return;const f=[...e.dataTransfer.files];if(f.length===1&&accepted(f[0].name))send(f);else {seq++;S[role]=null;reset();library();out.replaceChildren(el('p',invalid));}};}
function shownWorlds(){return filteredLibrary(worlds,$('cat').value,$('q').value,battleSize());}
function library(){
 const list=shownWorlds(),category=$('cat').value;
 $('battleSizeWrap').hidden=!(category===''||category===BATTLE_CATEGORY)||!worlds.some(w=>w.category===BATTLE_CATEGORY&&w.size);
 $('libMsg').textContent=libraryError||(list.length?'':worlds.length?'No worlds match your search.':'No library worlds are available yet. You can still upload your own world.');
 $('selectionCount').textContent=`${S.selected.size} ${S.selected.size===1?'world':'worlds'} selected`+(S.selected.size>=BATCH_MAX?` (maximum ${BATCH_MAX} per ZIP)`:'');
 const focusedId=document.activeElement?.dataset?.worldId;
 $('lib').replaceChildren(...list.map(w=>{
  const selected=S.selected.has(w.id),eligible=available(w);
  const card=el('button',null,'pc3-card'+(selected?' on':''));card.append(el('span',w.name));
  card.append(el('small',categoryName(w),'pc3-card-category'));
  card.setAttribute('aria-label',w.name+(w.size?', '+w.size:'')+(w.category?', '+w.category:''));
  card.type='button';card.dataset.worldId=w.id;card.dataset.incompatible=eligible?'no':'yes';
  card.setAttribute('aria-pressed',String(selected));
  if(!eligible)card.title='This world is not compatible with your PS3 edition.';
  card.onclick=()=>{if(S.busy)return;if(S.selected.has(w.id))S.selected.delete(w.id);else if(!selectWorld(S.selected,w,eligible,battleSize()))return;reset();library()};
  return card;
 }));
 if(focusedId){const focused=[...$('lib').children].find(x=>x.dataset.worldId===focusedId&&!x.disabled);focused?.focus({preventScroll:true});}
 summary();
}
$('selectAll').onclick=()=>{if(S.busy)return;for(const w of shownWorlds()){if(S.selected.size>=BATCH_MAX)break;selectWorld(S.selected,w,available(w),battleSize());}reset();library()};
$('clearSelection').onclick=()=>{if(S.busy)return;S.selected.clear();reset();library()};
// The Worker returns ordinary, single-save ZIPs. Merge their existing local
// records and central directories without decompressing or altering any saves.
// Only the central-directory offsets are changed. Blob slices avoid copying
// the complete world payloads into a single large JavaScript ArrayBuffer.
async function mergeSaveZips(results){
 if(results.length<1||results.length>BATCH_MAX)throw Error('A ZIP may contain at most '+BATCH_MAX+' worlds.');
 const parts=[],central=[],paths=new Set(),folders=new Set();let offset=0,count=0,centralSize=0;
 const invalid=()=>{throw Error('The server returned an invalid save ZIP. No combined download was created.')};
 for(const {blob,folder} of results){
  if(!/^[A-Za-z0-9_-]{9,31}$/.test(folder||'')||folders.has(folder.toUpperCase())||blob.size<22)invalid();folders.add(folder.toUpperCase());
  const tail=new DataView(await blob.slice(-22).arrayBuffer());
  if(tail.getUint32(0,true)!==0x06054b50||tail.getUint16(4,true)||tail.getUint16(6,true)||tail.getUint16(20,true))invalid();
  const n=tail.getUint16(10,true),size=tail.getUint32(12,true),start=tail.getUint32(16,true);
  if(!n||n>256||tail.getUint16(8,true)!==n||start+size!==blob.size-22||size>1024*1024||offset+start>0xffffffff)invalid();
  const bytes=new Uint8Array(await blob.slice(start,start+size).arrayBuffer()),v=new DataView(bytes.buffer);let p=0;const required=new Set(['PARAM.SFO','PARAM.PFD','GAMEDATA','METADATA']);
  for(let i=0;i<n;i++){
   if(p+46>size||v.getUint32(p,true)!==0x02014b50)invalid();
   const nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),local=v.getUint32(p+42,true),compressed=v.getUint32(p+20,true),end=p+46+nl+xl+cl;
   if(!nl||end>size||v.getUint16(p+34,true)||local+30>start||offset+local>0xffffffff)invalid();
   const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(p+46,p+46+nl)),prefix=`PS3/SAVEDATA/${folder}/`,file=name.slice(prefix.length);
   if(!name.startsWith(prefix)||!file||file.includes('/')||file.includes('\\')||file==='.'||file==='..'||/[\x00-\x1f\x7f]/.test(file)||paths.has(name.toUpperCase()))invalid();
   const lh=new DataView(await blob.slice(local,local+30).arrayBuffer());
   if(lh.getUint32(0,true)!==0x04034b50||lh.getUint16(26,true)!==nl||local+30+nl+lh.getUint16(28,true)+compressed>start)invalid();
   const localName=new Uint8Array(await blob.slice(local+30,local+30+nl).arrayBuffer());if(!localName.every((b,j)=>b===bytes[p+46+j]))invalid();
   paths.add(name.toUpperCase());required.delete(file);v.setUint32(p+42,offset+local,true);p=end;
  }
  if(p!==size||required.size)invalid();parts.push(blob.slice(0,start));central.push(bytes);offset+=start;centralSize+=size;count+=n;
 }
 if(!count||count>=65535||offset+centralSize>0xffffffff)invalid();
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
function makeForm(src,multi){const f=new FormData();f.append('mode',S.mode);f.append('batchSize',String(chosen().length));f.append('batchIndex',String(multi?chosen().findIndex(w=>w.id===src.id)+1:1));f.append('outputSlot','new');{f.append('excludedFolders',JSON.stringify(S.usedSlots.slice(-256)));const name=$('worldName').value.trim();if(name&&!multi)f.append('worldName',name);}f.append('allowCrossRegion',crossAllowed()?'yes':'no');f.append('baseFolder',S.base.folder);if(S.base.template&&src.format!=='mcs'&&!src.rawTitleIds?.includes(sourceEdition(src)))f.append('baseTemplate',S.base.template,'base-template.zip');else appendFiles(f,'baseFiles',S.base.files);if(S.mode==='library')f.append('worldId',src.id);else{f.append('sourceFolder',src.folder);appendFiles(f,'sourceFiles',src.files)}return f;}
async function resignOne(src,multi,progress){
 let blob,folder,rateRetries=0,serviceRetries=0;
 for(;;){
  displayProgress.activity('Resigning '+src.name+'…');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),RESIGN_TIMEOUT_MS);
  let failure=null;
  try{
   const r=await request('/resign',{method:'POST',body:makeForm(src,multi),signal:controller.signal});
   if(!r.headers.get('content-type')?.includes('application/zip'))throw Error('The server did not return a ZIP.');
   displayProgress.activity('Receiving '+src.name+'…');
   try{blob=await r.blob();}catch{throw Object.assign(Error('The download was interrupted.'),{transient:true});}
   if(blob.size<22)throw Object.assign(Error('The returned ZIP is incomplete.'),{transient:true});folder=r.headers.get('X-PS3-Save-Folder');
   break;
  }catch(e){
   if(controller.signal.aborted)e=Object.assign(Error('The resigning request timed out.'),{transient:true});
   const rate=e.status===429;
   if(rate){if(rateRetries>=RATE_RETRIES)throw e;rateRetries++;}
   else {if(!e.transient||serviceRetries>=SERVICE_RETRIES)throw e;serviceRetries++;}
   failure=e;
   if(multi)S.batchPauseMs=nextBatchPause(S.batchPauseMs,true);
  }finally{clearTimeout(timer);}
  const rate=failure.status===429,attempt=rate?rateRetries:serviceRetries,max=rate?RATE_RETRIES:SERVICE_RETRIES;
  const seconds=retryDelaySeconds({rate,attempt,retryAfter:failure.retryAfter});
  await displayProgress.wait(seconds*1000,rate?'Waiting for server rate limit':'Waiting to retry',remaining=>`${progress} — ${rate?'server rate limit':'temporary server or connection issue'+(failure.status?' (HTTP '+failure.status+')':'')}. Retrying in ${remaining}s (${attempt}/${max}). Keep this page open.`);
  $('status').textContent=progress;
 }
 if(multi&&(!folder||!folder.startsWith(S.base.titleId)||!newSlot()||folder===S.base.folder||S.usedSlots.includes(folder)))throw Error('A unique save slot could not be confirmed. Please retry.');
 if(folder&&/^[A-Za-z0-9_-]{9,31}$/.test(folder)&&newSlot())S.usedSlots.push(folder);
 return {blob,folder};
}
$('go').onclick=async()=>{if($('go').disabled)return;if(S.mode==='library'&&!validBatch(chosen(),battleSize())){$('status').textContent='Select up to '+BATCH_MAX+' worlds and only one Battle map size.';return;}clearOutput();S.busy=true;summary();const src=chosen(),multi=multiple();let current='';
 try{
  displayProgress.start(multi?S.batch.size:0,src.length);
  let blob,filename;
  if(multi){
   for(const w of src){
    if(S.batch.has(w.id))continue;
    if(S.batch.size){
     await displayProgress.wait(S.batchPauseMs,'Preparing next world',remaining=>`${S.batch.size} of ${src.length} worlds complete — starting next world in ${remaining}s…`);
    }
    current=w.name;const progress=`Resigning ${S.batch.size+1} of ${src.length}: ${w.name}`;
    $('status').textContent=progress+' — keep this page open.';
    const result=await resignOne(w,true,progress);
    displayProgress.activity('Checking '+w.name+'…');await mergeSaveZips([result]);
    S.batch.set(w.id,result);S.batchPauseMs=nextBatchPause(S.batchPauseMs,false);displayProgress.update(S.batch.size,src.length);
   }
   current='';displayProgress.activity('Packaging worlds into one ZIP…');$('status').textContent='Packaging all resigned worlds into one ZIP…';blob=await mergeSaveZips(src.map(w=>S.batch.get(w.id)));filename=`minecraft-ps3-${src.length}-worlds.zip`;
  }else{current=src[0].name;$('status').textContent='Preparing the world and rebuilding its PS3 signatures. Keep this page open…';const result=await resignOne(src[0],false,'Resigning world');blob=result.blob;filename=result.folder&&/^[A-Za-z0-9_-]{9,31}$/.test(result.folder)?result.folder+'.zip':'minecraft-ps3-resigned.zip';}
  S.url=URL.createObjectURL(blob);displayProgress.update(src.length,src.length);$('dl').href=S.url;$('dl').download=filename;$('dl').textContent=multi?`Download all ${src.length} worlds (ZIP)`:'Download Resigned World';$('dl').hidden=false;$('nextWorld').hidden=false;$('status').textContent=multi?`${src.length} worlds resigned. Extract the ZIP to your USB drive and copy each save to your PS3. Your base world is still selected.`:'World prepared in a new save slot. If the console reports an existing save, cancel the copy. Back up your saves before importing. Your base world is still selected so you can resign more worlds.';S.batch.clear();
 }catch(e){$('status').textContent=(current?current+': ':'')+e.message+(multi?` ${S.batch.size} of ${src.length} worlds completed. Retry to resume; your selections and completed worlds are still here. Keep this page open.`:' Your selections are still here, so you can retry.');}
 finally{displayProgress.stop();S.busy=false;summary();library()}
};
$('nextWorld').onclick=()=>{if(S.busy)return;$('worldName').value='';if(S.mode==='library'){S.selected.clear();reset();library();$('libSec').scrollIntoView({behavior:'smooth'});}else{document.querySelector('[data-clear-role=source]').click();$('srcSec').scrollIntoView({behavior:'smooth'});}};$('worldName').oninput=()=>{reset();summary()};document.querySelectorAll('[name=mode]').forEach(r=>r.onchange=()=>{if(S.busy)return;S.mode=r.value;$('libSec').hidden=r.value!=='library';$('srcSec').hidden=r.value!=='custom';reset();library()});document.querySelectorAll('.pc3-drop').forEach(drop);$('q').oninput=$('cat').onchange=library;
const dropdowns=[];
function dropdown({selectId,buttonId,menuId,labelId,onSelect,ariaPrefix,labelPrefix=''}){
 const select=$(selectId),btn=$(buttonId),menu=$(menuId),label=$(labelId),wrapper=btn.closest('.pc3-dd');let timer;
 function open(opened){
  clearTimeout(timer);
  if(opened){for(const d of dropdowns)if(d!==control&&d.expanded())d.open(false);menu.classList.remove('pc3-dd-closing');menu.hidden=false;menu.inert=false;btn.setAttribute('aria-expanded','true');return;}
  btn.setAttribute('aria-expanded','false');menu.inert=true;
  if(menu.hidden)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){menu.hidden=true;menu.classList.remove('pc3-dd-closing');return;}
  menu.classList.add('pc3-dd-closing');timer=setTimeout(()=>{menu.hidden=true;menu.classList.remove('pc3-dd-closing');},260);
 }
 function build(){
  const selected=[...select.options].find(o=>o.value===select.value);
  if(selected){label.textContent=labelPrefix+selected.text;if(ariaPrefix)btn.setAttribute('aria-label',ariaPrefix+selected.text);}
  menu.replaceChildren(...[...select.options].map(o=>{
   const b=el('button',o.text,'pc3-dd-option');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===select.value));
   b.onclick=()=>{if(S.busy)return;const before=select.value;select.value=o.value;open(false);btn.focus();build();onSelect?.(before,o.value);};return b;
  }));
 }
 const control={open,build,expanded:()=>btn.getAttribute('aria-expanded')==='true'};
 dropdowns.push(control);
 btn.onclick=()=>{if(!S.busy)open(!control.expanded());};
 document.addEventListener('click',e=>{if(!wrapper.contains(e.target)&&control.expanded())open(false);});
 wrapper.addEventListener('keydown',e=>{if(e.key==='Escape'&&control.expanded()){open(false);btn.focus();}});
 build();return control;
}
const catControl=dropdown({selectId:'cat',buttonId:'catBtn',menuId:'catMenu',labelId:'catLabel',onSelect:()=>library()});
const sizeControl=dropdown({selectId:'battleSize',buttonId:'sizeBtn',menuId:'sizeMenu',labelId:'sizeLabel',ariaPrefix:'Battle map size: ',labelPrefix:'Battle: ',onSelect:(before,size)=>{
 if(before===size)return;
 const {changed,removed}=switchBattleSize(S.selected,worlds,size,available);
 if(changed)reset();
 library();
 if(removed)$('status').textContent=removed+' selected Battle '+(removed===1?'map was':'maps were')+' removed because the chosen size is unavailable.';
}});
api('/capabilities').then(d=>{caps={crossRegion:d.crossRegion===true,newSlot:d.newSlot===true};capsReady=true;library()}).catch(e=>{capsError=e.message;summary()});
api('/worlds').then(d=>{worlds=orderedLibrary((d.worlds||[]).map(w=>({...w,category:categoryName(w)})));[...new Set(worlds.map(w=>w.category))].forEach(c=>$('cat').add(new Option(c)));catControl.build();sizeControl.build();library()}).catch(e=>{libraryError=e.message+' The custom resigner can still be used if the API is deployed.';library()});summary();window.addEventListener('pagehide',()=>{if(S.url)URL.revokeObjectURL(S.url)});
})();
