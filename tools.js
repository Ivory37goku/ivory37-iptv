/* Menú, listas, copias cifradas, diagnóstico, apariencia, ayuda, mando a distancia y arranque. */

/* ---------- Mis listas ---------- */
const ago=ms=>{const m=Math.round((Date.now()-ms)/60000);return m<1?'ahora mismo':m<60?`hace ${m} min`:m<2880?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`};
function sourcesSheet(){
 const body=sheet('sources','Mis listas',{wide:true}),real=lists.slice(1);
 body.append(el('div',{className:'row wrap'},button('Añadir Xtream Codes','key-round',()=>{sheets.sources.close();id('xtream').click()},{className:'primary'}),button('Añadir M3U','plus',m3uForm),window.IvoryNetwork?.startPairing&&button('Enviar desde el móvil','qr-code',pairingSheet)));
 if(!real.length)body.append(note('Todavía no tienes listas. Usa una fuente propia y autorizada.'));
 for(const source of real){
  const n=[[source.items,'canales'],[source.movies,'películas'],[source.series,'series']].map(([a,t])=>`${a.length} ${t}`).join(' · ');
  const update=button('Actualizar','refresh-cw',async()=>{update.disabled=true;update.lastChild.textContent='Actualizando…';try{await refreshSource(source);toast('Lista actualizada: '+source.name)}catch(e){toast('No se pudo actualizar. Se conserva el último catálogo. '+(e.message==='auth'?'Revisa la cuenta.':e.message))}if(body.isConnected)sourcesSheet()});
  body.append(el('div',{className:'entry source'+(source===list?' on':'')},el('div',{className:'grow'},el('b',{},source.name),el('small',{},n+(source.updatedAt?' · '+ago(source.updatedAt):''))),
   el('div',{className:'row wrap'},source===list?el('small',{},'En uso'):button('Usar','check',()=>{load(lists.indexOf(source));closeSheets()}),(source.xt||source.m3uUrl)&&update,button('Carpetas','folder',()=>foldersSheet(source,'live')),
    button('','pencil',()=>askForm('Editar lista',[{name:'name',label:'Nombre',value:source.name,max:60},...(source.m3u?[{name:'epg',label:'Dirección XMLTV de la guía (opcional)',value:source.epgUrl,required:false,placeholder:'https://…/guia.xml.gz'}]:[])],'Guardar',async v=>{
     if(v.epg&&!/^https?:\/\//i.test(v.epg))throw Error('La dirección de la guía debe empezar por http:// o https://');
     source.name=v.name.trim()||source.name;if(source.m3u){source.epgUrl=v.epg.trim();xmltvCache.delete(source.sid);epgCache.clear()}
     await persist(source);load(lists.indexOf(list));sourcesSheet();
    }),{title:'Editar'}),
    button('','trash-2',async()=>{if(!confirm(`¿Eliminar «${source.name}» de este dispositivo?`))return;await removeSource(source);sourcesSheet()},{title:'Eliminar'}))));
 }
 body.append(el('label',{className:'field'},'Actualización automática al abrir',choiceBox([[0,'Manual'],[6,'Cada 6 horas'],[24,'Cada día'],[72,'Cada 3 días']],state.refreshHours??24,x=>{state.refreshHours=+x;save()},'Actualización automática')));
}
function m3uForm(){
 askForm('Añadir lista M3U',[{name:'name',label:'Nombre de la lista',max:60},{name:'url',label:'Dirección M3U o M3U8',type:'url',required:false,placeholder:'https://…/lista.m3u'},{name:'file',label:'O elige un archivo del dispositivo',type:'file',accept:'.m3u,.m3u8,audio/x-mpegurl,text/plain',required:false},...(nativeApp?[]:[{name:'remember',label:'Recordar esta lista en este navegador',check:true}])],'Añadir',async v=>{
  const url=v.url.trim();
  if(!url&&!v.file)throw Error('Escribe una dirección o elige un archivo');
  if(url&&!/^https?:\/\//i.test(url))throw Error('La dirección debe empezar por http:// o https://');
  if(v.file&&v.file.size>64*1048576)throw Error('El archivo supera 64 MB');
  await addM3U({name:v.name.trim(),url,text:url?'':await v.file.text(),remember:!!v.remember});
  closeSheets();toast('Lista añadida');
 });
}

/* ---------- Envío desde el móvil (Android TV) ---------- */
function pairingSheet(){
 const body=sheet('pairing','Enviar lista desde el móvil',{onclose:()=>window.IvoryNetwork.stopPairing()});
 const start=async()=>{
  if(!window.qrcode)await new Promise((ok,no)=>{const s=el('script',{src:'qrcode.js',onload:ok,onerror:no});document.head.append(s)});
  const info=JSON.parse(window.IvoryNetwork.startPairing());
  if(info.error)throw Error(info.error);
  const qr=qrcode(0,'M');qr.addData(info.url);qr.make();
  const image=el('img',{className:'qr',alt:'Código QR del enlace local',src:qr.createDataURL(8,16)});
  body.replaceChildren(note('Conecta el móvil a la misma red wifi, escanea el código y rellena el formulario. Los datos viajan cifrados y el enlace caduca a los 5 minutos.'),image,el('p',{className:'mono'},info.url));
 };
 start().catch(e=>body.replaceChildren(note('No se pudo iniciar el envío. '+(e.message||''))));
}
window.pairingReceived=data=>{
 const body=sheet('pairing','Confirma la lista recibida',{onclose:()=>window.IvoryNetwork.stopPairing()}),error=el('output',{role:'alert'});
 const xtream=data.type==='xtream';
 body.append(el('p',{},el('b',{},data.name||'Lista'),' · '+(xtream?'Xtream Codes':'M3U')),el('p',{className:'mono'},xtream?data.server:String(data.url).split('?')[0]),error);
 const accept=button('Guardar lista','check',async()=>{
  accept.disabled=true;error.textContent='Conectando…';
  try{if(xtream)await connectXtream({server:parseServer(data.server),user:data.user,password:data.pass},{name:data.name});else{if(!/^https?:\/\//i.test(data.url))throw Error('Dirección no válida');await addM3U({name:data.name||'Lista M3U',url:data.url})}closeSheets();toast('Lista guardada')}
  catch(e){error.textContent=e.message==='auth'?'Usuario o contraseña incorrectos.':e.message;accept.disabled=false}
 },{className:'primary'});
 body.append(accept);accept.focus();
};

/* ---------- Copias de seguridad ---------- */
const BACKUP_KEYS=['name','accent','cards','fit','refreshHours','noSuggestions','locked','ua','ref'];
function backupPayload(){
 const active=activeProfile();
 return{sources:lists.slice(1).map(source=>{
   const auth=source.xt&&credentials(null,source),extra={name:source.name,kinds:source.kinds,epgUrl:source.epgUrl,replayOffset:source.replayOffset};
   return auth?{type:'xtream',...auth,...extra}:source.m3uUrl?{type:'m3u',url:source.m3uUrl,...extra}:null;
  }).filter(Boolean),
  profiles:state.profiles.map(p=>({id:p.id,name:p.name,data:p===active?Object.fromEntries(PROFILE_DATA.map(k=>[k,state[k]])):p.data||{}})),
  settings:Object.fromEntries(BACKUP_KEYS.filter(k=>k in state).map(k=>[k,state[k]]))};
}
async function saveFile(name,text){
 if(window.IvoryNetwork?.saveFile){window.IvoryNetwork.saveFile(name,text);return}
 const link=el('a',{href:URL.createObjectURL(new Blob([text],{type:'application/octet-stream'})),download:name});
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
function mergeProfile(target,data){
 const union=(a,b,by)=>{const seen=new Set();return[...(a||[]),...(b||[])].filter(x=>{const k=by(x);if(k==null||seen.has(k))return false;seen.add(k);return true})};
 const same=x=>typeof x==='string'?x:null,ref=x=>x&&typeof x.k==='string'?x.k:null;
 for(const k of ['fav','hidden','genres'])target[k]=union(target[k],Array.isArray(data[k])?data[k]:[],same);
 for(const k of ['selection','dismissed'])target[k]=union(target[k],Array.isArray(data[k])?data[k]:[],ref);
 target.watch=union([...(target.watch||[]),...(Array.isArray(data.watch)?data.watch:[])].sort((a,b)=>(b?.at||0)-(a?.at||0)),[],ref).slice(0,200);
}
async function restoreBackup(payload,withSettings){
 for(const p of Array.isArray(payload.profiles)?payload.profiles:[]){
  if(!p?.name)continue;
  let target=state.profiles.find(x=>x.id===p.id&&x.name===p.name)||state.profiles.find(x=>x.name===p.name);
  if(!target){target={id:'p'+Date.now().toString(36)+state.profiles.length,name:String(p.name).slice(0,24),data:{}};state.profiles.push(target)}
  mergeProfile(target===activeProfile()?state:target.data||(target.data={}),p.data||{});
 }
 if(withSettings)for(const k of BACKUP_KEYS)if(payload.settings&&k in payload.settings)state[k]=payload.settings[k];
 if(!Array.isArray(state.locked))state.locked=[];
 save();brand();applyLook();applyFit();changedVisibility();
 const failed=[];
 for(const s of Array.isArray(payload.sources)?payload.sources:[]){
  const sid=s.type==='xtream'?sourceId('xt',s.server,s.user):sourceId('m3u',s.url);
  if(lists.some(l=>l.sid===sid))continue;
  try{
   const source=s.type==='xtream'?await connectXtream({server:parseServer(s.server),user:s.user,password:s.password},{name:s.name}):await addM3U({name:s.name,url:s.url});
   if(s.epgUrl)source.epgUrl=s.epgUrl;
   if(s.replayOffset)source.replayOffset=s.replayOffset;
   if(source.m3u&&s.kinds&&Object.keys(s.kinds).length){source.kinds=s.kinds;await refreshSource(source)}
   await persist(source);
  }catch{failed.push(s.name)}
 }
 return failed;
}
function backupSheet(){
 const body=sheet('backup','Copias de seguridad'),local=lists.slice(1).filter(l=>l.m3u&&!l.m3uUrl).length;
 body.append(note('Guarda tus cuentas, listas por enlace, perfiles, favoritos, historial y ajustes en un archivo cifrado con tu contraseña. El PIN no se incluye.'+(local?` ${local===1?'Una lista añadida':local+' listas añadidas'} desde archivo no se podrá incluir.`:'')),
  button('Exportar copia cifrada','download',()=>askForm('Exportar copia',[{name:'pass',label:'Contraseña (mínimo 8 caracteres)',type:'password',autocomplete:'new-password'},{name:'again',label:'Repetir contraseña',type:'password',autocomplete:'new-password'}],'Exportar',async v=>{
   if(v.pass!==v.again)throw Error('Las contraseñas no coinciden');
   await saveFile('ivory37-copia-'+new Date().toISOString().slice(0,10)+'.ivory',await IvoryCore.encryptBackup(backupPayload(),v.pass));
  },'Guarda la contraseña en un lugar seguro: sin ella no se puede recuperar la copia.'),{className:'primary'}),
  button('Importar copia','archive',()=>askForm('Importar copia',[{name:'file',label:'Archivo de copia',type:'file'},{name:'pass',label:'Contraseña de la copia',type:'password'},{name:'settings',label:'Restaurar también los ajustes',check:true,value:true}],'Restaurar',async v=>{
   if(!v.file||v.file.size>20*1048576)throw Error('Elige un archivo de copia válido');
   const failed=await restoreBackup(await IvoryCore.decryptBackup(await v.file.text(),v.pass),v.settings);
   closeSheets();toast(failed.length?'Copia restaurada. No se pudo conectar: '+failed.join(', '):'Copia restaurada');
  },'Tus listas actuales se conservan; los favoritos y el historial se combinan.')));
}

/* ---------- Diagnóstico ---------- */
async function timed(task){const start=performance.now();const value=await task();return{value,ms:Math.round(performance.now()-start)}}
async function probeChannel(channel){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
 try{const response=await(nativeApp?rawFetch(mediaURL(channel.url,'p',channel),{signal:abort.signal}):fetch(channel.url,{signal:abort.signal}));if(!response.ok)throw Error('HTTP '+response.status);const reader=response.body.getReader(),{value}=await reader.read();reader.cancel().catch(()=>{});if(!value?.length)throw Error('Sin datos')}finally{clearTimeout(timer);abort.abort()}
}
let firstFrame=0,openedAt=0;
v.addEventListener('loadstart',()=>{openedAt=performance.now()});
v.addEventListener('playing',()=>{if(openedAt){firstFrame=Math.round(performance.now()-openedAt);openedAt=0}});
function diagnosticsSheet(){
 const body=sheet('diagnostics','Diagnóstico'),source=list,out=el('div');
 if(!source?.sid){body.append(note('Añade una lista para comprobar su conexión.'));return}
 let sample=false;
 const line=(ok,label,text)=>out.append(el('div',{className:'entry '+(ok?'good':'bad')},el('span',{icon:ok?'check':'x'}),el('div',{className:'grow'},el('b',{},label),el('small',{},text))));
 const run=button('Iniciar diagnóstico','activity',async()=>{
  run.disabled=true;out.replaceChildren();
  try{
   const auth=source.xt&&credentials(null,source);
   if(auth){
    const u=new URL(auth.server+'/player_api.php');u.search=new URLSearchParams({username:auth.user,password:auth.password});
    try{
     const {value,ms}=await timed(async()=>(await netFetch(u.href,{signal:timeLimit(null,15000)})).json()),info=value.user_info||{};
     line(true,'Servidor',`Respondió en ${ms} ms`);
     line(Number(info.auth)===1&&(!info.status||/^active$/i.test(info.status)),'Cuenta',[info.status||'Activa',Number(info.exp_date)?'caduca el '+new Date(info.exp_date*1000).toLocaleDateString('es'):'sin fecha de caducidad'].join(' · '));
     if(info.max_connections)line(Number(info.active_cons||0)<Number(info.max_connections),'Conexiones',`${info.active_cons||0} en uso de ${info.max_connections}`);
    }catch(e){line(false,'Servidor','No respondió correctamente · '+(e.name==='TimeoutError'?'tiempo agotado':e.message))}
   }else if(source.m3uUrl){
    try{const {ms}=await timed(()=>probeChannel({url:source.m3uUrl}));line(true,'Lista M3U',`Respondió en ${ms} ms`)}catch(e){line(false,'Lista M3U','No disponible · '+e.message)}
   }
   if(sample){
    if(playing)choose(current,false);
    const channels=visibleItems(source,'live'),picks=[...new Set([0,.5,.99].map(x=>channels[Math.floor(channels.length*x)]).filter(Boolean))];
    for(const c of picks)try{const {ms}=await timed(()=>probeChannel(c));line(true,nameOf(c),`Envió datos en ${ms} ms`)}catch(e){line(false,nameOf(c),e.name==='AbortError'?'Sin respuesta en 10 s':e.message)}
   }
   if(firstFrame)line(true,'Última reproducción',`Imagen en ${(firstFrame/1000).toFixed(1)} s`);
  }finally{run.disabled=false}
 },{className:'primary'});
 body.append(el('p',{},el('b',{},source.name)),check('Probar hasta tres canales de muestra',false,on=>{sample=on}),run,out,note('Una respuesta correcta confirma el acceso de red. La reproducción también depende del formato y del dispositivo.'));
}

/* ---------- Apariencia ---------- */
const accents=[['#ff8047','Naranja'],['#46b3ff','Azul'],['#a78bfa','Violeta'],['#34d399','Verde'],['#fbbf24','Dorado'],['#fb7185','Rosa']];
function applyLook(){
 if(accents.some(a=>a[0]===state.accent))document.body.style.setProperty('--a',state.accent);else document.body.style.removeProperty('--a');
 document.body.dataset.cards=['small','large'].includes(state.cards)?state.cards:'';
 document.body.classList.toggle('no-motion',!!state.noMotion);
 document.body.style.backgroundImage=/^data:image\//.test(state.wallpaper||'')?`linear-gradient(#090c14c8,#090c14e6),url("${state.wallpaper}")`:'';
}
async function shrink(file){
 const image=await createImageBitmap(file).catch(()=>{throw Error('La imagen no es válida')}),k=Math.min(1,1600/Math.max(image.width,image.height));
 const canvas=el('canvas',{width:Math.round(image.width*k),height:Math.round(image.height*k)});canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 return canvas.toDataURL('image/jpeg',.78);
}
function lookSheet(){
 const body=sheet('look','Apariencia y sugerencias'),set=(k,value)=>{state[k]=value;save();applyLook()},field=(label,control)=>body.append(el('label',{className:'field'},label,control));
 field('Color principal y del foco',choiceBox(accents,state.accent||accents[0][0],x=>set('accent',x),'Color'));
 field('Tamaño de las tarjetas',choiceBox([['small','Compacto'],['','Normal'],['large','Grande']],state.cards||'',x=>set('cards',x),'Tamaño'));
 body.append(check('Reducir animaciones',!!state.noMotion,on=>set('noMotion',on)));
 body.append(el('div',{className:'row wrap'},button('Elegir imagen de fondo','palette',()=>askForm('Imagen de fondo',[{name:'file',label:'Imagen',type:'file',accept:'image/*'}],'Usar imagen',async v=>{if(!v.file)throw Error('Elige una imagen');set('wallpaper',await shrink(v.file))})),state.wallpaper&&button('Quitar fondo','trash-2',()=>{delete state.wallpaper;save();applyLook();lookSheet()}),button('Nombre y logo','pencil',()=>{sheets.look.close();id('settings').click()})));
 body.append(el('h3',{},'Sugerencias del perfil'),check('Mostrar «Para ti» en la portada',!state.noSuggestions,on=>{state.noSuggestions=!on;save();hooks.home()}));
 const counts=new Map();
 for(const kind of ['movies','series'])for(const c of visibleItems(list,kind))for(const g of IvoryCore.genresOf(c))counts.set(g,(counts.get(g)||0)+1);
 const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,24).map(x=>x[0]);
 if(top.length)body.append(note('Géneros que quieres potenciar:'),el('div',{className:'genres'},top.map(g=>check(g,state.genres.includes(g),on=>{state.genres=on?[...state.genres,g]:state.genres.filter(x=>x!==g);save();hooks.home()}))));
 if(state.dismissed.length)body.append(button(`Recuperar ${state.dismissed.length} descartados`,'rotate-ccw',()=>{state.dismissed=[];save();hooks.home();lookSheet()}));
}

