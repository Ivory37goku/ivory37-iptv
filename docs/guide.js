/* Guía TV: programación Xtream y XMLTV, repeticiones y recordatorios. */
const epgCache=new Map(),xmltvCache=new Map();
const EPG_TTL=10*60000;

async function xmltvFor(source){
 const hit=xmltvCache.get(source.sid);
 if(hit&&Date.now()-hit.at<2*IvoryCore.HOUR)return hit.data;
 const data=readXmltv(source);
 xmltvCache.set(source.sid,{at:Date.now(),data});
 data.catch(()=>xmltvCache.delete(source.sid));
 return data;
}
async function readXmltv(source){
 const response=await netFetch(source.epgUrl,{signal:timeLimit(null,180000)});
 const days=Math.min(7,Math.max(1,...source.items.slice(0,20000).map(c=>c.archive||0)));
 const parser=IvoryCore.xmltvParser({ids:new Set(source.items.map(c=>c.tvg).filter(Boolean)),names:new Set(source.items.map(c=>IvoryCore.channelKey(c.name))),from:Date.now()-days*IvoryCore.DAY,to:Date.now()+3*IvoryCore.DAY});
 const reader=response.body.getReader(),first=await reader.read();
 let body=new ReadableStream({start(c){if(first.value)c.enqueue(first.value);if(first.done)c.close()},async pull(c){const {done,value}=await reader.read();done?c.close():c.enqueue(value)},cancel(r){return reader.cancel(r)}});
 // Muchas guías se publican como .gz sin declararlo en las cabeceras.
 if(first.value?.[0]===0x1f&&first.value[1]===0x8b)body=body.pipeThrough(new DecompressionStream('gzip'));
 const text=body.pipeThrough(new TextDecoderStream()).getReader();
 for(;;){const {done,value}=await text.read();if(done)break;parser.push(value)}
 return parser.end();
}
// «full» pide el día completo y el archivo; si no, solo ahora y después.
async function programsOf(source,channel,full=false){
 const id=source.sid+'|'+key(channel)+(full?'|full':''),hit=epgCache.get(id);
 if(hit&&Date.now()-hit.at<EPG_TTL)return hit.data;
 const work=(async()=>{
  const stream=source.xt&&String(channel.xid||'').match(/^xt-live:.*:(\d+)$/)?.[1];
  if(stream){
   if(full){
    const rows=IvoryCore.parseXtreamEpg(await catalogInfo(source,channel,'get_simple_data_table','stream_id',stream).catch(()=>null));
    if(rows.length)return rows;
   }
   return IvoryCore.parseXtreamEpg(await catalogInfo(source,channel,'get_short_epg','stream_id',stream));
  }
  if(!source.epgUrl)return [];
  const {programs,idByName}=await xmltvFor(source);
  return programs.get(channel.tvg)||programs.get(idByName.get(IvoryCore.channelKey(channel.name)))||[];
 })();
 if(epgCache.size>600)epgCache.delete(epgCache.keys().next().value);
 epgCache.set(id,{at:Date.now(),data:work});
 work.catch(()=>epgCache.delete(id));
 return work;
}
// Cola corta para no saturar al proveedor al recorrer la lista.
const epgQueue=[];let epgRunning=0;
function queueEpg(task){
 epgQueue.push(task);
 const pump=()=>{while(epgRunning<3&&epgQueue.length){epgRunning++;Promise.resolve(epgQueue.shift()()).catch(()=>{}).finally(()=>{epgRunning--;pump()})}};
 pump();
}
const ratio=(p,now=Date.now())=>Math.min(1,Math.max(0,(now-p.start)/(p.end-p.start)));
const nowBar=p=>el('i',{className:'progress',style:`--p:${Math.round(ratio(p)*100)}%`});

/* Ahora y después bajo el reproductor */
let epgTimer=0;
async function showNow(channel){
 clearTimeout(epgTimer);
 const box=id('epgNow'),source=list;
 if(mode!=='live'||!channel||channel.vod||!source?.sid){box.hidden=true;box.replaceChildren();return}
 let programs=[];
 try{programs=await programsOf(source,channel)}catch{}
 if(!current||key(current)!==key(channel)||mode!=='live')return;
 const {now,next}=IvoryCore.nowNext(programs);
 box.hidden=!now&&!next;
 box.replaceChildren(...[now&&el('div',{},el('small',{},`AHORA · ${clock(now.start)} - ${clock(now.end)}`),el('b',{},now.title),nowBar(now)),next&&el('div',{},el('small',{},'DESPUÉS · '+clock(next.start)),el('b',{},next.title))].filter(Boolean));
 showZap(channel,now,next);
 epgTimer=setTimeout(()=>showNow(channel),60000);
}

