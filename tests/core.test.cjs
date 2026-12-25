const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../core.js');
const keyOf=c=>c.xid||c.url;

test('búsqueda: tildes, orden de palabras y erratas',()=>{
 const rank=(t,q,g='')=>C.searchRank(C.normalize(t),C.normalize(g),C.normalize(q));
 assert.equal(rank('El Señor de los Anillos','el senor de los anillos'),0);
 assert.equal(rank('Acción Total','accion'),1);
 assert.equal(rank('Acción Total','total accion'),2);
 assert.equal(rank('La 1 HD','la1'),3);
 assert.equal(rank('Interstellar','interstelar'),4);
 assert.equal(rank('Canal X','deportes','Deportes ES'),5);
 assert.equal(rank('Canal X','cocina'),-1);
 assert.equal(rank('Canal X',''),-1);
});
test('canales alternativos ignoran la calidad pero no el número',()=>{
 assert.equal(C.channelKey('ES: La 1 FHD'),'la 1');
 const a={name:'La 1 HD',xid:'a'};
 const out=C.alternatives(a,[a,{name:'La 1 [FHD]',xid:'b'},{name:'La 2 HD',xid:'c'},{name:'La 1 4K',xid:'b'}],keyOf);
 assert.deepEqual(out.map(keyOf),['b']);
});
test('M3U: atributos, cabeceras, comas, series y archivo',()=>{
 const r=C.parseM3U(`\uFEFF#EXTM3U url-tvg="https://g.test/epg.xml.gz"
#EXTINF:-1 tvg-id="la1" group-title="Noticias, 24h" catchup="default" catchup-days="3" catchup-source="http://x.test/{utc}/{duration}",La 1, HD
#EXTVLCOPT:http-user-agent=UA/1
http://x.test/live/1.m3u8
#EXTINF:-1 group-title="Cine",Peli
http://x.test/movie/u/p/3.mp4
#EXTINF:-1 group-title="Series",Show S01E02 Dos
http://x.test/series/u/p/5.mkv
#EXTINF:-1 group-title="Series",Show S01E01 Uno
http://x.test/series/u/p/4.mkv
#EXTINF:-1,Local
file:///etc/passwd
`);
 assert.equal(r.epgUrl,'https://g.test/epg.xml.gz');
 assert.equal(r.items.length,1);
 const c=r.items[0];
 assert.deepEqual([c.name,c.group,c.ua,c.archive,c.tvg],['La 1, HD','Noticias, 24h','UA/1',3,'la1']);
 assert.equal(r.movies.length,1);
 assert.equal(r.series.length,1);
 assert.deepEqual(r.series[0].episodes.map(e=>e.num),[1,2]);
 assert.equal(C.flattenEpisodes(r.series).length,2);
 assert.equal(C.parseM3U('#EXTM3U\n#EXTINF:-1 group-title="A",x\nhttp://a.test/1.ts',{A:'movies'}).movies.length,1);
});
test('guía Xtream: base64, marcas de tiempo y programas inválidos',()=>{
 const b=s=>Buffer.from(s).toString('base64');
 const out=C.parseXtreamEpg({epg_listings:[{title:b('Telediario ñ'),description:b('Hoy'),start:'2026-12-25 15:00:00',start_timestamp:'1000',stop_timestamp:'4600',has_archive:1},{title:'x',start_timestamp:'9',stop_timestamp:'3'}]});
 assert.equal(out.length,1);
 assert.deepEqual([out[0].title,out[0].start,out[0].end,out[0].archive],['Telediario ñ',1000000,4600000,true]);
 assert.equal(C.decodeEpgText('Cine'),'Cine');
 assert.deepEqual(C.parseXtreamEpg(null),[]);
});
test('XMLTV por trozos, zona horaria, entidades y filtro de canales',()=>{
 const xml='<tv><channel id="a"><display-name>La 1 HD</display-name></channel><channel id="z"><display-name>Otro</display-name></channel><programme start="20261225100000 +0100" stop="20261225110000 +0100" channel="a"><title lang="es">Tom &amp; Jerry</title><desc>&#241;</desc></programme><programme start="20261225100000 +0100" stop="20261225110000 +0100" channel="z"><title>No</title></programme></tv>';
 const p=C.xmltvParser({names:new Set(['la 1'])});
 for(let i=0;i<xml.length;i+=7)p.push(xml.slice(i,i+7));
 const {programs,idByName}=p.end();
 assert.equal(programs.size,1);
 const x=programs.get(idByName.get('la 1'))[0];
 assert.deepEqual([x.title,x.desc,x.start],['Tom & Jerry','ñ',Date.UTC(2026,11,25,9)]);
});
test('repeticiones: hora del servidor, límite de archivo y plantillas M3U',()=>{
 const now=Date.UTC(2026,11,25,20),p={start:now-2*C.HOUR,end:now-C.HOUR,raw:'2026-12-25 23:00:00'};
 const ch={xid:'xt-live:http://s:80:42',archive:2,url:'http://s/live/u/p/42.ts'},credentials={server:'http://s:80',user:'u/1',password:'p'};
 assert.equal(C.replayURL(ch,p,{credentials,now}),'http://s:80/timeshift/u%2F1/p/60/2026-12-25:23-00/42.ts');
 assert.match(C.replayURL(ch,p,{credentials,now,offset:-1}),/:22-00\/42\.ts$/);
 assert.equal(C.canReplay(ch,p,now),true);
 assert.equal(C.canReplay(ch,{...p,start:now-3*C.DAY,end:now-3*C.DAY+1},now),false);
 assert.equal(C.canReplay(ch,{...p,end:now+1},now),false);
 assert.equal(C.canReplay({},p,now),false);
 const utc=p.start/1000;
 assert.equal(C.replayURL({url:'http://m/1',catchup:'default',catchupSource:'http://m/a?s=${start}&d={duration:60}'},p,{now}),`http://m/a?s=${utc}&d=60`);
 assert.equal(C.replayURL({url:'http://m/1',catchup:'append',catchupSource:'?s={utc}'},p,{now}),`http://m/1?s=${utc}`);
 assert.equal(C.replayURL({url:'http://m/1?t=a',catchup:'shift'},p,{now}),`http://m/1?t=a&utc=${utc}&lutc=${now/1000}`);
 assert.equal(C.replayURL({url:'http://m/ch/index.m3u8?t=a',catchup:'flussonic'},p,{now}),`http://m/ch/archive-${utc}-3600.m3u8?t=a`);
});
test('filtros, relacionados y recomendaciones',()=>{
 const m=(xid,genre,rating,year,added,group='G')=>({xid,name:xid,genre,rating,year,added,group});
 const all=[m('b','Drama, Acción',7,2020,1),m('a','Comedia',9,2021,3,'H'),m('c','accion',5,2020,2,'H')];
 assert.deepEqual(C.filterItems(all,{genre:'ACCION'}).map(keyOf),['b','c']);
 assert.deepEqual(C.filterItems(all,{rating:7,order:'rating'}).map(keyOf),['a','b']);
 assert.deepEqual(C.filterItems(all,{year:2020,order:'added'}).map(keyOf),['c','b']);
 assert.deepEqual(all.map(keyOf),['b','a','c']);
 assert.deepEqual(C.related(all[0],all,keyOf).map(keyOf),['c']);
 assert.deepEqual(C.recommend({catalog:all,liked:[all[0]],keyOf}).map(keyOf),['c']);
 assert.deepEqual(C.recommend({catalog:all,keyOf}),[]);
 assert.deepEqual(C.recommend({catalog:all,preferred:['Comedia'],keyOf}).map(keyOf),['a']);
});
test('progreso y categorías para adultos',()=>{
 assert.equal(C.isResumable({pos:600,dur:3600}),true);
 assert.equal(C.isResumable({pos:3590,dur:3600}),false);
 assert.equal(C.isResumable({pos:5,dur:3600}),false);
 for(const g of ['XXX','ES | Adultos','+18','For Adults'])assert.equal(C.isAdult(g),true,g);
 for(const g of ['Cine','Jóvenes adultez','2018'])assert.equal(C.isAdult(g),false,g);
});
test('copia cifrada y PIN',async()=>{
 const box=await C.encryptBackup({clave:'secreto'},'contraseña1');
 assert.ok(!box.includes('secreto'));
 assert.deepEqual(await C.decryptBackup(box,'contraseña1'),{clave:'secreto'});
 await assert.rejects(C.decryptBackup(box,'otra-clave'),/contraseña/);
 await assert.rejects(C.decryptBackup('{}','otra-clave'),/no es una copia/);
 await assert.rejects(C.encryptBackup({},'corta'),/8 caracteres/);
 const pin=await C.hashPin('1234');
 assert.equal(await C.verifyPin('1234',pin),true);
 assert.equal(await C.verifyPin('4321',pin),false);
 await assert.rejects(C.hashPin('12'),/PIN/);
});
