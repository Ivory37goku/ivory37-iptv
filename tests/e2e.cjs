/* Recorrido real en Chromium. Uso: python3 build.py && node tests/e2e.cjs [carpeta-de-capturas] */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const start=require('./servidor.cjs'),shots=process.argv[2];
(async()=>{
 const browser=await chromium.launch();
 // Vídeo de prueba grabado en el propio navegador: no requiere ffmpeg ni archivos externos.
 const maker=await browser.newPage();
 const bytes=await maker.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=160;c.height=90;const g=c.getContext('2d'),r=new MediaRecorder(c.captureStream(10),{mimeType:'video/webm;codecs=vp8'}),parts=[];
  const t=setInterval(()=>{g.fillStyle=`hsl(${Date.now()/5%360} 80% 40%)`;g.fillRect(0,0,160,90)},100);r.ondataavailable=e=>parts.push(e.data);r.start();
  await new Promise(x=>setTimeout(x,2500));await new Promise(x=>{r.onstop=x;r.stop()});clearInterval(t);return[...new Uint8Array(await new Blob(parts).arrayBuffer())];
 });
 await maker.close();
 const {server,log,flags,base}=await start(Buffer.from(bytes));
 const context=await browser.newContext({viewport:{width:1360,height:860},acceptDownloads:true,serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const step=async(name,fn)=>{try{await fn();console.log('ok   ',name)}catch(e){console.log('FALLO',name,'\n',e.message.slice(0,900));process.exitCode=1;if(shots)await page.screenshot({path:`${shots}/fallo.png`});await page.evaluate(()=>closeSheets()).catch(()=>{})}};
 const shot=name=>shots&&page.screenshot({path:`${shots}/${name}.png`});
 const menu=async name=>{await page.click('#menuBtn');await page.click(`.menu-item:has(b:text-is("${name}"))`)};
 const open=name=>page.locator(`#sheet-${name}[open]`);
 const text=s=>page.locator(s).innerText();
 await page.goto(base+'/');
 await step('arranque sin listas',async()=>{assert.match(await text('#liveHomeCount'),/Conecta/);assert.equal(await page.locator('[data-i]:has-text("undefined")').count(),0)});
 await step('credenciales incorrectas',async()=>{await page.click('#xtream');await page.fill('#host',base);await page.fill('#user','ana');await page.fill('#pass','mal');await page.click('#connect');await page.waitForFunction(()=>problem.textContent.includes('incorrectos'))});
 await step('conexión Xtream y recuerdo',async()=>{await page.fill('#pass','clave');await page.check('#remember');await page.click('#connect');await page.waitForFunction(()=>!catalogLoading&&list.series.length===1);assert.deepEqual(await page.evaluate(()=>[list.items.length,list.movies.length]),[5,3]);assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('clave')),false)});
 await step('nombres del proveedor sin inyección HTML',async()=>{await page.click('.live-card');await page.waitForSelector('.item');assert.equal(await page.evaluate(()=>window.pwned),undefined)});
 await step('ahora y después en lista y reproductor',async()=>{await page.waitForSelector('#epgNow:not([hidden])');assert.match(await text('#epgNow'),/Programa 0[\s\S]*Programa 1/);await page.waitForFunction(()=>document.querySelector('.item small').textContent==='Programa 0');await shot('directo')});
 await step('alternativas de canal',async()=>{await page.click('#playerTools button:has-text("Alternativas")');assert.equal(await open('alternatives').locator('.result').count(),1);await page.keyboard.press('Escape')});
 await step('guía por canal, aviso y repetición',async()=>{
  await page.click('#guideBtn');await page.waitForSelector('#sheet-guide .now');await shot('guia-ahora');
  await page.click('#sheet-guide .result >> nth=0');await page.waitForSelector('.program');await shot('guia');
  await page.evaluate(()=>{const s=document.querySelector('#sheet-guide [aria-label="Día"]');s.value=[...s.options].at(-1).value;s.onchange()});
  await page.waitForSelector('.program button:has-text("Avisarme")');await page.click('.program button:has-text("Avisarme") >> nth=-1');assert.equal(await page.evaluate(()=>state.reminders.length),1);
  await page.evaluate(()=>{const s=document.querySelector('#sheet-guide [aria-label="Día"]');s.value=s.options[0].value;s.onchange()});
  await page.waitForSelector('.program button:has-text("Ver repetición")');await page.click('.program button:has-text("Ver repetición") >> nth=0');
  await page.waitForFunction(()=>current?.vod);assert.match(await page.evaluate(()=>current.url),/\/timeshift\/ana\/clave\/60\/\d{4}-\d\d-\d\d:\d\d-00\/1\.ts$/);
 });
 await step('ficha de película, reproducción y continuar',async()=>{
  await page.click('#homeBtn');await page.click('.movie-card');await page.click('.item .channel >> nth=0');await open('detail').locator('text=Una sinopsis de prueba').waitFor();
  assert.match(await open('detail').innerText(),/Actriz Dos[\s\S]*Segunda Acción/);await shot('ficha');
  await page.click('#sheet-detail .primary');await page.waitForFunction(()=>playing&&v.currentTime>0);
  await page.evaluate(()=>{choose(current,false);Object.assign(state.watch[0],{pos:1200,dur:5400});save()});await page.click('#homeBtn');
  await page.waitForSelector('.home-shelf:has-text("Continuar viendo") .card');assert.match(await text('#homeShelves'),/Quedan 70 min[\s\S]*Para ti[\s\S]*Segunda Acción/);await shot('portada');
  assert.equal(await page.evaluate(()=>hooks.resumeAt(list.movies[0])),1195);
 });
 await step('series: episodios, posición y siguiente automático',async()=>{
  await page.click('.series-card');await page.click('.item .channel >> nth=0');await page.click('.episode >> nth=0');await page.waitForFunction(()=>current?.ep&&playing);
  await page.evaluate(()=>v.dispatchEvent(new Event('ended')));await page.waitForFunction(()=>current.ep.num===2&&playing);
  assert.equal(await page.evaluate(()=>state.watch.filter(r=>r.ep).length),2);
 });
 await step('búsqueda global con errata',async()=>{await page.click('#searchBtn');await page.fill('#sheet-search input','antema');await page.waitForFunction(()=>document.querySelectorAll('#sheet-search .result').length===1);await page.fill('#sheet-search input','accion');await page.waitForFunction(()=>document.querySelectorAll('#sheet-search .result').length===2);await shot('busqueda');await page.evaluate(()=>closeSheets())});
 await step('filtros por género y orden',async()=>{await page.click('#movies');await page.click('#filterBtn');await page.selectOption('#sheet-filters [aria-label="Género"]','Acción');await page.selectOption('#sheet-filters [aria-label="Orden"]','year');assert.deepEqual(await page.evaluate(()=>visible.map(c=>c.name)),['Acción Total','Segunda Acción']);await page.click('text=Restablecer');assert.equal(await page.evaluate(()=>visible.length),3)});
 await step('control parental',async()=>{
  await menu('Control parental');await page.click('#sheet-parental .primary');await page.fill('#sheet-form input >> nth=0','4321');await page.fill('#sheet-form input >> nth=1','4321');await page.click('#sheet-form .primary');await page.waitForFunction(()=>state.pin);
  assert.equal(await page.evaluate(()=>visibleItems(list,'live').length),4);assert.equal(await page.evaluate(async()=>(await searchAll('prohibido')).length),0);
  await page.click('#sheet-parental .primary');await page.fill('#sheet-form input','0000');await page.click('#sheet-form .primary');await page.waitForSelector('text=PIN incorrecto');await page.fill('#sheet-form input','4321');await page.click('#sheet-form .primary');await page.waitForFunction(()=>visibleItems(list,'live').length===5);await page.evaluate(()=>closeSheets());
 });
 await step('perfiles separados',async()=>{
  await page.evaluate(()=>{state.fav=[key(list.items[0])];save()});await menu('Perfiles');await page.click('text=Crear perfil');await page.fill('#sheet-form input','Invitado');await page.click('#sheet-form .primary');await page.click('#sheet-profiles button:has-text("Usar")');
  assert.deepEqual(await page.evaluate(()=>[state.fav.length,state.watch.length]),[0,0]);await page.click('#sheet-profiles button:has-text("Usar")');assert.equal(await page.evaluate(()=>state.fav.length),1);await page.evaluate(()=>closeSheets());
 });
 await step('lista M3U con XMLTV comprimido',async()=>{
  await menu('Mis listas');await page.click('text=Añadir M3U');await page.fill('#sheet-form input >> nth=0','Mi lista');await page.fill('#sheet-form input[type=url]',base+'/lista.m3u');await page.check('#sheet-form input[type=checkbox]');await page.click('#sheet-form .primary');await page.waitForFunction(()=>list.m3u);
  assert.equal(await page.evaluate(async()=>(await programsOf(list,list.items[0]))[0].title),'Desde XMLTV');
  await page.evaluate(()=>moveFolder(list,'Pelis','movies','live'));assert.equal(await page.evaluate(()=>list.items.length),2);await menu('Mis listas');await shot('listas');await page.evaluate(()=>closeSheets());
 });
 await step('persistencia tras recargar',async()=>{await page.reload();await page.waitForFunction(()=>lists.length===3);assert.equal(await page.evaluate(()=>list.name),'Mi lista');assert.equal(await page.evaluate(()=>visibleItems(lists.find(l=>l.xt),'live').length),4)});
 await step('una actualización vacía conserva el catálogo',async()=>{flags.broken=true;const r=await page.evaluate(async()=>{const s=lists.find(l=>l.xt);let error='';try{await refreshSource(s)}catch(e){error=e.message}return[s.items.length,s.movies.length,error]});flags.broken=false;assert.deepEqual(r,[5,3,'El proveedor no devolvió contenido']);await page.evaluate(()=>refreshSource(lists.find(l=>l.xt)))});
 let backup;
 await step('exportar copia cifrada',async()=>{await menu('Copias');await page.click('text=Exportar copia cifrada');await page.fill('#sheet-form input >> nth=0','contraseña1');await page.fill('#sheet-form input >> nth=1','contraseña1');const [d]=await Promise.all([page.waitForEvent('download'),page.click('#sheet-form .primary')]);backup=await d.path();assert.equal(fs.readFileSync(backup,'utf8').includes('clave'),false);await page.evaluate(()=>closeSheets())});
 await step('restaurar copia en otro dispositivo',async()=>{
  const other=await(await browser.newContext({serviceWorkers:'block'})).newPage();await other.goto(base+'/');await other.click('#menuBtn');await other.click('.menu-item:has(b:text-is("Copias"))');await other.click('text=Importar copia');await other.setInputFiles('#sheet-form input[type=file]',backup);await other.fill('#sheet-form input[type=password]','contraseña1');await other.click('#sheet-form .primary');
  await other.waitForFunction(()=>lists.length===3&&!document.querySelector('dialog[open]'),null,{timeout:15000});assert.deepEqual(await other.evaluate(()=>[state.fav.length,state.profiles.length,lists.find(l=>l.m3u).items.length]),[1,2,2]);await other.context().close();
 });
 await step('diagnóstico',async()=>{await page.evaluate(()=>load(lists.findIndex(l=>l.xt)));await menu('Diagnóstico');await page.click('#sheet-diagnostics .primary');await page.waitForSelector('text=0 en uso de 2');await shot('diagnostico');await page.evaluate(()=>closeSheets())});
 await step('multivista',async()=>{await page.click('.live-card');await page.click('#playerTools button:has-text("Multivista")');await page.click('#sheet-multi [title="Elegir canal"] >> nth=1');await page.click('#sheet-pick .result >> nth=2');assert.equal(await page.locator('.multi-slot').count(),2);await shot('multivista');await page.keyboard.press('Escape');assert.equal(await open('multi').count(),0)});
 await step('navegación con flechas y zapping',async()=>{
  await page.click('#homeBtn');await page.focus('.live-card');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.dataset.mode),'movies');await page.keyboard.press('ArrowLeft');await page.keyboard.press('Enter');
  await page.evaluate(()=>{choose(modeItems()[0],true);document.activeElement.blur()});await page.click('#full');await page.waitForFunction(()=>isFull());await page.evaluate(()=>id('screen').classList.add('idle'));await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>current.name),'La 1 FHD');await page.keyboard.press('3');await page.waitForFunction(()=>current.name==='Antena 3');assert.equal(await page.evaluate(()=>previousChannel.channel.name),'La 1 FHD');await page.evaluate(()=>document.exitFullscreen());
 });
 await step('cerrar sesión borra el catálogo',async()=>{await page.evaluate(()=>{load(lists.findIndex(l=>l.xt));return id('removeList').onclick()});assert.deepEqual(await page.evaluate(async()=>(await catalogs.all()).map(l=>l.name)),['Mi lista'])});
 await step('móvil sin desbordamiento',async()=>{await page.setViewportSize({width:390,height:844});for(const f of ['showHome()','setMode("live")','menuSheet()','guideSheet({tab:"channel"})']){await page.evaluate(x=>{closeSheets();eval(x)},f);await page.waitForTimeout(150);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),f);await shot('movil-'+f.replace(/\W.*/,''))}});
 await step('versión portátil',async()=>{const p=await context.newPage(),bad=[];p.on('pageerror',e=>bad.push(e.message));await p.goto('file://'+require('node:path').join(__dirname,'..','Ivory37.html'));await p.click('#menuBtn');assert.ok(await p.locator('.menu-item').count()>=10);assert.deepEqual(bad,[]);await p.close()});
 await step('sin errores de JavaScript',async()=>assert.deepEqual(errors,[]));
 await browser.close();server.closeAllConnections();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
