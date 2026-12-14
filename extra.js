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

async function fetchIptv(urlStr, signal){
 if(window.ivoryNative && /^https?:\/\//i.test(urlStr)){
  const r = await window.ivoryNative.fetchText(urlStr);
  if(!r.ok) throw Error(r.error ? ('Fallo de red: ' + r.error) : ('Servidor devolvió HTTP ' + r.status));
  return { ok: true, status: r.status, url: r.url, text: async () => r.text, json: async () => JSON.parse(r.text) };
 }
 return fetch(urlStr, { cache:'no-store', credentials:'omit', redirect:'follow', signal });
}

// Sobrescribir también el importador M3U para usar fetchIptv y mostrar progreso real
id('importForm').onsubmit = async e => {
 e.preventDefault();
 let f = id('file').files[0], url = id('url').value.trim(), name = id('listName').value.trim() || f?.name || 'Lista ' + lists.length;
 id('submitList').disabled = true;
 id('error').textContent = 'Descargando lista M3U (puede tardar hasta 30s)...';
 try {
  let s;
  if(f){ url = ''; s = await f.text(); }
  else {
   if(!/^https?:\/\//i.test(url)) throw Error('Introduce una URL http:// o https:// válida.');
   const r = await fetchIptv(url, AbortSignal.timeout(60000));
   url = r.url;
   s = await r.text();
  }
  if(!s || s.trim().length < 10) throw Error('El servidor devolvió una lista vacía (0 canales).');
  let a = { name, items: parse(s, url, name) };
  lists.push(a); state.lists.push(a); save(); load(lists.length - 1);
  id('importer').close(); e.target.reset();
 } catch(err) {
  id('error').textContent = err.message || 'No se pudo descargar la lista.';
 } finally {
  id('submitList').disabled = false;
 }
};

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
  let rawHost = host.value.trim();
  if(!/^https?:\/\//i.test(rawHost)) rawHost = 'http://' + rawHost;
  base=new URL(rawHost)
  if((base.protocol!=='https:'&&base.protocol!=='http:')||base.username||base.password||base.search||base.hash||/\.php/i.test(base.pathname))throw Error()
 }catch{
  id('hostBox').open=true;issue.textContent='Escribe la dirección del servidor (ej. http://servidor:8080) sin get.php.';return
 }
 if(!user)return
 const server=base.href.replace(/\/+$/,'')
 const controller=pending=new AbortController()
 const timer=setTimeout(()=>controller.abort(),60000)
 connect.disabled=true;issue.textContent='Conectando con ' + base.host + '…'
 async function api(action){
  const u=new URL(server+'/player_api.php')
  u.search=new URLSearchParams({username:user,password,...(action?{action}:{})})
  const res=await fetchIptv(u.href, controller.signal)
  if(res.status===401||res.status===403)throw Error('auth')
  if(!res.ok)throw Error('HTTP ' + res.status)
  return res.json()
 }
 try{
  const data=await api()
  const info=data?.user_info
  if(!info||Number(info.auth)!==1)throw Error('auth')
  if(info.status&&info.status.toLowerCase()!=='active')throw Error('Cuenta expirada o inactiva ('+info.status+')')
  const groups=await api('get_live_categories').catch(()=>[])
  const names=new Map((Array.isArray(groups)?groups:[]).map(g=>[String(g.category_id),g.category_name]))
  const streams=await api('get_live_streams')
  if(!Array.isArray(streams))throw Error('El servidor no devolvió canales en directo')
  const items=streams.filter(c=>/^\d+$/.test(String(c.stream_id))).map((c,i)=>({
    name:c.name||'Canal '+(i+1),i,group:names.get(String(c.category_id))||'General',
    xid:'xt:'+server+':'+c.stream_id,hls:false,
    url:server+'/live/'+encodeURIComponent(user)+'/'+encodeURIComponent(password)+'/'+c.stream_id+'.ts'
  }))
  if(!items.length)throw Error('empty')
  if(controller.signal.aborted)return
  state.server=server;save()
  const old=lists.findIndex(l=>l.xt)
  if(old>=0)lists.splice(old,1)
  lists.push({name:'Xtream · '+base.host,items,xt:true})
  load(lists.length-1);account.close()
 }catch(err){
  issue.textContent=err.message==='auth'?'Usuario o contraseña incorrectos.':err.message==='empty'?'La cuenta no tiene canales en directo.':(err.message||'No se pudo conectar al servidor.')
 }finally{clearTimeout(timer);connect.disabled=false}
}
let promptInstall
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptInstall=event})
id('install').onclick=async()=>{if(promptInstall){await promptInstall.prompt();promptInstall=null}else id('help').showModal()}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
load(lists.length-1)
