/* Reproductor: barra de posición, zapping, pistas, imagen, alternativas, multivista y descargas. */

/* ---------- Posición ---------- */
const seek=id('seek');let seeking=false;
const canSeek=()=>!isContinuousStream()&&Number.isFinite(v.duration)&&v.duration>0;
function drawSeek(){
 const on=canSeek();id('seekRow').hidden=!on;
 if(!on)return;
 seek.max=v.duration;if(!seeking)seek.value=v.currentTime;
 id('seekNow').textContent=duration(seeking?seek.value:v.currentTime);id('seekEnd').textContent=duration(v.duration);
}
for(const event of ['timeupdate','durationchange','emptied','loadedmetadata'])v.addEventListener(event,drawSeek);
seek.oninput=()=>{seeking=true;drawSeek()};
seek.onchange=()=>{if(canSeek())v.currentTime=+seek.value;seeking=false};
function jump(seconds){if(canSeek()){v.currentTime=Math.min(v.duration-1,Math.max(0,v.currentTime+seconds));wakeControls()}}

/* ---------- Controles que se ocultan en pantalla completa ---------- */
let idleTimer=0;
const isFull=()=>inNativeFullscreen()||document.fullscreenElement===id('screen');
function wakeControls(){
 id('screen').classList.remove('idle');clearTimeout(idleTimer);
 idleTimer=setTimeout(()=>{if(isFull()&&playing&&!document.querySelector('dialog[open]'))id('screen').classList.add('idle')},3500);
}
for(const event of ['pointermove','pointerdown','focusin'])id('screen').addEventListener(event,wakeControls);
v.addEventListener('playing',wakeControls);v.addEventListener('pause',wakeControls);
document.addEventListener('fullscreenchange',wakeControls);

/* ---------- Cambio de canal ---------- */
let previousChannel=null,zapTimer=0,digits='',digitTimer=0;
function showZap(channel,now,next){
 if(!playbackWanted||!isFull())return;
 const box=id('zap');box.hidden=false;
 box.replaceChildren(tile(channel),el('div',{className:'grow'},el('b',{},nameOf(channel)),now&&el('small',{},`${clock(now.start)} ${now.title}`),now&&nowBar(now),next&&el('small',{},`${clock(next.start)} ${next.title}`)));
 clearTimeout(zapTimer);zapTimer=setTimeout(()=>{box.hidden=true},4500);
}
let selected=null;
hooks.choose=(channel,start)=>{
 if(start&&mode==='live'&&!channel?.vod){if(selected&&selected.channel!==channel)previousChannel=selected;selected={channel,source:list}}
 id('zap').hidden=true;seeking=false;drawSeek();v.playbackRate=1;
 drawTools();showNow(channel);
 if(start&&channel&&mode==='live')showZap(channel);
};
function step(d){
 const episode=current?.ep&&(d>0?current.next:current.prev);
 if(current?.ep){const next=episode?.();if(next)choose(next,true);return}
 const from=visible.length?visible:modeItems();
 if(!from.length)return;
 const k=key(current?.vod&&selected?selected.channel:current||{}),at=from.findIndex(c=>key(c)===k);
 playItem(from[at<0?0:(at+d+from.length)%from.length]);
}
id('prev').onclick=()=>step(-1);id('next').onclick=()=>step(1);
const lastChannel=()=>{const p=previousChannel;if(p&&lists.includes(p.source))openIn(p.source,'live',p.channel)};
function typeDigit(d){
 digits=(digits+d).slice(0,5);const box=id('zap');box.hidden=false;box.replaceChildren(el('b',{className:'digits'},digits));
 clearTimeout(digitTimer);clearTimeout(zapTimer);
 digitTimer=setTimeout(()=>{const c=modeItems()[+digits-1];digits='';box.hidden=true;if(c)choose(c,true);else toast('No existe ese número de canal.')},1300);
}

