/* Rama Android de la interfaz con el puente nativo simulado. No sustituye a la prueba en un dispositivo. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const start=require('./servidor.cjs'),origin='https://appassets.androidplatform.net';
(async()=>{
 const {server,base}=await start(Buffer.alloc(4000)),browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[];
 page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await context.route(origin+'/**',async route=>{
  const u=new URL(route.request().url()),name=u.pathname.slice(1)||'index.html';
  if(name==='api'||name==='p'){try{const r=await fetch(u.searchParams.get('u'));return route.fulfill({status:r.status,body:Buffer.from(await r.arrayBuffer()),headers:{'content-type':r.headers.get('content-type')||'','access-control-allow-origin':'*'}})}catch{return route.fulfill({status:502})}}
  const file=['docs','android/assets'].map(d=>path.join(__dirname,'..',d,name)).find(f=>fs.existsSync(f));
  return file?route.fulfill({path:file}):route.fulfill({status:404});
 });
 await page.addInitScript(()=>{
  window.calls=[];const note=(name,result)=>(...a)=>{calls.push([name,...a]);return result};
  window.IvoryNetwork={fetch(url){const x=new XMLHttpRequest();x.open('GET','/api?u='+encodeURIComponent(url),false);x.send();return JSON.stringify({status:x.status,url,body:x.responseText,type:'application/json'})},probe:()=>'other',isTv:()=>true,setKeepScreenOn(){},setSystemBarsVisible(){},setImmersiveVideo:note('immersive'),playNativeFallback:note('native',true),scheduleReminder:note('remind'),cancelReminder:note('unremind'),pendingReminder:()=>null,download:note('download',''),downloads:()=>JSON.stringify([{id:7,title:'Peli',done:5e6,total:1e7,status:'running'},{id:8,title:'Lista',done:1,total:1,status:'done'}]),removeDownload:note('remove'),playDownload:note('playDownload',true),saveFile:note('save'),startPairing:()=>JSON.stringify({url:'http://192.168.1.5:4000/abc'}),stopPairing:note('stopPairing')};
 });
 const ok=async(name,fn)=>{try{await fn();console.log('ok   ',name)}catch(e){console.log('FALLO',name,e.message.slice(0,700));process.exitCode=1;await page.evaluate(()=>closeSheets()).catch(()=>{})}};
 const called=name=>page.evaluate(n=>calls.filter(c=>c[0]===n),name);
 await page.goto(origin+'/index.html');
 await ok('migra el catálogo de la versión 1.0.25',async()=>{
  await page.evaluate(async b=>{await catalogStore('readwrite',s=>s.put({name:'Xtream · Catálogo',xt:true,catalogVersion:3,items:[{name:'Viejo',i:0,group:'G',xid:'xt-live:'+b+':1',url:b+'/live/ana/clave/1.ts'}],movies:[],series:[]},'last'));localStorage.ivoryTV=JSON.stringify({fav:['xt-live:'+b+':1'],server:b,name:'Mío'})},base);
  await page.reload();await page.waitForFunction(()=>lists.length===2);
  assert.deepEqual(await page.evaluate(async()=>[state.fav.length,list.server.startsWith('http'),(await catalogs.all()).length,brand.name&&document.title.startsWith('Mío')]),[1,true,1,true]);
 });
 await ok('actualiza en segundo plano y persiste',async()=>{await page.evaluate(()=>refreshSource(list,{silent:true}));assert.equal(await page.evaluate(async()=>(await catalogs.all())[0].movies.length),3)});
 await ok('foco inicial y botón Atrás del televisor',async()=>{assert.equal(await page.evaluate(()=>document.activeElement.className),'home-card live-card');await page.keyboard.press('Enter');await page.click('#menuBtn');assert.deepEqual(await page.evaluate(()=>[ivoryBack(),!document.querySelector('dialog[open]'),ivoryBack(),!homeView.hidden,ivoryBack()]),[true,true,true,true,false])});
 await ok('reproductor nativo con posición y vuelta',async()=>{
  await page.evaluate(()=>{const c=list.movies[0];state.watch=[{k:key(c),kind:'movies',sid:list.sid,name:c.name,at:1,pos:600,dur:3600}];openIn(list,'movies',c,true)});await page.waitForFunction(()=>calls.some(c=>c[0]==='native'));
  assert.equal((await called('native'))[0][5],595000);await page.evaluate(()=>nativeFallbackClosed(900,3600,false));assert.equal(await page.evaluate(()=>state.watch[0].pos),900);
 });
 await ok('avisos nativos',async()=>{await page.evaluate(()=>toggleReminder(list,list.items[0],{title:'Cine',start:Date.now()+9e6}));const [r]=await called('remind');assert.equal(r[2],'Cine');await page.evaluate(i=>openReminder(i),r[1]);assert.equal(await page.evaluate(()=>mode),'live');assert.equal((await called('unremind')).length,1)});
 await ok('descargas',async()=>{await page.evaluate(()=>download(list.movies[0]));assert.equal((await called('download'))[0][3],'webm');await page.evaluate(()=>downloadsSheet());await page.waitForSelector('text=5 de 10 MB');await page.click('#sheet-downloads button:has-text("Reproducir")');assert.deepEqual((await called('playDownload'))[0],['playDownload','8']);await page.evaluate(()=>closeSheets())});
 await ok('código QR y confirmación',async()=>{await page.evaluate(()=>pairingSheet());await page.waitForSelector('.qr');await page.evaluate(b=>pairingReceived({type:'m3u',name:'Del móvil',url:b+'/lista.m3u'}),base);await page.click('text=Guardar lista');await page.waitForFunction(()=>list.name==='Del móvil');assert.ok((await called('stopPairing')).length)});
 await ok('sin errores de JavaScript',async()=>assert.deepEqual(errors,[]));
 await browser.close();server.closeAllConnections();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
