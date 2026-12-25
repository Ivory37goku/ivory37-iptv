/* Proveedor simulado (Xtream, M3U y XMLTV) y servidor estático de docs para las pruebas. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const docs=path.join(__dirname,'..','docs'),types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',svg:'image/svg+xml'};
const b64=s=>Buffer.from(s).toString('base64'),pad=n=>String(n).padStart(2,'0');
module.exports=video=>new Promise(done=>{
 const log=[],flags={broken:false};
 const epg=()=>{const hour=3600000,now=Math.floor(Date.now()/hour)*hour;return Array.from({length:12},(_,i)=>{const s=now+(i-6)*hour,d=new Date(s);return{title:b64('Programa '+(i-6)),description:b64('Descripción ñ'),start:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:00:00`,start_timestamp:String(s/1000),stop_timestamp:String(s/1000+3600),has_archive:i<6?1:0}})};
 const api=u=>{
  if(u.searchParams.get('password')!=='clave')return{user_info:{auth:0}};
  if(flags.broken&&u.searchParams.has('action'))return[];
  const one=u.searchParams.get('series_id');
  switch(u.searchParams.get('action')){
   case null:return{user_info:{auth:1,status:'Active',max_connections:'2',active_cons:'0',exp_date:'1893456000'},server_info:{timezone:'Europe/Madrid'}};
   case'get_live_categories':return[{category_id:'1',category_name:'Generalistas'},{category_id:'2',category_name:'XXX Adultos'}];
   case'get_live_streams':return['La 1 HD','La 1 FHD','Antena 3','<img src=x onerror=window.pwned=1>'].map((name,i)=>({name,stream_id:i+1,category_id:'1',tv_archive:i<2?1:0,tv_archive_duration:'7'})).concat({name:'Canal Prohibido',stream_id:99,category_id:'2'});
   case'get_vod_categories':return[{category_id:'5',category_name:'Cine'}];
   case'get_vod_streams':return[['Acción Total',2024,'Acción',8.1],['Comedia Loca',2021,'Comedia',6],['Segunda Acción',2020,'Acción, Drama',7]].map(([name,year,genre,rating],i)=>({name,year,genre,rating,stream_id:200+i,category_id:'5',container_extension:'webm',added:String(1700000000+i)}));
   case'get_vod_info':return{info:{plot:'Una sinopsis de prueba.',director:'Dirección Uno',cast:'Actriz Dos',duration:'01:40:00',genre:'Acción'}};
   case'get_series_categories':return[{category_id:'7',category_name:'Dramas'}];
   case'get_series':return[{name:'Serie Uno',series_id:300,category_id:'7',genre:'Drama',plot:'Trama'}];
   case'get_series_info':return one==='300'?{info:{},episodes:{1:[{id:'401',episode_num:1,title:'Piloto',container_extension:'webm'},{id:'402',episode_num:2,title:'Segundo',container_extension:'webm'}]}}:{};
   case'get_short_epg':return{epg_listings:epg().slice(6,8)};
   case'get_simple_data_table':return{epg_listings:epg()};
  }
  return[];
 };
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');log.push(req.url);
  const send=(body,type,code=200)=>{res.writeHead(code,{'Content-Type':type,'Access-Control-Allow-Origin':'*'});res.end(body)};
  if(u.pathname==='/player_api.php')return send(JSON.stringify(api(u)),'application/json');
  if(u.pathname==='/lista.m3u')return send(`#EXTM3U url-tvg="http://${req.headers.host}/guia.xml.gz"\n#EXTINF:-1 tvg-id="uno" group-title="Nacional",La 1 SD\nhttp://${req.headers.host}/m/1.m3u8\n#EXTINF:-1 group-title="Pelis",Mi peli\nhttp://${req.headers.host}/m/peli.webm\n`,'audio/x-mpegurl');
  if(u.pathname==='/guia.xml.gz'){const f=d=>d.toISOString().replace(/[-:T]/g,'').slice(0,14)+' +0000';return send(zlib.gzipSync(`<tv><programme channel="uno" start="${f(new Date(Date.now()-600000))}" stop="${f(new Date(Date.now()+600000))}"><title>Desde XMLTV</title></programme></tv>`),'application/gzip')}
  if(/\.webm$/.test(u.pathname)){
   const m=/bytes=(\d+)-(\d*)/.exec(req.headers.range||''),from=m?+m[1]:0,to=m&&m[2]?+m[2]:video.length-1;
   res.writeHead(m?206:200,{'Content-Type':'video/webm','Accept-Ranges':'bytes','Content-Length':to-from+1,...(m?{'Content-Range':`bytes ${from}-${to}/${video.length}`}:{})});return res.end(video.subarray(from,to+1));
  }
  const file=path.join(docs,path.normalize(u.pathname==='/'?'/index.html':u.pathname));
  if(!file.startsWith(docs+path.sep)||!fs.existsSync(file))return send('','text/plain',404);
  send(fs.readFileSync(file),types[file.split('.').pop()]||'application/octet-stream');
 });
 server.listen(0,'127.0.0.1',()=>done({server,log,flags,base:'http://127.0.0.1:'+server.address().port}));
});