/* ---------- Pistas e imagen ---------- */
const fits=[['contain','Original'],['cover','Rellenar'],['fill','Estirar']];
if(!fits.some(f=>f[0]===state.fit))state.fit='contain';
const applyFit=()=>document.documentElement.style.setProperty('--fit',state.fit);
applyFit();
function optionsSheet(){
 const body=sheet('options','Opciones de reproducción'),field=(label,control)=>body.append(el('label',{className:'field'},label,control));
 const audio=hls?.audioTracks||[],subs=hls?.subtitleTracks||[],levels=hls?.levels||[];
 const named=(t,i)=>[i,[t.name,t.lang&&t.lang!==t.name?t.lang:''].filter(Boolean).join(' · ')||'Pista '+(i+1)];
 if(audio.length>1)field('Audio',choiceBox(audio.map(named),hls.audioTrack,x=>{hls.audioTrack=+x;state.audioLang=audio[x].lang||audio[x].name;save()},'Audio'));
 else if(v.audioTracks?.length>1)field('Audio',choiceBox([...v.audioTracks].map((t,i)=>[i,t.label||t.language||'Pista '+(i+1)]),[...v.audioTracks].findIndex(t=>t.enabled),x=>[...v.audioTracks].forEach((t,i)=>{t.enabled=i===+x}),'Audio'));
 if(subs.length)field('Subtítulos',choiceBox([[-1,'Desactivados'],...subs.map(named)],hls.subtitleTrack,x=>{hls.subtitleTrack=+x;hls.subtitleDisplay=+x>=0;state.subLang=+x<0?'':subs[x].lang||subs[x].name;save()},'Subtítulos'));
 if(levels.length>1)field('Calidad',choiceBox([[-1,'Automática'],...levels.map((l,i)=>[i,l.height?l.height+'p':Math.round(l.bitrate/1000)+' kb/s'])],hls.autoLevelEnabled?-1:hls.currentLevel,x=>{hls.currentLevel=+x},'Calidad'));
 // El HLS nativo del navegador no expone pistas: hls.js se activa solo si se piden, porque exige más permisos al servidor.
 const nativeHls=!hls&&current?.url&&(current.hls||current.nativeType==='hls'||/\.m3u8/i.test(current.url))&&Hls.isSupported();
 if(nativeHls)body.append(button('Buscar pistas de audio, subtítulos y calidad','captions',()=>{
  sheets.options.close();current.wantsTracks=true;choose(current,true);
  hls?.once(Hls.Events.MANIFEST_PARSED,()=>setTimeout(()=>{if(hls)optionsSheet()},400));
 }));
 else if(!audio.length&&!subs.length&&!levels.length)body.append(note('Esta emisión no ofrece pistas seleccionables aquí.'+(nativeApp?' VLC puede mostrar pistas incluidas en el archivo.':'')));
 field('Imagen',choiceBox(fits,state.fit,x=>{state.fit=x;save();applyFit()},'Imagen'));
 if(canSeek())field('Velocidad',choiceBox([.5,.75,1,1.25,1.5,2].map(n=>[n,n+'×']),v.playbackRate,x=>{v.playbackRate=+x},'Velocidad'));
 body.append(el('div',{className:'row wrap'},toolButtons(true)));
}
id('moreBtn').onclick=optionsSheet;
// Recuerda el idioma elegido para las siguientes emisiones.
v.addEventListener('playing',()=>{
 if(!hls||hls.languageApplied)return;
 hls.languageApplied=true;
 const pick=(tracks,lang)=>tracks.findIndex(t=>(t.lang||t.name)===lang);
 if(state.audioLang){const i=pick(hls.audioTracks,state.audioLang);if(i>=0&&i!==hls.audioTrack)hls.audioTrack=i}
 if(state.subLang!=null){const i=state.subLang?pick(hls.subtitleTracks,state.subLang):-1;if(i>=0||!state.subLang){hls.subtitleTrack=i;hls.subtitleDisplay=i>=0}}
});

/* ---------- Acciones bajo el reproductor ---------- */
function toolButtons(inSheet){
 const live=mode==='live',real=!!current?.url,close=fn=>()=>{if(inSheet)sheets.options.close();fn()};
 return [
  real&&canSeek()&&button('10 s','undo-2',()=>jump(-10),{title:'Retroceder 10 segundos'}),
  real&&canSeek()&&button('10 s','redo-2',()=>jump(10),{title:'Avanzar 10 segundos'}),
  previousChannel&&live&&button('Último canal','history',close(lastChannel)),
  real&&live&&!current.vod&&button('Guía del canal','calendar-days',close(()=>guideSheet({tab:'channel',channel:current,group:'',query:'',archive:false}))),
  real&&live&&button('Alternativas','copy',close(alternativesSheet)),
  real&&live&&button('Multivista','grid-2x2',close(()=>multiSheet([current]))),
  real&&!live&&canDownload()&&button('Descargar','download',close(()=>download(current))),
  !inSheet&&real&&button('Audio, subtítulos e imagen','captions',optionsSheet),
  real&&document.pictureInPictureEnabled&&!nativeApp&&button('Ventana flotante','picture-in-picture-2',close(()=>document.pictureInPictureElement?document.exitPictureInPicture():v.requestPictureInPicture().catch(()=>toast('Inicia la reproducción para usar la ventana flotante.'))))
 ].filter(Boolean);
}
const drawTools=()=>id('playerTools').replaceChildren(...toolButtons(false));
v.addEventListener('loadedmetadata',drawTools);