/* Programa actual en la lista de canales, solo para las filas visibles */
const rowChannels=new WeakMap();
const rowObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue;
  const row=entry.target,{channel,source}=rowChannels.get(row);
  rowObserver.unobserve(row);
  queueEpg(async()=>{
   if(!row.isConnected)return;
   const {now}=IvoryCore.nowNext(await programsOf(source,channel));
   const small=row.querySelector('small');
   if(now&&small){small.textContent=now.title;row.querySelector('.txt').append(nowBar(now))}
  });
 }
},{root:panel});
hooks.listed=(channel,row)=>{
 if(mode!=='live'||!list?.sid||(!list.xt&&!list.epgUrl))return;
 rowChannels.set(row,{channel,source:list});rowObserver.observe(row);
};

/* ---------- Repeticiones ---------- */
function replay(source,channel,program){
 const url=IvoryCore.replayURL(channel,program,{credentials:source.xt?credentials(channel,source):null,offset:Number(source.replayOffset||0)});
 openIn(source,'live',channel);
 choose({...channel,name:program.title,group:`${channel.name} · ${dayName(program.start)} ${clock(program.start)}`,url,xid:'replay:'+key(channel)+':'+program.start,hls:/\.m3u8/i.test(url),nativeType:'',vod:true},true);
}

/* ---------- Recordatorios ---------- */
if(!Array.isArray(state.reminders))state.reminders=[];
const reminderId=(channel,program)=>IvoryCore.hash(key(channel)+program.start);
function toggleReminder(source,channel,program){
 const rid=reminderId(channel,program),exists=state.reminders.some(r=>r.id===rid);
 if(exists){removeReminder(rid);toast('Recordatorio eliminado');return}
 state.reminders.push({...refOf(channel,'live',source),id:rid,title:program.title,start:program.start});
 state.reminders.sort((a,b)=>a.start-b.start);save();
 if(window.IvoryNetwork?.scheduleReminder)window.IvoryNetwork.scheduleReminder(rid,program.title,nameOf(channel),program.start);
 else if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();
 toast(window.IvoryNetwork?.scheduleReminder?'Te avisaremos aunque la aplicación esté cerrada.':'Te avisaremos si la aplicación sigue abierta.');
}
function removeReminder(rid){state.reminders=state.reminders.filter(r=>r.id!==rid);save();window.IvoryNetwork?.cancelReminder?.(rid)}
function openReminder(rid){
 const r=state.reminders.find(x=>x.id===rid),found=r&&locate(r);
 if(r)removeReminder(rid);
 if(found)openIn(found.source,'live',found.item);else toast('No se encontró el canal del recordatorio.');
}
window.openReminder=openReminder;
function checkReminders(){
 for(const r of [...state.reminders]){
  if(Date.now()<r.start-60000)continue;
  if(Date.now()>r.start+30*60000){removeReminder(r.id);continue}
  if(r.shown)continue;
  r.shown=true;save();
  toast(`${r.title} empieza en ${r.name}`,'Ver canal',()=>openReminder(r.id));
  if(!window.IvoryNetwork?.scheduleReminder&&'Notification' in window&&Notification.permission==='granted'){const n=new Notification(r.title,{body:'Empieza en '+r.name});n.onclick=()=>{window.focus();openReminder(r.id)}}
 }
}
setInterval(checkReminders,20000);

