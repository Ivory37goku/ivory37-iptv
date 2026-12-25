const http=require("node:http")
const srv=http.createServer((req,res)=>{
 let u=new URL(req.url,'http://localhost');
 if(u.pathname==='/index.m3u8')return res.end('#EXTM3U\npart.ts\n');
 if(u.pathname==='/part.ts')return res.end('segment');
 const a=u.searchParams.get('action')
 if(u.pathname==='/get.php')return res.end('#EXTM3U\n')
 if(!a)return res.end(JSON.stringify({user_info:{auth:1,status:'Active'}}))
 if(a==='get_live_categories')return res.end(JSON.stringify(Array.from({length:8},(_,i)=>({category_id:i,category_name:'Cat '+i}))))
 if(a==='get_live_streams'){const category=u.searchParams.get('category_id');return res.end(JSON.stringify(category===null?[]:[{name:'Test',stream_id:Number(category)+1,category_id:Number(category)}]))}
 res.end(JSON.stringify([]))
})
srv.listen(0,'127.0.0.1')
const {app}=require('electron');
module.exports=async win=>{
 const test=js=>win.webContents.executeJavaScript(js);
 try{
 const name=app.getName();
 const end=Date.now()+18000;
 while(Date.now()<end){
  if(await test("!!document.querySelector('.channel,.producto,#run:enabled,#xtream')"))break;
  await new Promise(r=>setTimeout(r,300));
 }
 const result=await test(`(async()=>{
  if(document.querySelector('.producto')){
   if(document.querySelectorAll('.producto').length!==6)throw Error('catalog');
   document.querySelectorAll('.producto >summary')[2].click();
   return document.querySelector('.producto[open]').dataset.app
  }
  if(document.querySelector('#xtream')){
    if([...document.querySelectorAll('[data-i]')].some(e=>e.textContent.startsWith('undefined')))throw Error('Missing icon');
    if(document.body.innerText.includes('Anime Horizon'))throw Error('Demo channels should not be shown');
    document.querySelector('#xtream').click();
    if(!document.querySelector('dialog[open]'))throw Error('login');
    const base='http://127.0.0.1:${srv.address().port}';
    const response=await fetch(px(base+'/index.m3u8'));
    const sub=(await response.text()).trim().split(String.fromCharCode(10))[1];
    if(!sub||await (await fetch(sub)).text()!=='segment')throw Error('HLS');
    host.value=base;pass.value='test';id('user').value='test';
    await id('login').onsubmit({preventDefault(){}});
    if(list.items.length!==8||!list.xt)throw Error('Xtream '+id('problem').textContent+' '+list.items.length);
    if((await catalogs.all())[0].items.length!==8)throw Error('Cache');
    window.confirm=()=>true;
    await id('removeList').onclick();
    if((await catalogs.all()).length)throw Error('Logout');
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