/* ---------- Canales alternativos ---------- */
function alternativesSheet(){
 const channel=current?.vod&&selected?selected.channel:current;
 const body=sheet('alternatives','Alternativas para '+nameOf(channel));
 body.append(note('Coincidencias por nombre en todas tus listas. Comprueba que sea el canal correcto.'));
 const owner=new Map(),all=lists.slice(1).flatMap(source=>visibleItems(source,'live').map(c=>{if(!owner.has(c))owner.set(c,source);return c}));
 const found=IvoryCore.alternatives(channel,all,key);
 body.append(...found.slice(0,60).map(item=>resultRow({source:owner.get(item),kind:'live',item})));
 if(!found.length)body.append(note('No hay otras versiones de este canal.'));
}

/* ---------- Multivista ---------- */
function attachStream(video,channel,light){
 const url=mediaURL(channel.url,'p',channel);let type=channel.nativeType;
 if(!type)type=channel.hls||/\.m3u8/i.test(channel.url)?'hls':/\.ts(\?|$)/i.test(channel.url)?'ts':window.IvoryNetwork?.probe?.(channel.url,channel.ua||state.ua||'',channel.ref||state.ref||'',channel.org||'',state.proxy||'')||'other';
 let engine=null;const failed=()=>video.dispatchEvent(new Event('streamfail'));
 if(type==='ts'&&window.mpegts&&mpegts.getFeatureList().mseLivePlayback){
  engine=mpegts.createPlayer({type:'mpegts',isLive:true,url},{enableStashBuffer:true,liveBufferLatencyChasing:true,liveBufferLatencyMaxLatency:8,liveBufferLatencyMinRemain:2,autoCleanupSourceBuffer:true});
  engine.on(mpegts.Events.ERROR,failed);engine.attachMediaElement(video);engine.load();
 }else if(type==='hls'&&Hls.isSupported()){
  engine=new Hls(light?{autoLevelCapping:0,maxBufferLength:10}:{});
  engine.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)failed()});engine.loadSource(url);engine.attachMedia(video);
 }else{video.src=url;video.onerror=failed}
 video.play().catch(()=>{});
 return()=>{video.onerror=null;engine?.destroy();video.pause();video.removeAttribute('src');video.load()};
}
function multiSheet(initial=[]){
 choose(current,false);
 let slots=[],size=2,light=true;
 const stopAll=()=>{slots.forEach(s=>s.stop?.());slots=[];const awake=playing||playbackWanted;window.IvoryNetwork?.setKeepScreenOn?.(awake);window.ivoryNative?.keepScreenOn?.(awake)};
 const body=sheet('multi','Multivista',{wide:true,onclose:stopAll}),grid=el('div',{className:'multi'}),max=list.account?.max||0;
 window.IvoryNetwork?.setKeepScreenOn?.(true);window.ivoryNative?.keepScreenOn?.(true);
 const channels=lists.slice(1).flatMap(source=>visibleItems(source,'live').map(item=>({source,kind:'live',item})));
 const listen=slot=>slots.forEach(s=>{s.video.muted=s!==slot;s.box.classList.toggle('on',s===slot)});
 const put=(slot,channel)=>{
  slot.stop?.();slot.channel=channel;slot.video.hidden=false;slot.message.textContent='Conectando…';
  slot.stop=attachStream(slot.video,channel,light);slot.label.textContent=nameOf(channel);
 };
 const pick=slot=>{
  const chooser=sheet('pick','Elegir canal'),input=el('input',{type:'search',placeholder:'Buscar canal','aria-label':'Buscar canal'}),out=el('div',{className:'scroll'});
  const draw=()=>{const n=IvoryCore.normalize(input.value),favs=new Set(state.fav),hits=[];
   const pool=n?channels:[...channels.filter(e=>favs.has(key(e.item))),...channels.filter(e=>!favs.has(key(e.item)))];
   for(const e of pool){if(!n||searchable(e.item)[0].includes(n))hits.push(e);if(hits.length>=80)break}
   out.replaceChildren(...hits.map(e=>resultRow(e,()=>{sheets.pick.close();put(slot,e.item);listen(slot)})))};
  input.oninput=draw;draw();chooser.append(el('label',{className:'box',icon:'search'},input),out);input.focus();
 };
 const build=()=>{
  const keep=slots.map(s=>s.channel);slots.forEach(s=>s.stop?.());
  slots=Array.from({length:size},()=>{
   const slot={video:el('video',{playsInline:true,muted:true,hidden:true}),message:el('span',{className:'multi-message'},'Sin canal'),label:el('b',{className:'grow'})};
   slot.video.addEventListener('playing',()=>{slot.message.textContent=''});
   slot.video.addEventListener('streamfail',()=>{slot.message.textContent='No se pudo abrir la emisión'});
   slot.box=el('div',{className:'multi-slot'},el('div',{className:'multi-video'},slot.video,slot.message),el('div',{className:'row'},slot.label,button('','volume-2',()=>listen(slot),{title:'Escuchar esta pantalla'}),button('','search',()=>pick(slot),{title:'Elegir canal'}),button('','maximize',()=>{const c=slot.channel;if(!c)return;const e=channels.find(x=>x.item===c);if(e){stopAll();openIn(e.source,'live',c)}},{title:'Ver solo este canal'})));
   slot.video.onclick=()=>listen(slot);
   return slot;
  });
  grid.className='multi m'+size;grid.replaceChildren(...slots.map(s=>s.box));
  keep.forEach((c,i)=>{if(c&&slots[i])put(slots[i],c)});listen(slots[0]);
 };
 body.append(el('div',{className:'row wrap'},choiceBox([[2,'2 pantallas'],[4,'4 pantallas']],size,x=>{size=+x;build()},'Pantallas'),check('Modo ligero',light,on=>{light=on;build()})),
  note(max===1?'Tu cuenta permite una sola conexión: el proveedor puede rechazar la segunda pantalla.':'Cada pantalla usa una conexión de tu proveedor.'),grid);
 slots=initial.filter(c=>c?.url&&!c.vod).map(channel=>({channel}));build();
}