/* ---------- Ventana de la guía ---------- */
let guideView={tab:'now',group:'',query:'',archive:false,channel:null};
function guideSheet(options={}){
 Object.assign(guideView,options);
 const source=list,body=sheet('guide','Guía TV',{wide:true});
 if(!source?.sid){body.append(note('Añade una lista para consultar la programación.'));return}
 if(!source.xt&&!source.epgUrl)body.append(note('Esta lista M3U no indica una dirección XMLTV (url-tvg). Puedes añadirla en Mis listas.'));
 const tab=(name,label)=>button(label,null,()=>guideSheet({tab:name}),{className:guideView.tab===name?'on':''});
 body.append(el('div',{className:'tabs'},tab('now','Ahora en TV'),tab('channel','Por canal'),tab('reminders',`Recordatorios (${state.reminders.length})`)));
 if(guideView.tab==='reminders'){remindersView(body);return}
 const channels=visibleItems(source,'live'),box=el('div',{className:'scroll guide-list'}),query=el('input',{type:'search',placeholder:'Buscar canal','aria-label':'Buscar canal',value:guideView.query});
 const hasArchive=channels.some(c=>c.archive);
 if(!hasArchive)guideView.archive=false;
 const groupNames=[...new Set(channels.map(c=>c.group))];
 if(!groupNames.includes(guideView.group)&&guideView.group!=='*fav')guideView.group='';
 const programsBox=el('div',{className:'scroll guide-programs'});
 const draw=()=>{
  const needle=IvoryCore.normalize(guideView.query),favs=new Set(state.fav);
  const shown=channels.filter(c=>(!guideView.group||(guideView.group==='*fav'?favs.has(key(c)):c.group===guideView.group))&&(!guideView.archive||c.archive)&&(!needle||IvoryCore.normalize(c.name).includes(needle)));
  let n=0;box.replaceChildren();box.scrollTop=0;
  const watch=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){watch.unobserve(e.target);e.target.load?.()}},{root:box});
  const more=()=>{for(const end=Math.min(n+60,shown.length);n<end;n++){
   const c=shown[n],line=el('small',{},c.group),row=el('button',{className:'entry result'+(guideView.channel===c?' on':'')},tile(c),el('span',{className:'txt grow'},el('b',{},nameOf(c)),line),c.archive&&el('em',{},'Replay'));
   row.onclick=()=>{guideView.channel=c;if(guideView.tab==='now'){guideSheet({tab:'channel'});return}box.querySelector('.on')?.classList.remove('on');row.classList.add('on');channelPrograms(source,c,programsBox)};
   if(guideView.tab==='now')row.load=()=>queueEpg(async()=>{
    if(!row.isConnected)return;
    const {now,next}=IvoryCore.nowNext(await programsOf(source,c));
    if(now||next)line.replaceWith(...[now&&el('small',{className:'now'},`${clock(now.start)} ${now.title}`),now&&nowBar(now),next&&el('small',{},`${clock(next.start)} ${next.title}`)].filter(Boolean));else line.textContent='Sin programación';
   });
   box.append(row);watch.observe(row);
  }};
  more();box.onscroll=()=>{if(box.scrollTop+box.clientHeight>box.scrollHeight-300)more()};
  if(!shown.length)box.append(note('No hay canales con este filtro.'));
 };
 query.oninput=()=>{guideView.query=query.value;draw()};
 body.append(el('div',{className:'row wrap'},query,choiceBox([['','Todas las carpetas'],['*fav','Favoritos'],...groupNames.map(g=>[g,g])],guideView.group,v=>{guideView.group=v;draw()},'Carpeta'),hasArchive&&check('Solo con repetición',guideView.archive,on=>{guideView.archive=on;draw()})));
 if(guideView.tab==='now')body.append(box);
 else{
  if(!channels.includes(guideView.channel))guideView.channel=channels.includes(current)?current:channels[0];
  body.append(el('div',{className:'guide-split'},box,programsBox));
  if(guideView.channel)channelPrograms(source,guideView.channel,programsBox);
 }
 draw();
}
async function channelPrograms(source,channel,box,day){
 box.channel=channel;box.replaceChildren(note('Consultando la guía…'));
 let programs;
 try{programs=await programsOf(source,channel,true)}catch{if(box.channel===channel)box.replaceChildren(note('No se pudo cargar la guía de este canal.'),button('Reintentar','refresh-cw',()=>channelPrograms(source,channel,box,day)));return}
 if(box.channel!==channel)return;
 const watch=button('Ver canal en directo','play',()=>openIn(source,'live',channel),{className:'primary'}),head=el('div',{className:'row wrap'},el('b',{className:'grow'},nameOf(channel)),watch);
 if(!programs.length){box.replaceChildren(head,note('No hay programación disponible para este canal.'));return}
 const now=Date.now(),days=[...new Set(programs.map(p=>new Date(p.start).toDateString()))],today=new Date().toDateString();
 day=days.includes(day)?day:days.includes(today)?today:days[0];
 const nav=el('div',{className:'row wrap'},choiceBox(days.map(d=>[d,d===today?'Hoy':dayName(Date.parse(d))]),day,v=>channelPrograms(source,channel,box,v),'Día'));
 if(source.xt&&channel.archive)nav.append(choiceBox(Array.from({length:27},(_,i)=>i-12).map(h=>[h,h?`Ajuste ${h>0?'+':''}${h} h`:'Hora del servidor']),source.replayOffset||0,v=>{source.replayOffset=+v;persist(source)},'Ajuste de hora de las repeticiones'));
 const rows=programs.filter(p=>new Date(p.start).toDateString()===day).map(p=>{
  const live=p.start<=now&&p.end>now,reminded=state.reminders.some(r=>r.id===reminderId(channel,p));
  const action=live?button('Ver','play',()=>openIn(source,'live',channel)):p.start>now?button(reminded?'Quitar aviso':'Avisarme','bell',()=>{toggleReminder(source,channel,p);channelPrograms(source,channel,box,day)},{className:reminded?'on':''}):IvoryCore.canReplay(channel,p)?button('Ver repetición','rotate-ccw',()=>replay(source,channel,p)):null;
  return el('div',{className:'entry program'+(live?' on':'')},el('time',{},clock(p.start)),el('div',{className:'grow'},el('b',{},p.title),p.desc&&el('small',{},p.desc),live&&nowBar(p)),action);
 });
 box.replaceChildren(head,nav,...rows);
 box.querySelector('.program.on')?.scrollIntoView({block:'center'});
}
function remindersView(body){
 if(!state.reminders.length)body.append(note('Abre un canal en la guía y pulsa «Avisarme» en un programa futuro.'));
 for(const r of state.reminders)body.append(el('div',{className:'entry'},el('div',{className:'grow'},el('b',{},r.title),el('small',{},`${r.name} · ${dayName(r.start)} ${clock(r.start)}`)),button('','trash-2',()=>{removeReminder(r.id);guideSheet()},{title:'Quitar recordatorio'})));
}
id('guideBtn').onclick=()=>guideSheet({tab:'now'});