/* ---------- Ayuda ---------- */
const helpTopics=[
 ['Añadir una lista','Menú › Mis listas. Puedes conectar varias cuentas Xtream Codes y listas M3U por enlace o archivo. En Android TV, «Enviar desde el móvil» muestra un código QR para no escribir con el mando.'],
 ['Guía TV y repeticiones','«Ahora en TV» muestra la emisión actual y la siguiente. En «Por canal» puedes elegir el día, pedir avisos y ver repeticiones si tu proveedor guarda archivo. Si la repetición empieza a otra hora, cambia el ajuste de hora del servidor.'],
 ['Películas y series','La ficha muestra sinopsis, reparto y títulos relacionados. La reproducción continúa donde la dejaste y pasa sola al siguiente episodio.'],
 ['Búsqueda y filtros','La búsqueda recorre todas tus listas y tolera tildes y pequeñas erratas. El icono de filtro del catálogo ordena y limita por género, año o valoración.'],
 ['Perfiles y control parental','Cada perfil guarda sus favoritos, historial y carpetas ocultas. El PIN oculta las categorías para adultos y las que protejas en Carpetas.'],
 ['Mando y teclado','Flechas para moverte, Aceptar para abrir y Atrás para volver. En pantalla completa, arriba y abajo cambian de canal, los números van al canal, y en películas izquierda y derecha saltan 10 segundos.'],
 ['Multivista y alternativas','Desde un canal en directo puedes ver 2 o 4 a la vez, o buscar otra versión si se corta. Cada pantalla ocupa una conexión de tu cuenta.'],
 ['Copias de seguridad','Exporta un archivo cifrado y restáuralo en otro dispositivo con la misma contraseña.'],
 ['Un canal no funciona','Abre Diagnóstico, prueba canales de muestra y revisa las conexiones en uso y la fecha de caducidad de la cuenta.']];
