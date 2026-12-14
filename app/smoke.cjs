const {app}=require('electron');
module.exports=async win=>{
 const test=js=>win.webContents.executeJavaScript(js);
 try{
 const name=app.getName();
 const end=Date.now()+18000;
 while(Date.now()<end){
  if(await test("!!document.querySelector('.channel,.producto,#run:enabled')"))break;
  await new Promise(r=>setTimeout(r,300));
 }
 const result=await test(`(async()=>{
  if(document.querySelector('.producto')){
   if(document.querySelectorAll('.producto').length!==6)throw Error('catalog');
   document.querySelectorAll('.producto >summary')[2].click();
   return document.querySelector('.producto[open]').dataset.app
  }
  if(document.querySelector('.channel')){
    document.querySelector('#xtream').click();
    if(!document.querySelector('dialog[open]'))throw Error('login');
    document.querySelector('dialog[open]').close();
    return 'IPTV';
  }
  document.querySelector('#code').value=document.body.classList.contains('py')?'print(6*7)':'echo $((6*7))';
  document.querySelector('#run').click();
  await new Promise(r=>setTimeout(r,1100));
  const result=document.querySelector('#result').textContent;
  if(!result.includes('42'))throw Error('Interpreter failed: '+document.body.innerText.slice(0,200));
  return result
 })()`);
 console.log('WINDOW_OK',name,win.webContents.getURL(),result);
 if(process.env.IVORY_SHOT)require('fs').writeFileSync(process.env.IVORY_SHOT,(await win.webContents.capturePage()).toPNG());
 app.exit(0)
 }catch(e){console.error(e);app.exit(1)}
};
