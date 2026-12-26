package com.ivory37.tvapp;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.widget.*;
import java.util.*;
import java.io.*;
import java.lang.reflect.*;
import org.json.*;
import java.nio.charset.StandardCharsets;
import static com.ivory37.tvapp.Studio.*;

final class Library {
 static final int EXPORT=21438,IMPORT=21439,MAX=16*1024*1024;
 static void choose(Activity a){
  new AlertDialog.Builder(a).setTitle("Biblioteca entre dispositivos")
  .setMessage("Transfiere favoritos y progreso del perfil activo mediante un archivo cifrado. Puede contener enlaces privados. Guarda el archivo en tu nube o memoria USB y abre el mismo archivo en el otro dispositivo. Usa solo archivos propios.")
  .setPositiveButton("Exportar",(d,i)->pick(a,true)).setNegativeButton("Importar",(d,i)->pick(a,false)).setNeutralButton("Cerrar",null).show();
 }
 static void pick(Activity a,boolean write){
  Intent intent=new Intent(write?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(write?"application/octet-stream":"*/*");
  if(write)intent.putExtra(Intent.EXTRA_TITLE,"IVORY37-"+System.currentTimeMillis()+".iv37");
  try{a.startActivityForResult(intent,write?EXPORT:IMPORT);}catch(Exception e){tell(a,"No hay selector de archivos disponible.");}
 }
 static void prompt(Activity a,boolean write,Uri uri){
  if(uri==null||!"content".equals(uri.getScheme()))return;
  EditText e=new EditText(a);e.setInputType(129);e.setSingleLine(true);e.setHint("Contraseña · mínimo 12 caracteres");
  if(android.os.Build.VERSION.SDK_INT>=26)e.setImportantForAutofill(2);
  AlertDialog d=new AlertDialog.Builder(a).setTitle(write?"Proteger la biblioteca":"Combinar con el perfil activo")
   .setMessage(write?"Guarda la contraseña aparte. La necesitarás en el otro dispositivo.":"Se combinarán favoritos e historial de las cuentas coincidentes. Exporta una copia antes de importar.")
   .setView(e).setPositiveButton(write?"Guardar":"Combinar",null).setNegativeButton("Cancelar",null).create();
  d.show();d.getButton(-1).setOnClickListener(v->{
   int n=e.length();if(n<12){e.setError("Se necesitan 12 caracteres");return;}
   char[] pass=new char[n];e.getText().getChars(0,n,pass,0);e.setText("");d.dismiss();
   tell(a,"Procesando biblioteca…");
   worker.execute(()->{try{
    String msg=transfer(a,uri,pass,write);
    a.runOnUiThread(()->tell(a,msg));
   }catch(Exception ex){a.runOnUiThread(()->tell(a,write?"No se pudo exportar. Revisa las listas y el destino.":"Revisa contraseña, archivo y permisos de lectura."));}
   finally{Arrays.fill(pass,'\0');}});
  });
 }
 static Object store(Context c,String name)throws Exception{
  Constructor<?> ctor=Class.forName("com.elburlon.iptv."+name).getDeclaredConstructor(Context.class);ctor.setAccessible(true);return ctor.newInstance(c);
 }
 static String transfer(Activity a,Uri uri,char[] pass,boolean write)throws Exception{
  String id=(String)call(call(store(a,"ProfileStore"),"active"),"getId");
  if(id==null)throw new IOException();
  Class<?> cls=Class.forName("com.elburlon.iptv.MediaLibraryStore");
  Constructor<?> ctor=cls.getDeclaredConstructor(Context.class,String.class);ctor.setAccessible(true);
  Object lib=ctor.newInstance(a,id);
  Map<String,String> sources=new HashMap<>();
  for(Object src:(List<?>)call(store(a,"SourceStore"),"all")){
   Object key=call(src,"getId"),server=call(src,"getServer"),user=call(src,"getUsername"),type=call(src,"getType");
   if(key==null||server==null||server.toString().isEmpty()||type==null)continue;
   String identity=new JSONArray().put(type.toString()).put(server.toString()).put(user==null?"":user.toString()).toString();
   sources.put(key.toString(),identity);
  }
  if(sources.isEmpty())return "Añade primero la misma cuenta IPTV en los dos dispositivos.";
  if(write){
   Method backup=cls.getDeclaredMethod("backup",Set.class);backup.setAccessible(true);
   JSONObject items=(JSONObject)backup.invoke(lib,sources.keySet());
   items.remove("selection");items.remove("not_interested");items.remove("recent_live");
   JSONObject obj=new JSONObject().put("version",1).put("sources",new JSONObject(sources)).put("items",items);
   byte[] bytes=Vault.process(true,obj.toString().getBytes(StandardCharsets.UTF_8),pass);
   if(bytes.length>MAX)throw new IOException();
   try(OutputStream os=a.getContentResolver().openOutputStream(uri,"wt")){os.write(bytes);}
   return "Biblioteca cifrada guardada.";
  }
  ByteArrayOutputStream data=new ByteArrayOutputStream();
  try(InputStream in=a.getContentResolver().openInputStream(uri)){
   byte[] chunk=new byte[8192];int n;
   while((n=in.read(chunk))!=-1){if(data.size()+n>MAX)throw new IOException();data.write(chunk,0,n);}
  }
  JSONObject obj=new JSONObject(new String(Vault.process(false,data.toByteArray(),pass),StandardCharsets.UTF_8));
  if(obj.getInt("version")!=1)throw new IOException();
  JSONObject old=obj.getJSONObject("sources");Map<String,String> map=new HashMap<>();
  Iterator<String> keys=old.keys();
  while(keys.hasNext()){
   String k=keys.next(),value=old.getString(k);
   for(Map.Entry<String,String> s:sources.entrySet())if(s.getValue().equals(value)){map.put(k,s.getKey());break;}
  }
  if(map.isEmpty())return "No hay cuentas coincidentes. Revisa el servidor y usuario.";
  Method restore=cls.getDeclaredMethod("restoreBackup",JSONObject.class,Map.class);restore.setAccessible(true);
  restore.invoke(lib,obj.getJSONObject("items"),map);
  return "Biblioteca combinada. Vuelve a abrir el perfil para actualizar la vista.";
 }
}
