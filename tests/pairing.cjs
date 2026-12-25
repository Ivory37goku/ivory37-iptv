/* Emparejamiento real: servidor Java y formulario en un móvil emulado. Requiere un JDK. */
const {spawn,execFileSync}=require('node:child_process'),{chromium,devices}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'pairing-'));
 execFileSync('javac',['-d',out,'android/Pairing.java','tests/java/PairingHarness.java'],{stdio:['ignore','ignore','inherit']});
 const java=spawn('java',['-cp',out,'com.ivory37.iptv.PairingHarness'],{stdio:['ignore','pipe','ignore']});let text='';java.stdout.on('data',d=>text+=d);
 const until=async re=>{for(let i=0;i<100;i++){const m=text.match(re);if(m)return m[1];await new Promise(r=>setTimeout(r,100))}throw Error('Sin respuesta: '+text)};
 const browser=await chromium.launch();
 try{
  const url=await until(/URL (\S+)/);
  assert.equal((await fetch(new URL('/',url))).status,404);
  assert.equal((await fetch(url+'/../build.sh')).status,404);
  assert.equal((await fetch(url,{method:'POST',body:'aa.bb.cc'})).status,400);
  const page=await(await browser.newContext({...devices['Pixel 7']})).newPage();
  await page.goto(url);await page.fill('#server','http://tv.test:8080');await page.fill('#user','ana');await page.fill('#pass','cl"ave ñ');await page.click('#send');
  await page.waitForSelector('text=Enviado');
  assert.deepEqual(JSON.parse(await until(/RECIBIDO (.*)\n/)),{type:'xtream',name:'Mi lista',server:'http://tv.test:8080',user:'ana',pass:'cl"ave ñ'});
  await assert.rejects(fetch(url));
  console.log('ok    emparejamiento cifrado, enlace secreto y cierre tras un uso');
 }finally{await browser.close();java.kill();fs.rmSync(out,{recursive:true})}
})().catch(e=>{console.error(e);process.exit(1)});
