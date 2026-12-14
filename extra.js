const historyKey=c=>c.xid||(!c.url?key(c):'m'+c.i+'-'+c.name)
function remember(){
 list.recent=[historyKey(current),...(list.recent||[]).filter(k=>k!==historyKey(current))].slice(0,12)
 if(!list.xt&&list!==demo)save()
 shelf()
}
function shelf(){
 const recent=list.recent||[], target=id('recent')
 id('shelfTitle').textContent=recent.length?'Vistos recientemente':'Explorar canales'
 id('clear').hidden=!recent.length
 const items=recent.length?recent.map(k=>list.items.find(c=>historyKey(c)===k)).filter(Boolean):list.items.slice(1,9)
 target.replaceChildren()
 for(const c of items){
  const btn=document.createElement('button')
  btn.append(tile(c),title(c));btn.onclick=()=>choose(c,true);target.append(btn)
 }
 id('shelfTitle').parentElement.hidden=!items.length
}
id('clear').onclick=()=>{list.recent=[];save();shelf()}
const account=id('account'),pass=id('pass'),host=id('host'),connect=id('connect')
let pending
function reveal(show){
 pass.type=show?'text':'password'
 id('reveal').innerHTML=icons[show?'eye-off':'eye']
 id('reveal').title=show?'Ocultar contraseña':'Mostrar contraseña'
}
id('reveal').onclick=()=>reveal(pass.type==='password')
id('xtream').onclick=()=>{
 host.value=state.server||''
 id('hostBox').open=!host.value
 id('serverLabel').textContent=host.value||'Servidor del proveedor'
 id('problem').textContent=''
 reveal(false);account.showModal()
 ;(host.value?id('user'):host).focus()
}
account.onclose=()=>{pending?.abort();id('login').reset();pass.value=''}
id('login').onsubmit=async e=>{
 e.preventDefault()
 const issue=id('problem')
 const user=id('user').value.trim(),password=pass.value
 let base
 try{
  base=new URL(host.value.trim())
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||/\.php/i.test(base.pathname))throw Error()
 }catch{
  id('hostBox').open=true;issue.textContent='Escribe la dirección HTTPS del servidor sin claves ni get.php.';return
 }
 if(!user)return
 const server=base.href.replace(/\/+$/,'')
 const controller=pending=new AbortController()
 const timer=setTimeout(()=>controller.abort(),25000)
 connect.disabled=true;issue.textContent='Conectando…'
 async function api(action){
  const u=new URL(server+'/player_api.php')
  u.search=new URLSearchParams({username:user,password,...(action?{action}:{})})
  const res=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal})
  if(res.status===401||res.status===403)throw Error('auth')
  if(!res.ok)throw Error()
  return res.json()
 }
 try{
  const {user_info:info}=await api()
  if(!info||Number(info.auth)!==1||info.status&&info.status.toLowerCase()!=='active')throw Error('auth')
  const groups=await api('get_live_categories').catch(()=>[])
  const names=new Map((Array.isArray(groups)?groups:[]).map(g=>[String(g.category_id),g.category_name]))
  const streams=await api('get_live_streams')
  if(!Array.isArray(streams))throw Error()
  const items=streams.filter(c=>/^\d+$/.test(c.stream_id)).map((c,i)=>({
    name:c.name||'Canal '+(i+1),i,group:names.get(String(c.category_id))||'General',
    xid:'xt:'+server+':'+c.stream_id,hls:true,
    url:server+'/live/'+encodeURIComponent(user)+'/'+encodeURIComponent(password)+'/'+c.stream_id+'.m3u8'
  }))
  if(!items.length)throw Error('empty')
  if(controller.signal.aborted)return
  state.server=server;save()
  const old=lists.findIndex(l=>l.xt)
  if(old>=0)lists.splice(old,1)
  lists.push({name:'Xtream · '+base.host,items,xt:true})
  load(lists.length-1);account.close()
 }catch(err){
  issue.textContent=err.message==='auth'?'Acceso rechazado. Comprueba tu usuario, contraseña y suscripción.':err.message==='empty'?'La cuenta no tiene canales en directo.':'No se pudo acceder al servidor. Verifica la dirección, HTTPS y los permisos CORS.'
 }finally{clearTimeout(timer);connect.disabled=false}
}
let promptInstall
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptInstall=event})
id('install').onclick=async()=>{if(promptInstall){await promptInstall.prompt();promptInstall=null}else id('help').showModal()}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
load(lists.length-1)