function helpSheet(){
 const body=sheet('guide-help','Ayuda');
 for(const [name,text] of helpTopics)body.append(el('details',{},el('summary',{},name),el('p',{},text)));
}

/* ---------- Menú ---------- */
function menuSheet(){
 const body=sheet('menu','Menú'),p=activeProfile();
 const item=(icon,fn)=>button('',icon,()=>{sheets.menu.close();fn()},{className:'menu-item'});
 const grid=el('div',{className:'menu-grid'});
 for(const [label,icon,sub,fn] of [
  ['Mis listas','list-video',lists.length-1?`${lists.length-1} guardada${lists.length===2?'':'s'}`:'Añade la primera',sourcesSheet],
  ['Perfiles','user-round',p.name,profilesSheet],
  ['Guía TV','calendar-days','Programación y avisos',()=>guideSheet({tab:'now'})],
  ['Carpetas','folder','Ocultar y organizar',()=>foldersSheet()],
  canDownload()&&window.IvoryNetwork?.downloads&&['Descargas','download','Ver sin conexión',downloadsSheet],
  ['Multivista','grid-2x2','2 o 4 canales a la vez',()=>multiSheet(mode==='live'&&current?.url?[current]:[])],
  ['Control parental','shield',state.pin?(unlocked?'Desbloqueado':'Activo'):'Sin PIN',parentalSheet],
  ['Copias','archive','Exportar e importar',backupSheet],
  ['Apariencia','palette','Color, fondo y sugerencias',lookSheet],
  ['Diagnóstico','activity','Comprobar la conexión',diagnosticsSheet],
  ['Ayuda','circle-help','Cómo se usa',helpSheet]
 ].filter(Boolean)){const b=item(icon,fn);b.append(el('span',{},el('b',{},label),el('small',{},sub)));grid.append(b)}
 body.append(grid);
}
id('menuBtn').onclick=menuSheet;

