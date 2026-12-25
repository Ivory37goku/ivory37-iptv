(function(){
 const id=name=>document.getElementById(name),value=name=>id(name).value.trim(),status=id('status'),hex=forge.util.bytesToHex;
 let key;
 try{key=forge.pki.publicKeyFromAsn1(forge.asn1.fromDer(forge.util.hexToBytes(document.querySelector('main').dataset.key)))}
 catch(e){status.textContent='No se pudo preparar el cifrado. Usa un navegador actualizado.';return}
 id('form').hidden=false;status.textContent='';
 id('type').onchange=()=>{id('xtream').hidden=value('type')!=='xtream';id('m3u').hidden=value('type')!=='m3u'};
 // La red local no es un contexto seguro: crypto.subtle no existe, pero getRandomValues sí.
 const random=n=>String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)));
 id('form').onsubmit=async e=>{
  e.preventDefault();
  const xtream=value('type')==='xtream',needed=xtream?['server','user','pass']:['url'];
  if(needed.some(n=>!value(n))){status.textContent='Completa todos los campos.';return}
  const data=xtream?{type:'xtream',name:value('name'),server:value('server'),user:value('user'),pass:id('pass').value}:{type:'m3u',name:value('name'),url:value('url')};
  id('send').disabled=true;status.textContent='Enviando…';
  try{
   const secret=random(32),iv=random(12),cipher=forge.cipher.createCipher('AES-GCM',secret);
   cipher.start({iv,tagLength:128});cipher.update(forge.util.createBuffer(forge.util.encodeUtf8(JSON.stringify(data))));cipher.finish();
   const wrapped=key.encrypt(secret,'RSA-OAEP',{md:forge.md.sha256.create(),mgf1:{md:forge.md.sha256.create()}});
   const response=await fetch(location.pathname,{method:'POST',body:[hex(wrapped),hex(iv),hex(cipher.output.getBytes()+cipher.mode.tag.getBytes())].join('.')});
   if(!response.ok)throw Error();
   id('form').hidden=true;status.textContent='Enviado. Confirma la lista en el televisor.';
  }catch(error){status.textContent='No se pudo enviar. Genera otro código en el televisor.';id('send').disabled=false}
 };
})();
