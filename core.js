/* Lógica sin interfaz: búsqueda, listas M3U, guía, repeticiones, recomendaciones y cifrado.
   Se carga en el navegador como IvoryCore y en Node para las pruebas. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.IvoryCore=api;
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const HOUR=3600000,DAY=24*HOUR;

/* ---------- Texto y búsqueda ---------- */
const normalize=text=>String(text??'').toLowerCase().normalize('NFD').replace(/\p{Mn}+/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function hash(text){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(const ch of String(text)){const n=ch.codePointAt(0);a=Math.imul(a^n,2654435761);b=Math.imul(b^n,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
 b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return (4294967296*(2097151&b)+(a>>>0)).toString(36);
}
// Admite una sola letra de diferencia para tolerar erratas.
function closeWord(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue}
  if(++edits>1)return false;
  if(a.length>=b.length)i++;
  if(b.length>=a.length)j++;
 }
 return edits+(a.length-i)+(b.length-j)<=1;
}
// Menor es mejor; -1 significa que no coincide. Recibe textos ya normalizados.
function searchRank(title,group,needle){
 if(!needle)return -1;
 if(title===needle)return 0;
 if(title.startsWith(needle))return 1;
 const tokens=needle.split(' ');
 if(tokens.every(t=>title.includes(t)))return 2;
 if(title.replaceAll(' ','').includes(needle.replaceAll(' ','')))return 3;
 const words=title.split(' ');
 if(tokens.every(t=>words.some(w=>w.includes(t)||closeWord(t,w))))return 4;
 return tokens.every(t=>group.includes(t))?5:-1;
}

/* ---------- Canales equivalentes ---------- */
const channelKey=name=>normalize(name).replace(/^(?:es|esp|spain)\s+(?=\S)/,'').replace(/(?:\s+(?:sd|hd|fhd|uhd|4k|8k|hevc|h265|h264|raw|backup|720p?|1080p?|2160p?))+$/,'').trim();
function alternatives(item,candidates,keyOf){
 const name=channelKey(item.name),own=keyOf(item),seen=new Set([own]);
 if(!name)return [];
 return candidates.filter(c=>{const k=keyOf(c);if(seen.has(k)||channelKey(c.name)!==name)return false;seen.add(k);return true});
}

/* ---------- M3U ---------- */
const EPISODE=/^(.*?)[\s._-]*(?:s(\d{1,2})[\s._-]*e(\d{1,4})|(\d{1,2})x(\d{1,4}))(?!\d)[\s._-]*(.*)$/i;
function groupEpisodes(entries){
 const shows=new Map(),out=[];
 for(const entry of entries){
  const m=entry.name.match(EPISODE);
  const name=m&&m[1].trim();
  if(!name){out.push(entry);continue}
  const id=normalize(name)+'|'+entry.group;
  let show=shows.get(id);
  if(!show){show={name,group:entry.group,logo:entry.logo,series:true,xid:'m3u-show:'+hash(id),episodes:[]};shows.set(id,show);out.push(show)}
  show.episodes.push({season:+(m[2]||m[4]),num:+(m[3]||m[5]),title:m[6].trim(),full:entry.name,url:entry.url,logo:entry.logo});
 }
 for(const show of shows.values())show.episodes.sort((a,b)=>a.season-b.season||a.num-b.num);
 return number(out);
}
const flattenEpisodes=entries=>number(entries.flatMap(e=>e.episodes?e.episodes.map(x=>({name:x.full,group:e.group,logo:x.logo||e.logo,url:x.url})):[e]));
const number=items=>{items.forEach((c,i)=>{c.i=i});return items};
function classify(path,group){
 const route=path.match(/\/(movie|series)\//i)?.[1]?.toLowerCase();
 if(route)return route==='movie'?'movies':'series';
 if(!/\.(mp4|mkv|avi|m4v|mov|webm)$/i.test(path))return 'items';
 return /series|temporada|episodio|tv shows/i.test(group)?'series':'movies';
}
function parseM3U(text,kinds={}){
 const result={items:[],movies:[],series:[],epgUrl:''};
 let meta=null,headers={};
 for(const raw of String(text).replace(/^\uFEFF/,'').split(/\r?\n/)){
  const line=raw.trim();
  if(!line)continue;
  if(/^#EXTM3U/i.test(line)){
   const url=line.match(/(?:url-tvg|x-tvg-url)="?([^"\s]+)/i)?.[1]?.split(',')[0]||'';
   if(/^https?:\/\//i.test(url))result.epgUrl=url;
   continue;
  }
  if(/^#EXTINF/i.test(line)){
   const attrs={};
   for(const m of line.matchAll(/([\w-]+)="([^"]*)"/g))attrs[m[1].toLowerCase()]=m[2];
   // El título empieza tras la primera coma que no está entre comillas.
   const comma=line.replace(/"[^"]*"/g,s=>'_'.repeat(s.length)).indexOf(',');
   meta={attrs,name:(comma>=0?line.slice(comma+1).trim():'')||attrs['tvg-name']||''};headers={};continue;
  }
  if(/^#EXTGRP:/i.test(line)){if(meta)meta.group=line.slice(8).trim();continue}
  if(/^#EXTVLCOPT:/i.test(line)){
   const m=line.match(/^#EXTVLCOPT:http-(user-agent|referrer|origin)=(.*)$/i);
   if(m)headers[{'user-agent':'ua',referrer:'ref',origin:'org'}[m[1].toLowerCase()]]=m[2].trim();
   continue;
  }
  if(line.startsWith('#')||!/^https?:\/\//i.test(line))continue;
  let path;try{path=new URL(line).pathname}catch{meta=null;continue}
  const a=meta?.attrs||{},group=a['group-title']||meta?.group||'Sin categoría';
  const item={name:meta?.name||path.split('/').pop()||'Sin título',group,logo:a['tvg-logo']||'',url:line,...headers};
  if(a['tvg-id'])item.tvg=a['tvg-id'];
  const days=Number(a['catchup-days']||a['tvg-rec']||a.timeshift||0);
  if(a.catchup||a['catchup-type']||days>0){
   item.archive=days||7;item.catchup=(a.catchup||a['catchup-type']||'shift').toLowerCase();
   if(a['catchup-source'])item.catchupSource=a['catchup-source'];
  }
  result[kinds[group]||classify(path,group)].push(item);
  meta=null;headers={};
 }
 number(result.items);number(result.movies);result.series=groupEpisodes(result.series);
 return result;
}

/* ---------- Guía de programación ---------- */
function decodeEpgText(value){
 const text=String(value||'').trim();
 if(!text||text.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(text))return text;
 try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(text),c=>c.charCodeAt(0))).trim()}catch{return text}
}
const stamp=value=>{const n=Number(value);return n>0?(n<1e11?n*1000:n):0};
function parseXtreamEpg(data){
 const rows=Array.isArray(data?.epg_listings)?data.epg_listings:[];
 return rows.map(r=>({
  title:decodeEpgText(r.title)||'Programa sin título',desc:decodeEpgText(r.description),
  start:stamp(r.start_timestamp)||Date.parse(String(r.start||'').replace(' ','T'))||0,
  end:stamp(r.stop_timestamp)||Date.parse(String(r.end||r.stop||'').replace(' ','T'))||0,
  raw:/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(r.start||'')?r.start:'',archive:Number(r.has_archive)===1
 })).filter(p=>p.start&&p.end>p.start).sort((a,b)=>a.start-b.start);
}
function xmltvTime(value){
 const m=String(value||'').match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/);
 if(!m)return 0;
 const offset=m[7]?(m[7][0]==='-'?-1:1)*(+m[7].slice(1,3)*60+ +m[7].slice(3)):0;
 return Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))-offset*60000;
}
const unxml=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(?:#(\d+)|#x([\da-f]+)|(lt|gt|quot|apos|amp));/gi,(_,d,h,n)=>{
 if(n)return{lt:'<',gt:'>',quot:'"',apos:"'",amp:'&'}[n.toLowerCase()];
 const code=d?+d:parseInt(h,16);return code<=0x10ffff?String.fromCodePoint(code):'';
}).trim();
// Procesa el XMLTV por trozos y conserva solo los canales y fechas pedidos: las guías pueden pesar cientos de MB.
function xmltvParser({ids=new Set(),names=new Set(),from=0,to=Infinity}){
 let buffer='';
 const programs=new Map(),idByName=new Map(),accepted=new Set(ids);
 const attr=(tag,name)=>{const m=tag.match(new RegExp('\\s'+name+'=(?:"([^"]*)"|\'([^\']*)\')'));return m?unxml(m[1]??m[2]):''};
 const inner=(xml,tag)=>{const m=xml.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+tag+'>'));return m?unxml(m[1]):''};
 function push(chunk){
  buffer+=chunk;
  const re=/<(channel|programme)\b([^>]*)>([\s\S]*?)<\/\1>/g;let m,last=0;
  while((m=re.exec(buffer))){
   last=re.lastIndex;
   if(m[1]==='channel'){
    const id=attr(m[2],'id');
    for(const n of m[3].matchAll(/<display-name[^>]*>([\s\S]*?)<\/display-name>/g)){
     const name=channelKey(unxml(n[1]));
     if(names.has(name)){accepted.add(id);if(!idByName.has(name))idByName.set(name,id)}
    }
    continue;
   }
   const id=attr(m[2],'channel');
   if(!accepted.has(id))continue;
   const start=xmltvTime(attr(m[2],'start')),end=xmltvTime(attr(m[2],'stop'));
   if(!start||end<=start||end<from||start>to)continue;
   if(!programs.has(id))programs.set(id,[]);
   programs.get(id).push({title:inner(m[3],'title')||'Programa sin título',desc:inner(m[3],'desc'),start,end,raw:'',archive:false});
  }
  buffer=buffer.slice(last);
  if(buffer.length>2000000)buffer=buffer.slice(-100000);
 }
 return{push,end(){for(const list of programs.values())list.sort((a,b)=>a.start-b.start);return{programs,idByName}}};
}
const nowNext=(programs,now=Date.now())=>({now:programs.find(p=>p.start<=now&&p.end>now)||null,next:programs.find(p=>p.start>now)||null});