/* ---------- Mando a distancia y teclado ---------- */
const onTV=!!window.IvoryNetwork?.isTv?.();
if(onTV)document.body.classList.add('tv');
const ARROWS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
function moveFocus([dx,dy]){
 const root=[...document.querySelectorAll('dialog[open]')].pop()||document;
 const from=document.activeElement&&root.contains(document.activeElement)&&document.activeElement!==document.body?document.activeElement:null;
 const targets=[...root.querySelectorAll('button,input,select,a[href],summary')].filter(n=>!n.disabled&&n!==from&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
 if(!from){targets[0]?.focus();return}
 const a=from.getBoundingClientRect(),mid=r=>[(r.left+r.right)/2,(r.top+r.bottom)/2],[ax,ay]=mid(a);
 let best=null,score=Infinity;
 for(const n of targets){
  const r=n.getBoundingClientRect(),[x,y]=mid(r);
  const along=dx?(dx>0?r.left-a.right:a.left-r.right):(dy>0?r.top-a.bottom:a.top-r.bottom);
  if(along<-4||(x-ax)*dx+(y-ay)*dy<=0)continue;
  const gap=dx?Math.max(0,r.top-a.bottom,a.top-r.bottom):Math.max(0,r.left-a.right,a.left-r.right);
  const s=Math.max(0,along)+gap*4+(dx?Math.abs(y-ay):Math.abs(x-ax))*.3;
  if(s<score){score=s;best=n}
 }
 if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest',inline:'nearest',behavior:state.noMotion||onTV?'auto':'smooth'})}
}
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return;
 const target=e.target,typing=target.matches?.('input:not([type=checkbox]):not([type=range]):not([type=file]),textarea'),range=target.matches?.('input[type=range]'),dialog=document.querySelector('dialog[open]');
 const use=fn=>{e.preventDefault();fn()};
 if(e.key==='MediaPlayPause')return use(toggle);
 if(!dialog&&!id('catalogView').hidden){
  if(['ChannelUp','PageUp'].includes(e.key)&&!typing&&(isFull()||e.key==='ChannelUp'))return use(()=>step(1));
  if(['ChannelDown','PageDown'].includes(e.key)&&!typing&&(isFull()||e.key==='ChannelDown'))return use(()=>step(-1));
  if(e.key==='MediaTrackNext')return use(()=>step(1));
  if(e.key==='MediaTrackPrevious')return use(()=>step(-1));
  if(e.key==='MediaRewind')return use(()=>jump(-10));
  if(e.key==='MediaFastForward')return use(()=>jump(10));
  if(isFull()){
   const hidden=id('screen').classList.contains('idle')||!id('screen').contains(target)||target===id('screen');
   if(/^\d$/.test(e.key)&&mode==='live')return use(()=>typeDigit(e.key));
   // Con los controles ocultos las flechas actúan sobre la emisión; visibles, mueven el foco.
   if(hidden){
    if(mode==='live'&&!current?.vod&&(e.key==='ArrowUp'||e.key==='ArrowDown'))return use(()=>step(e.key==='ArrowUp'?1:-1));
    if(canSeek()&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return use(()=>jump(e.key==='ArrowLeft'?-10:10));
    if(e.key==='Enter'||e.key===' ')return use(()=>{wakeControls();id('toggle').focus()});
   }
   wakeControls();
  }
 }
 const dir=ARROWS[e.key];
 if(!dir)return;
 if((typing||range)&&dir[0])return;
 if(target.matches?.('select')&&!onTV)return;
 // En escritorio las flechas siguen desplazando la página hasta que se usa el teclado sobre un control.
 if(!onTV&&!dialog&&(!document.activeElement||document.activeElement===document.body))return;
 use(()=>moveFocus(dir));
});
// Botón Atrás de Android: devuelve true si ya se ha usado.
window.ivoryBack=()=>{
 const dialog=[...document.querySelectorAll('dialog[open]')].pop();
 if(dialog){dialog.close();return true}
 if(inNativeFullscreen()){exitNativeFullscreen();return true}
 if(id('homeView').hidden){choose(current,false);showHome();return true}
 return false;
};

/* ---------- Arranque ---------- */
document.querySelectorAll('.web-only').forEach(n=>{n.hidden=nativeApp});
applyLook();
restoreSources().then(async()=>{
 checkReminders();
 const pendingReminder=window.IvoryNetwork?.pendingReminder?.();
 if(pendingReminder)openReminder(pendingReminder);
 if(onTV)document.querySelector('.home-card')?.focus();
 const hours=state.refreshHours??24;
 if(!hours)return;
 await new Promise(r=>setTimeout(r,8000));
 for(const source of lists.slice(1)){
  if(Date.now()-(source.updatedAt||0)<hours*IvoryCore.HOUR||(!source.xt&&!source.m3uUrl)||catalogLoading)continue;
  await refreshSource(source,{silent:true}).catch(()=>{});
 }
});
