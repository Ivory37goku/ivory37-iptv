/* Biblioteca personal: ventanas, perfiles, historial con posición, portada, fichas, búsqueda, filtros, carpetas y PIN. */

/* ---------- Utilidades de interfaz ---------- */
function el(tag,props={},...children){
 const node=document.createElement(tag);
 for(const [name,value] of Object.entries(props)){
  if(value==null||value===false)continue;
  if(name==='icon')node.insertAdjacentHTML('afterbegin',icons[value]);
  else if(name.includes('-')||name==='for'||name==='role')node.setAttribute(name,value);
  else node[name]=value;
 }
 node.append(...children.flat().filter(c=>c!=null&&c!==false));
 return node;
}
const button=(label,icon,onclick,props={})=>el('button',{type:'button',icon,onclick,...props},label);
const choiceBox=(options,value,onchange,label)=>{const s=el('select',{'aria-label':label},options.map(([v,t])=>new Option(t,v)));s.value=value;s.onchange=()=>onchange(s.value);return s};
const check=(label,checked,onchange)=>{const input=el('input',{type:'checkbox',checked});input.onchange=()=>onchange(input.checked);return el('label',{className:'check'},input,el('span',{},label))};
const note=text=>el('p',{className:'note'},text);
const clock=ms=>new Date(ms).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
const dayName=ms=>new Date(ms).toLocaleDateString('es',{weekday:'short',day:'numeric',month:'short'});
const duration=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,r=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${r}`:`${m}:${r}`};
// Ventana reutilizable: cada llamada vacía su contenido y devuelve el cuerpo.
const sheets={};
function sheet(name,title,{wide=false,onclose}={}){
 let dialog=sheets[name];
 if(!dialog){dialog=sheets[name]=el('dialog',{id:'sheet-'+name});document.body.append(dialog)}
 dialog.className='sheet'+(wide?' wide':'');
 const body=el('div',{className:'sheet-body'});
 dialog.replaceChildren(el('div',{className:'row'},el('h2',{},title),button('','x',()=>dialog.close(),{className:'push',title:'Cerrar'})),body);
 dialog.onclose=()=>onclose?.();
 if(!dialog.open)dialog.showModal();
 return body;
}
const closeSheets=()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close());
let toastTimer=0;
function toast(text,action,onaction){
 let box=id('toast');
 if(!box){box=el('div',{id:'toast',role:'status'});box.popover='manual'}
 box.replaceChildren(el('span',{},text),action?button(action,null,()=>{box.hidePopover?.();box.remove();onaction()}):'');
 // Dentro de la ventana abierta para que el botón responda; «popover» la mantiene por encima del vídeo.
 box.remove();([...document.querySelectorAll('dialog[open]')].pop()||document.fullscreenElement||document.body).append(box);
 box.showPopover?.();
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{box.remove()},action?9000:4500);
}
// Formulario breve. «done» valida y puede lanzar un error que se muestra sin cerrar.
function askForm(title,fields,label,done,intro){
 const body=sheet('form',title),error=el('output',{role:'alert'}),inputs={};
 const submit=el('button',{className:'primary'},label);
 const form=el('form',{},intro?note(intro):'',fields.map(f=>{
  if(f.check){inputs[f.name]=el('input',{type:'checkbox',checked:!!f.value});return el('label',{className:'check'},inputs[f.name],el('span',{},f.label))}
  const input=inputs[f.name]=el('input',{type:f.type||'text',value:f.value||'',required:f.required!==false,placeholder:f.placeholder||'',maxLength:f.max||2000,autocomplete:f.autocomplete||'off'});
  if(f.numeric)input.inputMode='numeric';
  if(f.accept){input.accept=f.accept}
  return el('label',{className:'field'},f.label,input);
 }),error,submit);
 form.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;error.textContent='';
  const values=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.type==='file'?i.files[0]:i.type==='checkbox'?i.checked:i.value]));
  try{await done(values);if(form.isConnected)sheets.form.close()}catch(err){error.textContent=err.name==='TimeoutError'?'Tiempo agotado.':err instanceof TypeError?'No se pudo contactar con el servidor. En el navegador debe usar HTTPS y permitir CORS.':err.message}finally{submit.disabled=false}
 };
 body.append(form);Object.values(inputs)[0]?.focus();
}

/* ---------- Perfiles ---------- */
const PROFILE_DATA=['fav','watch','selection','dismissed','hidden','genres'];
for(const k of PROFILE_DATA)if(!Array.isArray(state[k]))state[k]=[];
if(!state.profiles?.length){state.profiles=[{id:'main',name:'Principal'}];state.profile='main'}
if(!Array.isArray(state.locked))state.locked=[];
const activeProfile=()=>state.profiles.find(p=>p.id===state.profile)||state.profiles[0];
function switchProfile(next){
 const from=activeProfile();
 if(from===next)return;
 choose(current,false);
 from.data=Object.fromEntries(PROFILE_DATA.map(k=>[k,state[k]]));
 for(const k of PROFILE_DATA)state[k]=next.data?.[k]||[];
 delete next.data;state.profile=next.id;
 save();changedVisibility();
 toast('Perfil activo: '+next.name);
}
function profilesSheet(){
 const body=sheet('profiles','Perfiles');
 body.append(note('Cada perfil tiene sus favoritos, historial, selección y carpetas ocultas. Las listas son compartidas.'));
 const uniqueName=(name,own)=>{name=name.trim();if(!name)throw Error('Escribe un nombre');if(state.profiles.some(p=>p!==own&&p.name.toLowerCase()===name.toLowerCase()))throw Error('Ya existe un perfil con ese nombre');return name};
 for(const p of state.profiles){
  const active=p.id===state.profile;
  body.append(el('div',{className:'entry'+(active?' on':'')},avatar(p),el('b',{className:'grow'},p.name),
   active?el('small',{},'Activo'):button('Usar','check',()=>{switchProfile(p);profilesSheet()}),
   button('','pencil',()=>askForm('Cambiar nombre',[{name:'name',label:'Nombre del perfil',value:p.name,max:24}],'Guardar',v=>{p.name=uniqueName(v.name,p);save();profilesSheet()}),{title:'Cambiar nombre'}),
   !active&&button('','trash-2',()=>{if(confirm(`¿Eliminar el perfil «${p.name}» con sus favoritos e historial?`)){state.profiles=state.profiles.filter(x=>x!==p);save();profilesSheet()}},{title:'Eliminar perfil'})));
 }
 body.append(button('Crear perfil','plus',()=>askForm('Crear perfil',[{name:'name',label:'Nombre del perfil',max:24}],'Crear',v=>{state.profiles.push({id:'p'+Date.now().toString(36),name:uniqueName(v.name)});save();profilesSheet()}),{className:'primary'}));
}
function avatar(p){const a=el('span',{className:'tile'},p.name.slice(0,2).toUpperCase());a.style.setProperty('--c',colors[[...p.id].reduce((n,c)=>n+c.charCodeAt(0),0)%colors.length]);return a}

/* ---------- Carpetas ocultas y control parental ---------- */
const folderId=(source,kind,group)=>source.sid+'|'+kind+'|'+group;
let unlocked=false,visibilityVersion=0,pinFailures=0,pinBlockedUntil=0;
const visibleCache=new WeakMap();
function groupHidden(source,kind,group){
 const folder=folderId(source,kind,group);
 return state.hidden.includes(folder)||(!!state.pin&&!unlocked&&(state.locked.includes(folder)||IvoryCore.isAdult(group)));
}
hooks.visible=(items,source,kind)=>{
 if(!items.length||(!state.hidden.length&&(!state.pin||unlocked)))return items;
 const hit=visibleCache.get(items);
 if(hit?.version===visibilityVersion)return hit.out;
 const groupsSeen=new Map(),out=items.filter(c=>{let h=groupsSeen.get(c.group);if(h===undefined)groupsSeen.set(c.group,h=groupHidden(source,kind,c.group));return !h});
 visibleCache.set(items,{version:visibilityVersion,out});
 return out;
};
function changedVisibility(){
 visibilityVersion++;
 fillGroups(modeItems());
 if(current&&!current.vod&&!modeItems().includes(current)&&!playing)choose(modeItems()[0]||null,false);else render();
 updateModeCounts();
}
const visibleItems=(source,kind)=>hooks.visible(kindItems(source,kind),source,kind);
function askPin(title,done){
 askForm(title,[{name:'pin',label:'PIN',type:'password',numeric:true,max:8}],'Continuar',async v=>{
  if(Date.now()<pinBlockedUntil)throw Error('Demasiados intentos. Espera '+Math.ceil((pinBlockedUntil-Date.now())/1000)+' s');
  if(!await IvoryCore.verifyPin(v.pin,state.pin)){if(++pinFailures>=5){pinBlockedUntil=Date.now()+30000;pinFailures=0}throw Error('PIN incorrecto')}
  pinFailures=0;await done();
 });
}
function parentalSheet(){
 const setPin=()=>askForm(state.pin?'Cambiar PIN':'Crear PIN',[{name:'pin',label:'PIN de 4 a 8 números',type:'password',numeric:true,max:8},{name:'again',label:'Repetir PIN',type:'password',numeric:true,max:8}],'Guardar',async v=>{
  if(v.pin!==v.again)throw Error('Los dos PIN no coinciden');
  state.pin=await IvoryCore.hashPin(v.pin);unlocked=false;save();changedVisibility();toast('Control parental activado');parentalSheet();
 });
 const body=sheet('parental','Control parental');
 body.append(note('Oculta con un PIN las categorías para adultos, que se detectan por su nombre, y las que bloquees en Carpetas. Evita accesos accidentales; no cifra los datos del dispositivo.'));
 if(!state.pin){body.append(button('Crear PIN','lock',setPin,{className:'primary'}));return}
 body.append(el('p',{},unlocked?'Las categorías protegidas están visibles hasta que cierres la aplicación.':'Las categorías protegidas están ocultas.'),
  unlocked?button('Bloquear ahora','lock',()=>{unlocked=false;changedVisibility();parentalSheet()},{className:'primary'}):button('Mostrar categorías protegidas','eye',()=>askPin('Introduce el PIN',()=>{unlocked=true;changedVisibility();parentalSheet()}),{className:'primary'}),
  button('Cambiar PIN','pencil',()=>askPin('PIN actual',()=>{setTimeout(setPin)})),
  button('Desactivar','trash-2',()=>askPin('PIN actual',()=>{delete state.pin;unlocked=false;save();changedVisibility();parentalSheet()})));
}
function foldersSheet(source=list,kind=mode){
 const body=sheet('folders','Carpetas',{wide:true}),real=lists.slice(1);
 if(!real.length){body.append(note('Añade una lista para organizar sus carpetas.'));return}
 if(!real.includes(source))source=real[0];
 // Con el PIN activo no se revelan los nombres protegidos.
 const count=new Map();
 for(const c of kindItems(source,kind))count.set(c.group,(count.get(c.group)||0)+1);
 const protectedName=g=>!!state.pin&&!unlocked&&(IvoryCore.isAdult(g)||state.locked.includes(folderId(source,kind,g)));
 const names=[...count.keys()].filter(g=>!protectedName(g));
 const apply=()=>{save();changedVisibility();foldersSheet(source,kind)};
 const setAll=hide=>{const ids=new Set(names.map(g=>folderId(source,kind,g)));state.hidden=state.hidden.filter(x=>!ids.has(x));if(hide)state.hidden.push(...ids);apply()};
 body.append(el('div',{className:'row wrap'},choiceBox(real.map(l=>[l.sid,l.name]),source.sid,v=>foldersSheet(lists.find(l=>l.sid===v),kind),'Lista'),choiceBox(Object.entries(modeLabel),kind,v=>foldersSheet(source,v),'Tipo'),button('Mostrar todas','eye',()=>setAll(false)),button('Ocultar todas','eye-off',()=>setAll(true))),
  note('Las carpetas ocultas desaparecen del catálogo, la búsqueda y las sugerencias de este perfil.'+(source.m3u?' En listas M3U también puedes cambiar el tipo de cada carpeta.':'')));
 const box=el('div',{className:'scroll'});
 for(const g of names){
  const folder=folderId(source,kind,g),toggleIn=(name,on)=>{state[name]=state[name].filter(x=>x!==folder);if(on)state[name].push(folder);save();visibilityVersion++};
  const lock=state.pin&&unlocked&&button('','lock',()=>{toggleIn('locked',!state.locked.includes(folder));apply()},{title:'Proteger con PIN',className:state.locked.includes(folder)||IvoryCore.isAdult(g)?'on':''});
  box.append(el('div',{className:'entry'},check(`${g} · ${count.get(g)}`,!state.hidden.includes(folder),on=>{toggleIn('hidden',!on);changedVisibility()}),lock,
   source.m3u&&choiceBox(Object.entries(modeLabel),kind,async v=>{await moveFolder(source,g,kind,v);foldersSheet(source,kind)},'Tipo de '+g)));
 }
 if(!names.length)box.append(note('No hay carpetas en esta sección.'));
 body.append(box);
}
async function moveFolder(source,group,from,to){
 const field=k=>k==='live'?'items':k;
 let moved=source[field(from)].filter(c=>c.group===group);
 source[field(from)]=IvoryCore.number(source[field(from)].filter(c=>c.group!==group));
 if(from==='series')moved=IvoryCore.flattenEpisodes(moved);
 if(to==='series')moved=IvoryCore.groupEpisodes(moved);
 source[field(to)]=IvoryCore.number([...source[field(to)],...moved]);
 source.kinds={...source.kinds,[group]:field(to)};
 await persist(source);changedVisibility();
}

/* ---------- Localizar contenido guardado ---------- */
const itemIndex=new WeakMap();
function indexed(items){let m=itemIndex.get(items);if(!m)itemIndex.set(items,m=new Map(items.map(c=>[key(c),c])));return m}
function locate(ref){
 for(const source of [...lists.filter(l=>l.sid===ref.sid),...lists.filter(l=>l.sid&&l.sid!==ref.sid)]){
  const item=indexed(kindItems(source,ref.kind)).get(ref.show||ref.k);
  if(item)return groupHidden(source,ref.kind,item.group)?null:{source,item,kind:ref.kind};
 }
 return null;
}
const refOf=(c,kind,source=list)=>({k:key(c),kind,sid:source.sid,name:nameOf(c)});
function openIn(source,kind,item,start=false){
 closeSheets();
 if(list!==source)load(lists.indexOf(source));
 if(mode!==kind)setMode(kind);else showCatalog();
 start||kind==='live'?choose(item,true):playItem(item);
}

/* ---------- Historial y continuar viendo ---------- */
function remember(c,pos,dur){
 if(!c||c.vod||!list.sid)return;
 const k=key(c),kind=c.ep?'series':mode,old=state.watch.find(r=>r.k===k);
 const r={...old,k,kind,sid:list.sid,name:nameOf(c),at:Date.now()};
 if(c.ep){r.ep=c.ep;r.show=c.show}
 if(dur>0&&Number.isFinite(dur)){r.pos=Math.round(pos);r.dur=Math.round(dur)}
 state.watch=[r,...state.watch.filter(x=>x!==old)].slice(0,200);
 save();
}
let positionSaved=0;
hooks.started=c=>{positionSaved=Date.now();remember(c);shelf()};
hooks.resumeAt=c=>{
 if(c?.startAt!=null)return c.startAt;
 const r=c&&!isContinuousStream()&&state.watch.find(x=>x.k===key(c));
 return IvoryCore.isResumable(r)?Math.max(0,r.pos-5):0;
};
v.addEventListener('timeupdate',()=>{
 if(isContinuousStream()||!playing||Date.now()-positionSaved<5000)return;
 positionSaved=Date.now();remember(current,v.currentTime,v.duration);
});
v.addEventListener('loadedmetadata',()=>{
 const at=hooks.resumeAt(current);
 if(isContinuousStream()||!at||!Number.isFinite(v.duration)||at>=v.duration)return;
 v.currentTime=at;
 toast('Continuando en '+duration(at),'Desde el principio',()=>{v.currentTime=0});
});
function finished(){
 const done=current;
 if(!done||isContinuousStream())return;
 const next=done.next?.();
 if(next){toast('Siguiente episodio: '+next.name);choose(next,true)}
}
v.addEventListener('ended',()=>{if(!isContinuousStream()){remember(current,v.duration,v.duration);finished()}});
hooks.nativeClosed=(pos,dur,ended)=>{if(dur>0)remember(current,ended?dur:pos,dur);if(ended)finished()};
function watched(filter){
 const seen=new Set(),out=[];
 for(const r of state.watch){
  if(!filter(r)||seen.has(r.show||r.k))continue;
  const found=locate(r);
  if(found){seen.add(r.show||r.k);out.push({...found,record:r})}
 }
 return out;
}
function resume({source,item,kind,record}){
 if(!record?.ep){openIn(source,kind,item,true);return}
 const auth=item.episodes?null:credentials(item,source);
 if(!item.episodes&&!auth){openIn(source,kind,item);return}
 closeSheets();
 if(list!==source)load(lists.indexOf(source));
 if(mode!==kind)setMode(kind);else showCatalog();
 choose(episodeItem(item,record.ep,auth),true);
 // Completa la cola de episodios sin retrasar la reproducción.
 const playingNow=current;
 loadSeasons(source,item).then(({episodes})=>linkEpisodes(item,episodes,playingNow,auth)).catch(()=>{});
}
function shelf(){
 const recent=watched(r=>r.kind===mode&&r.sid===list?.sid).slice(0,12),target=id('recent'),catalog=modeItems();
 id('shelfTitle').textContent=recent.length?'Vistos recientemente':'Explorar catálogo';
 id('clear').hidden=!recent.length;
 const entries=recent.length?recent:catalog.slice(1,9).map(item=>({item}));
 target.replaceChildren(...entries.map(e=>el('button',{onclick:()=>e.record?resume(e):playItem(e.item)},tile(e.item),title(e.item))));
 id('shelfTitle').parentElement.hidden=!entries.length;
}
id('clear').onclick=()=>{state.watch=state.watch.filter(r=>r.kind!==mode||r.sid!==list.sid);save();shelf()};

/* ---------- Portada ---------- */
function poster(entry,{sub='',progress=0,onclick}={}){
 const art=el('span',{className:'poster'}),image=tile(entry.item);
 art.append(image);
 if(progress)art.append(el('i',{className:'progress',style:`--p:${Math.round(progress*100)}%`}));
 return el('button',{className:'card '+entry.kind,title:nameOf(entry.item),onclick:onclick||(()=>openIn(entry.source,entry.kind,entry.item))},art,el('b',{},nameOf(entry.item)),el('small',{},sub||entry.item.group||''));
}
let homeTimer=0;
hooks.home=()=>{clearTimeout(homeTimer);homeTimer=setTimeout(drawShelves,120)};
function drawShelves(){
 const box=id('homeShelves');
 if(id('homeView').hidden)return;
 const shelves=[],source=list,add=(name,entries,make=e=>poster(e))=>{if(entries.length)shelves.push(el('section',{className:'home-shelf'},el('h2',{},name),el('div',{className:'cards'},entries.map(make))))};
 if(source?.sid){
  add('Continuar viendo',watched(r=>IvoryCore.isResumable(r)).slice(0,20),e=>poster(e,{progress:e.record.pos/e.record.dur,sub:e.record.ep?`T${e.record.ep.season} · E${e.record.ep.num}`:`Quedan ${Math.max(1,Math.round((e.record.dur-e.record.pos)/60))} min`,onclick:()=>resume(e)}));
  add('Mi selección',state.selection.map(locate).filter(Boolean));
  const wrap=(items,kind)=>items.map(item=>({source,item,kind}));
  const catalog=[...wrap(visibleItems(source,'movies'),'movies'),...wrap(visibleItems(source,'series'),'series')];
  const kindOf=c=>c.series?'series':'movies';
  if(!state.noSuggestions){
   const find=refs=>refs.map(locate).filter(Boolean).map(x=>x.item),favs=new Set(state.fav);
   const liked=[...watched(r=>r.kind!=='live').map(x=>x.item),...catalog.filter(e=>favs.has(key(e.item))).map(e=>e.item)];
   add('Para ti',wrap(IvoryCore.recommend({catalog:catalog.map(e=>e.item),liked,dismissed:find(state.dismissed),preferred:state.genres,keyOf:key})).map(e=>({...e,kind:kindOf(e.item)})));
  }
  add('Añadidos recientemente',catalog.filter(e=>e.item.added).sort((a,b)=>b.item.added-a.item.added).slice(0,20));
  add('Últimos canales',watched(r=>r.kind==='live').slice(0,12));
 }
 box.replaceChildren(...shelves);
}

/* ---------- Fichas de películas y series ---------- */
async function catalogInfo(source,item,action,param,value){
 const auth=credentials(item,source);
 if(!auth||!value)return null;
 const u=new URL(auth.server+'/player_api.php');u.search=new URLSearchParams({username:auth.user,password:auth.password,action,[param]:String(value)});
 return(await netFetch(u.href,{signal:timeLimit(null,20000)})).json();
}
async function loadSeasons(source,show){
 if(show.episodes)return{info:{},episodes:show.episodes};
 const data=await catalogInfo(source,show,'get_series_info','series_id',show.seriesId);
 if(!data)throw Error('Vuelve a conectar Xtream Codes para cargar los episodios');
 const rows=Array.isArray(data.episodes)?data.episodes.flat():Object.entries(data.episodes||{}).flatMap(([season,list])=>(list||[]).map(e=>({season,...e})));
 const episodes=rows.filter(e=>numeric(e.id)).map(e=>({id:String(e.id),ext:extensionOf(e.container_extension),season:Number(e.season)||1,num:Number(e.episode_num)||0,title:String(e.title||e.name||''),plot:e.info?.plot||'',length:e.info?.duration||''}));
 return{info:data.info||{},episodes:episodes.sort((a,b)=>a.season-b.season||a.num-b.num)};
}
function episodeItem(show,ep,auth){
 const saved=ep.url?{url:ep.url,season:ep.season,num:ep.num,title:ep.title}:{id:ep.id,ext:ep.ext,season:ep.season,num:ep.num,title:ep.title};
 return{name:`${show.name} · T${ep.season} E${ep.num}${ep.title&&!ep.title.includes(show.name)?' · '+ep.title:''}`,group:show.group,logo:show.logo,i:show.i,ep:saved,show:key(show),
  ...(ep.url?{url:ep.url}:{xid:'xt-episode:'+auth.server+':'+ep.id,url:`${auth.server}/series/${encodeURIComponent(auth.user)}/${encodeURIComponent(auth.password)}/${ep.id}.${ep.ext}`})};
}
function linkEpisodes(show,episodes,item,auth){
 const at=episodes.findIndex(e=>e.url?e.url===item.ep.url:e.id===item.ep.id);
 const step=d=>()=>{const e=at>=0&&episodes[at+d];return e?linkEpisodes(show,episodes,episodeItem(show,e,auth),auth):null};
 item.next=step(1);item.prev=step(-1);
 return item;
}
hooks.open=c=>{
 if(c.ep||c.vod||mode==='live')return false;
 detailSheet(list,mode,c);
 return true;
};
const inRefs=(name,c)=>state[name].some(r=>r.k===key(c));
function toggleRef(name,c,kind,source){state[name]=inRefs(name,c)?state[name].filter(r=>r.k!==key(c)):[refOf(c,kind,source),...state[name]].slice(0,300);save();hooks.home()}
function detailSheet(source,kind,item){
 const body=sheet('detail',nameOf(item),{wide:true}),alive=()=>body.isConnected&&sheets.detail.open;
 const art=el('div',{className:'detail-art'},tile(item)),meta=el('div',{className:'chips'}),text=el('div',{className:'detail-text'}),actions=el('div',{className:'row wrap'}),episodesBox=el('div'),more=el('div');
 body.append(el('div',{className:'detail'},art,el('div',{className:'grow'},meta,actions,text)),episodesBox,more);
 const describe=(info={})=>{
  const first=(...xs)=>xs.map(x=>Array.isArray(x)?x.join(', '):x).find(x=>x!=null&&String(x).trim()&&String(x)!=='0')||'';
  const rating=Number(first(info.rating,item.rating));
  const facts=[first(String(first(info.releasedate,info.releaseDate,info.release_date)).slice(0,4),item.year),first(info.genre,item.genre),rating>0&&'★ '+rating.toFixed(1),first(info.duration,info.episode_run_time&&info.episode_run_time!=='0'&&info.episode_run_time+' min'),item.group].filter(Boolean);
  meta.replaceChildren(...facts.map(f=>el('span',{},String(f))));
  text.replaceChildren(el('p',{},first(info.plot,info.description,item.plot)||'El proveedor no ha facilitado una sinopsis.'));
  for(const [label,value] of [['Dirección',first(info.director)],['Reparto',first(info.cast,info.actors)]])if(value)text.append(el('p',{},el('strong',{},label+': '),value));
  const extra=first(info.genre);if(extra&&!item.genre)item.genre=extra;
 };
 const drawActions=()=>{
  const r=state.watch.find(x=>x.k===key(item)),resumable=IvoryCore.isResumable(r),last=kind==='series'&&watched(x=>x.show===key(item))[0];
  actions.replaceChildren(...[
   kind==='movies'&&button(resumable?`Continuar en ${duration(r.pos)}`:'Reproducir','play',()=>openIn(source,kind,item,true),{className:'primary'}),
   kind==='movies'&&resumable&&button('Desde el principio','rotate-ccw',()=>openIn(source,kind,{...item,startAt:0},true)),
   last&&button(`Continuar T${last.record.ep.season} E${last.record.ep.num}`,'play',()=>resume(last),{className:'primary'}),
   button(liked(item)?'En favoritos':'Favorito','heart',()=>{state.fav=liked(item)?state.fav.filter(x=>x!==key(item)):[...state.fav,key(item)];save();render();drawActions()},{className:liked(item)?'liked':''}),
   button(inRefs('selection',item)?'Quitar de mi selección':'Mi selección','bookmark',()=>{toggleRef('selection',item,kind,source);drawActions()},{className:inRefs('selection',item)?'on':''}),
   button(inRefs('dismissed',item)?'Volver a sugerir':'No me interesa','thumbs-down',()=>{toggleRef('dismissed',item,kind,source);drawActions()}),
   kind==='movies'&&canDownload()&&button('Descargar','download',()=>download(item))
  ].filter(Boolean));
 };
 describe();drawActions();
 if(kind==='series'){
  episodesBox.append(note('Cargando episodios…'));
  loadSeasons(source,item).then(({info,episodes})=>{
   if(!alive())return;
   describe(info);
   if(!episodes.length){episodesBox.replaceChildren(note('Esta serie no tiene episodios disponibles.'));return}
   const auth=item.episodes?null:credentials(item,source),seasons=[...new Set(episodes.map(e=>e.season))],rows=el('div',{id:'episodeList'});
   const draw=season=>rows.replaceChildren(...episodes.filter(e=>e.season===+season).map(e=>{
    const c=episodeItem(item,e,auth),r=state.watch.find(x=>x.k===key(c)),done=r&&IvoryCore.isFinished(r.pos,r.dur);
    return el('div',{className:'entry'},el('button',{className:'grow episode',onclick:()=>{openIn(source,kind,linkEpisodes(item,episodes,c,auth),true)}},el('b',{},`E${e.num} · ${e.title||'Episodio'}`),el('small',{},[e.length,done?'Visto':IvoryCore.isResumable(r)?'Continuar en '+duration(r.pos):''].filter(Boolean).join(' · '))),
     canDownload()&&button('','download',()=>download(c),{title:'Descargar episodio'}));
   }));
   const last=watched(x=>x.show===key(item))[0]?.record.ep.season,start=seasons.includes(last)?last:seasons[0];
   episodesBox.replaceChildren(el('label',{className:'field'},'Temporada',choiceBox(seasons.map(s=>[s,'Temporada '+s]),start,draw,'Temporada')),rows);draw(start);
  }).catch(e=>{if(alive())episodesBox.replaceChildren(note('No se pudieron cargar los episodios. '+(e.message.startsWith('Vuelve')?e.message+'.':'Comprueba la conexión y vuelve a intentarlo.')))});
 }else{
  const vod=item.xid?.match(/^xt-vod:.*:(\d+)$/)?.[1]||item.url.match(/\/movie\/[^/]+\/[^/]+\/(\d+)\.\w+$/)?.[1];
  catalogInfo(source,item,'get_vod_info','vod_id',vod).then(d=>{if(d?.info&&alive())describe(Array.isArray(d.info)?{}:d.info)}).catch(()=>{});
 }
 const similar=IvoryCore.related(item,visibleItems(source,kind),key);
 if(similar.length)more.append(el('section',{className:'home-shelf'},el('h2',{},'Títulos relacionados'),el('div',{className:'cards'},similar.map(c=>poster({source,kind,item:c},{onclick:()=>detailSheet(source,kind,c)})))));
}

/* ---------- Búsqueda global ---------- */
const searchText=new WeakMap();
function searchable(c){let t=searchText.get(c);if(!t)searchText.set(c,t=[IvoryCore.normalize(nameOf(c)),IvoryCore.normalize(c.group)]);return t}
let searchRun=0;
async function searchAll(query,{kind='',sid=''}={},cancelled=()=>false){
 const needle=IvoryCore.normalize(query),found=[];let n=0;
 for(const source of lists.slice(1)){
  if(sid&&source.sid!==sid)continue;
  for(const k of kind?[kind]:['live','movies','series'])for(const item of visibleItems(source,k)){
   const [t,g]=searchable(item),rank=IvoryCore.searchRank(t,g,needle);
   if(rank>=0)found.push({rank,source,kind:k,item});
   if(++n%4000===0){await new Promise(r=>setTimeout(r));if(cancelled())return null}
  }
 }
 return found.sort((a,b)=>a.rank-b.rank);
}
function resultRow(entry,onclick){
 return el('button',{className:'entry result',onclick:onclick||(()=>openIn(entry.source,entry.kind,entry.item))},tile(entry.item),el('span',{className:'txt grow'},el('b',{},nameOf(entry.item)),el('small',{},[modeLabel[entry.kind],entry.item.group,lists.length>2&&entry.source.name].filter(Boolean).join(' · '))));
}
function searchSheet(){
 const body=sheet('search','Buscar en todas las listas',{wide:true}),input=el('input',{type:'search',placeholder:'Título, canal o carpeta','aria-label':'Buscar'}),out=el('div',{className:'scroll'}),info=el('small',{role:'status'});
 const filters={kind:'',sid:''};let timer=0;
 const run=async()=>{
  const turn=++searchRun,query=input.value;
  if(IvoryCore.normalize(query).length<2){out.replaceChildren();info.textContent=lists.length>1?'Escribe al menos dos letras.':'Añade una lista para buscar.';return}
  info.textContent='Buscando…';
  const found=await searchAll(query,filters,()=>turn!==searchRun);
  if(!found||turn!==searchRun)return;
  info.textContent=found.length>200?'Primeros 200 de '+found.length+' resultados':found.length===1?'1 resultado':found.length+' resultados';
  out.replaceChildren(...found.slice(0,200).map(e=>resultRow(e)));
 };
 input.oninput=()=>{clearTimeout(timer);timer=setTimeout(run,220)};
 body.append(el('label',{className:'box',icon:'search'},input),el('div',{className:'row wrap'},choiceBox([['','Todo'],...Object.entries(modeLabel)],'',v=>{filters.kind=v;run()},'Tipo'),lists.length>2&&choiceBox([['','Todas las listas'],...lists.slice(1).map(l=>[l.sid,l.name])],'',v=>{filters.sid=v;run()},'Lista'),info),out);
 run();input.focus();
}
id('searchBtn').onclick=searchSheet;

/* ---------- Filtros y orden ---------- */
const filters={live:{},movies:{},series:{}};
hooks.sort=items=>{
 const active=Object.values(filters[mode]).some(x=>x&&x!=='default');
 id('filterBtn').classList.toggle('on',active);
 return active?IvoryCore.filterItems(items,filters[mode]):items;
};
id('filterBtn').onclick=()=>{
 const body=sheet('filters','Ordenar y filtrar · '+modeLabel[mode]),f=filters[mode],items=modeItems();
 const set=(name,value)=>{f[name]=value;panel.scrollTop=0;render()},field=(label,control)=>el('label',{className:'field'},label,control);
 body.append(field('Orden',choiceBox([['default','Orden del proveedor'],['name','Nombre (A-Z)'],...(mode==='live'?[]:[['added','Añadidos recientemente'],['rating','Mejor valorados'],['year','Más nuevos por año']])],f.order||'default',v=>set('order',v),'Orden')));
 if(mode!=='live'){
  const genres=[...new Set(items.flatMap(IvoryCore.genresOf))].sort((a,b)=>a.localeCompare(b,'es')),years=[...new Set(items.map(c=>c.year).filter(Boolean))].sort((a,b)=>b-a);
  if(genres.length)body.append(field('Género',choiceBox([['','Todos'],...genres.map(g=>[g,g])],f.genre||'',v=>set('genre',v),'Género')));
  if(years.length)body.append(field('Año',choiceBox([['','Todos'],...years.map(y=>[y,y])],f.year||'',v=>set('year',v),'Año')));
  if(items.some(c=>c.rating))body.append(field('Valoración mínima',choiceBox([['0','Cualquiera'],...[5,6,7,8,9].map(n=>[n,'★ '+n])],f.rating||'0',v=>set('rating',+v),'Valoración')));
  if(!genres.length&&!years.length)body.append(note('El catálogo guardado no incluye género ni año. Actualiza la lista para consultarlos.'));
 }
 body.append(button('Restablecer','rotate-ccw',()=>{filters[mode]={};render();sheets.filters.close()}));
};