/* ---------- Repeticiones ---------- */
const pad=n=>String(n).padStart(2,'0');
function canReplay(channel,program,now=Date.now()){
 if(!program||program.end>now||!(channel.archive||program.archive))return false;
 return !channel.archive||program.start>=now-channel.archive*DAY;
}
function replayURL(channel,program,{credentials=null,offset=0,now=Date.now()}={}){
 const seconds=Math.round((program.end-program.start)/1000),minutes=Math.max(1,Math.ceil(seconds/60));
 const utc=Math.floor(program.start/1000),stop=utc+seconds;
 const id=String(channel.xid||'').match(/^xt-live:.*:(\d+)$/)?.[1];
 if(id&&credentials){
  // El servidor espera su propia hora local. La guía suele incluirla en «start»; si falta, se usa la del dispositivo.
  const base=program.raw?Date.parse(program.raw.replace(' ','T')):program.start;
  const d=new Date(base+offset*HOUR);
  const start=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}:${pad(d.getHours())}-${pad(d.getMinutes())}`;
  return `${credentials.server}/timeshift/${encodeURIComponent(credentials.user)}/${encodeURIComponent(credentials.password)}/${minutes}/${start}/${id}.ts`;
 }
 const d=new Date(program.start+offset*HOUR);
 const vars={utc,start:utc,lutc:Math.floor(now/1000),now:Math.floor(now/1000),timestamp:Math.floor(now/1000),utcend:stop,end:stop,duration:seconds,offset:Math.floor(now/1000)-utc,Y:d.getFullYear(),m:pad(d.getMonth()+1),d:pad(d.getDate()),H:pad(d.getHours()),M:pad(d.getMinutes()),S:pad(d.getSeconds())};
 const fill=t=>t.replace(/\$?\{(\w+)(?::(\d+))?\}/g,(all,k,div)=>k in vars?String(div&&+div>0?Math.floor(vars[k]/+div):vars[k]):all);
 const source=channel.catchupSource;
 if(channel.catchup==='append'&&source)return channel.url+fill(source);
 if(source)return fill(source);
 if(channel.catchup==='flussonic'||channel.catchup==='fs')return channel.url.replace(/\/(?:index|video|mono)?[^/]*?(\.m3u8|\.ts|\/mpegts)?(\?.*)?$/,(_,ext,q)=>`/${ext==='.m3u8'?'archive':'timeshift_abs'}-${utc}${ext==='.m3u8'?'-'+seconds+'.m3u8':'.ts'}${q||''}`);
 return channel.url+(channel.url.includes('?')?'&':'?')+`utc=${utc}&lutc=${vars.lutc}`;
}

/* ---------- Catálogo: filtros, relacionados y recomendaciones ---------- */
const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
const genresOf=c=>[...new Set(String(c.genre||'').split(/[,/|;]/).map(g=>g.trim()).filter(Boolean))];
const genreKeys=c=>genresOf(c).map(normalize);
function filterItems(items,{genre='',year='',rating=0,order='default'}={}){
 const g=normalize(genre);
 const out=items.filter(c=>(!g||genreKeys(c).includes(g))&&(!year||String(c.year||'')===String(year))&&(!rating||Number(c.rating||0)>=rating));
 const by={name:(a,b)=>collator.compare(a.name,b.name),added:(a,b)=>(b.added||0)-(a.added||0),rating:(a,b)=>(b.rating||0)-(a.rating||0),year:(a,b)=>(b.year||0)-(a.year||0)}[order];
 return by?out.sort(by):out;
}
function related(anchor,items,keyOf,limit=12){
 const own=keyOf(anchor),genres=new Set(genreKeys(anchor)),scored=[];
 for(const c of items){
  if(keyOf(c)===own)continue;
  const score=genreKeys(c).filter(g=>genres.has(g)).length*3+(c.group===anchor.group?2:0);
  if(score)scored.push([score,c]);
 }
 return scored.sort((a,b)=>b[0]-a[0]||(b[1].added||0)-(a[1].added||0)).slice(0,limit).map(x=>x[1]);
}
function recommend({catalog,liked=[],dismissed=[],preferred=[],keyOf,limit=20}){
 const taste=new Map(),avoid=new Map(),add=(map,key,n)=>map.set(key,(map.get(key)||0)+n);
 for(const c of liked.slice(0,50)){genreKeys(c).forEach(g=>add(taste,g,2));if(c.group)add(taste,'group:'+c.group,1)}
 for(const c of dismissed.slice(0,30))genreKeys(c).forEach(g=>add(avoid,g,1));
 const wanted=new Set(preferred.map(normalize)),skip=new Set([...liked,...dismissed].map(keyOf)),scored=[];
 if(!taste.size&&!wanted.size)return [];
 for(const c of catalog){
  if(skip.has(keyOf(c)))continue;
  let score=taste.get('group:'+c.group)||0;
  for(const g of genreKeys(c))score+=(taste.get(g)||0)+(wanted.has(g)?6:0)-(avoid.get(g)||0);
  if(score>0)scored.push([score+Number(c.rating||0)/10,c]);
 }
 return scored.sort((a,b)=>b[0]-a[0]).slice(0,limit).map(x=>x[1]);
}
const isFinished=(pos,dur)=>dur>0&&(pos/dur>=.95||dur-pos<60&&dur>600);
const isResumable=r=>!!r&&r.dur>0&&r.pos>=30&&!isFinished(r.pos,r.dur);
const isAdult=group=>/(?:^|[^\p{L}])(?:xxx|adult[oa]?s?|porn[oa]?|er[oó]tic[oa]s?)(?![\p{L}])|\+\s?18|18\s?\+/iu.test(String(group||''));

/* ---------- Cifrado de copias y PIN ---------- */
const b64=bytes=>{let s='';for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);return btoa(s)};
const unb64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const ITERATIONS=310000;
async function derive(password,salt,iterations,usage){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits','deriveKey']);
 const params={name:'PBKDF2',salt,iterations,hash:'SHA-256'};
 return usage?crypto.subtle.deriveKey(params,base,{name:'AES-GCM',length:256},false,[usage]):crypto.subtle.deriveBits(params,base,256);
}
async function encryptBackup(payload,password){
 if(String(password).length<8)throw Error('La contraseña debe tener al menos 8 caracteres');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await derive(password,salt,ITERATIONS,'encrypt');
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));
 return JSON.stringify({format:'ivory37-backup',version:1,iterations:ITERATIONS,salt:b64(salt),iv:b64(iv),data:b64(data)});
}
async function decryptBackup(text,password){
 let box;try{box=JSON.parse(text)}catch{}
 if(box?.format!=='ivory37-backup'||box.version!==1||!(box.iterations>=100000&&box.iterations<=5000000))throw Error('El archivo no es una copia de Ivory37 IPTV');
 try{
  const key=await derive(password,unb64(box.salt),box.iterations,'decrypt');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv)},key,unb64(box.data))));
 }catch{throw Error('No se pudo abrir la copia. Revisa la contraseña y el archivo')}
}
async function hashPin(pin,salt=b64(crypto.getRandomValues(new Uint8Array(16)))){
 if(!/^\d{4,8}$/.test(pin))throw Error('El PIN debe tener entre 4 y 8 números');
 return{salt,hash:b64(await derive(pin,unb64(salt),ITERATIONS))};
}
const verifyPin=async(pin,saved)=>/^\d{4,8}$/.test(pin)&&(await hashPin(pin,saved.salt)).hash===saved.hash;

return{HOUR,DAY,normalize,hash,searchRank,channelKey,alternatives,parseM3U,groupEpisodes,flattenEpisodes,number,decodeEpgText,parseXtreamEpg,xmltvParser,nowNext,canReplay,replayURL,genresOf,filterItems,related,recommend,isFinished,isResumable,isAdult,encryptBackup,decryptBackup,hashPin,verifyPin};
});