/* ---------- Descargas ---------- */
const canDownload=()=>!!(window.IvoryNetwork?.download||window.ivoryNative?.download);
async function download(c){
 if(/\.m3u8(\?|$)/i.test(c.url)){toast('Las emisiones HLS no se pueden descargar.');return}
 const name=nameOf(c),ext=new URL(c.url).pathname.match(/\.(\w{2,4})$/)?.[1]||'mp4';
 if(window.IvoryNetwork?.download){
  const error=window.IvoryNetwork.download(c.url,name,ext,c.ua||state.ua||'',c.ref||state.ref||'');
  toast(error||'Descarga iniciada','Ver descargas',downloadsSheet);
 }else{const r=await window.ivoryNative.download(c.url,name+'.'+ext,{ua:c.ua||state.ua||'',ref:c.ref||state.ref||''});if(!r?.ok)toast('No se pudo iniciar la descarga.')}
}
function downloadsSheet(){
 const body=sheet('downloads','Descargas'),box=el('div');
 const label={pending:'En espera',running:'Descargando',paused:'En pausa · esperando red',done:'Disponible sin conexión',failed:'Falló la descarga'};
 const draw=()=>{
  let rows=[];try{rows=JSON.parse(window.IvoryNetwork.downloads())}catch{}
  box.replaceChildren(...rows.map(d=>el('div',{className:'entry'},el('div',{className:'grow'},el('b',{},d.title),el('small',{},[label[d.status],d.total>0&&`${Math.round(d.done/1048576)} de ${Math.round(d.total/1048576)} MB`].filter(Boolean).join(' · ')),d.status!=='done'&&d.total>0&&el('i',{className:'progress',style:`--p:${Math.round(d.done/d.total*100)}%`})),
   d.status==='done'&&button('Reproducir','play',()=>{choose(current,false);if(!window.IvoryNetwork.playDownload(String(d.id)))toast('El archivo ya no está disponible.')}),
   button('','trash-2',()=>{if(confirm(`¿Eliminar «${d.title}»?`)){window.IvoryNetwork.removeDownload(String(d.id));draw()}},{title:'Eliminar descarga'}))));
  if(!rows.length)box.append(note('Abre la ficha de una película o un episodio y pulsa Descargar.'));
 };
 body.append(note('Los vídeos se guardan en el espacio privado de la aplicación y se borran al desinstalarla.'),box);
 draw();const timer=setInterval(()=>box.isConnected&&sheets.downloads.open?draw():clearInterval(timer),2000);
}
