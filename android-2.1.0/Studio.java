package com.ivory37.tvapp;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.*;
import android.os.*;
import android.speech.RecognizerIntent;
import android.view.*;
import android.widget.*;
import android.util.Rational;
import android.provider.Settings;
import java.lang.ref.WeakReference;
import java.util.*;
import java.util.concurrent.*;
import java.io.*;
import java.net.*;
import java.lang.reflect.Method;
import org.json.JSONObject;

public final class Studio {
 static WeakReference<Activity> ref=new WeakReference<>(null);
 static WeakReference<Object> media=new WeakReference<>(null);
 static final ExecutorService worker=Executors.newSingleThreadExecutor();
 static final String RELEASE="https://github.com/Ivory37goku/ivory37-iptv/releases/latest";
 static final int VOICE=21437;
 static String pending="";
 static long when;
 static final int[] colors={0xffc7fa67,0xffccb3ff,0xff65e3dc,0xffffb38a};
 static boolean valid(Activity a){return a!=null&&!a.isFinishing()&&!a.isDestroyed();}
 static SharedPreferences prefs(Context a){return a.getSharedPreferences("ivory210",0);}
 static int dp(Context c,int v){return Math.round(v*c.getResources().getDisplayMetrics().density);}
 static int color(Context a){return colors[prefs(a).getInt("color",0)%colors.length];}
 static GradientDrawable bg(int col,int radius){GradientDrawable b=new GradientDrawable();b.setColor(col);b.setCornerRadius(radius);return b;}
 static void tell(Activity a,String msg){if(valid(a))Toast.makeText(a,msg,Toast.LENGTH_LONG).show();}
 static void open(Activity a,Intent i){try{a.startActivity(i);}catch(Exception e){tell(a,"Esta función no está disponible en este dispositivo.");}}
 static void web(Activity a,String url){open(a,new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
 static Object call(Object o,String name){
  if(o==null)return null;
  try{Method m=o.getClass().getMethod(name);m.setAccessible(true);return m.invoke(o);}catch(Exception e){return null;}
 }
 static long num(Object o,String m){Object r=call(o,m);return r instanceof Number?((Number)r).longValue():-1;}
 static float field(Object f,String k){try{return ((Number)f.getClass().getField(k).get(f)).floatValue();}catch(Exception e){return -1;}}
 static String title(){Object t=call(media.get(),"getTitle");return t==null?"":t.toString();}
 public static void item(Object m){if(m!=null&&media.get()!=m)media=new WeakReference<>(m);}
 // En móviles estrechos los botones partían las palabras: la interfaz se dibuja como si hubiera al menos 450 dp de ancho.
 static final int ANCHO_MINIMO=450;
 static void fit(Activity a){
  android.content.res.Resources r=a.getResources();
  android.content.res.Configuration c=new android.content.res.Configuration(r.getConfiguration());
  if(c.smallestScreenWidthDp<=0||c.smallestScreenWidthDp>=ANCHO_MINIMO)return;
  float factor=c.smallestScreenWidthDp/(float)ANCHO_MINIMO;
  c.densityDpi=Math.round(c.densityDpi*factor);
  c.screenWidthDp=Math.round(c.screenWidthDp/factor);
  c.screenHeightDp=Math.round(c.screenHeightDp/factor);
  c.smallestScreenWidthDp=ANCHO_MINIMO;
  android.util.DisplayMetrics m=new android.util.DisplayMetrics();
  m.setTo(r.getDisplayMetrics());
  m.densityDpi=c.densityDpi;m.density=c.densityDpi/160f;m.scaledDensity=m.density*c.fontScale;
  r.updateConfiguration(c,m);
 }
 public static void home(Activity a){
  ref=new WeakReference<>(a);
  fit(a);
  // Al girar, Android restablece la escala: se vuelve a aplicar.
  a.registerComponentCallbacks(new ComponentCallbacks(){
   public void onConfigurationChanged(android.content.res.Configuration n){fit(a);}
   public void onLowMemory(){}
  });
  a.getWindow().getDecorView().post(()->{
   if(!valid(a))return;
   attach(a,a.getWindow().getDecorView(),null);
   if(prefs(a).getBoolean("updates",false)&&System.currentTimeMillis()-prefs(a).getLong("checked",0)>86400000L)check(a,false);
  });
 }
 public static void player(View v){
  v.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener(){
   View chip;
   public void onViewAttachedToWindow(View v){Activity a=ref.get();if(valid(a))chip=attach(a,v.getRootView(),v);}
   public void onViewDetachedFromWindow(View v){if(chip!=null&&chip.getParent() instanceof ViewGroup)((ViewGroup)chip.getParent()).removeView(chip);chip=null;}
  });
 }
 static View attach(Activity a,View root,View pv){
  View content=root.findViewById(android.R.id.content);
  if(!(content instanceof FrameLayout))content=root;
  if(!(content instanceof FrameLayout))return null;
  FrameLayout frame=(FrameLayout)content;
  TextView chip=new TextView(a);
  chip.setGravity(Gravity.CENTER);chip.setText("✦");chip.setTextSize(23);
  chip.setContentDescription("Herramientas IVORY37");chip.setFocusable(true);chip.setClickable(true);
  chip.setElevation(dp(a,8));chip.setAlpha(.82f);
  // El botón se esconde solo a los 3 s. Cualquier toque en la pantalla lo vuelve a mostrar.
  final long[] until={SystemClock.elapsedRealtime()+3000};
  chip.setOnFocusChangeListener((v,f)->{chip.setTextColor(f?Color.BLACK:color(a));chip.setBackground(bg(f?color(a):0xe5151420,dp(a,24)));});
  chip.getOnFocusChangeListener().onFocusChange(chip,false);
  FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(dp(a,44),dp(a,44),Gravity.END|Gravity.CENTER_VERTICAL);
  lp.rightMargin=dp(a,10);lp.leftMargin=dp(a,10);View watcher=new View(a);
  watcher.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
  // Mira los toques sin quedárselos: al devolver false siguen hacia el vídeo o la lista.
  watcher.setOnTouchListener((v,e)->{until[0]=SystemClock.elapsedRealtime()+3000;if(chip.getAlpha()<.82f)chip.setAlpha(.82f);return false;});
  frame.addView(watcher,new FrameLayout.LayoutParams(-1,-1));
  frame.addView(chip,lp);
  chip.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener(){
   public void onViewAttachedToWindow(View v){}
   public void onViewDetachedFromWindow(View v){frame.post(()->frame.removeView(watcher));}
  });
  chip.setOnClickListener(v->panel(a,pv,chip));
  chip.setOnLongClickListener(v->{v.setVisibility(View.GONE);tell(a,"Panel oculto hasta volver a abrir esta pantalla.");return true;});
  chip.setOnTouchListener(new View.OnTouchListener(){
   float start,origin;boolean drag,hidden;
   public boolean onTouch(View v,MotionEvent e){
    int act=e.getActionMasked();
    if(act==MotionEvent.ACTION_DOWN){start=e.getRawY();origin=v.getTranslationY();drag=false;hidden=v.getAlpha()==0f;}
    until[0]=SystemClock.elapsedRealtime()+3000;
    // Si estaba escondido, el primer toque solo lo enseña.
    if(hidden){v.setAlpha(.82f);return true;}
    if(act==MotionEvent.ACTION_MOVE){float diff=e.getRawY()-start;if(Math.abs(diff)>dp(a,6))drag=true;
     if(drag){float limit=Math.max(0,(frame.getHeight()-v.getHeight())/2f-dp(a,12));v.setTranslationY(Math.max(-limit,Math.min(limit,origin+diff)));}}
    if(act==MotionEvent.ACTION_UP&&!drag){if(e.getEventTime()-e.getDownTime()>850)v.performLongClick();else v.performClick();}
    return true;
   }
  });
  frame.addOnLayoutChangeListener(new View.OnLayoutChangeListener(){
   public void onLayoutChange(View vv,int l,int t,int r,int b,int x,int y,int z,int w){
    if(chip.getParent()==null){vv.removeOnLayoutChangeListener(this);return;}
    if(b-t!=w-y)chip.setTranslationY(0);
   }
  });
  chip.post(new Runnable(){public void run(){
   if(!valid(a)||!chip.isAttachedToWindow())return;
   boolean pip=Build.VERSION.SDK_INT>=26&&a.isInPictureInPictureMode();
   chip.setAlpha(pip?0f:chip.hasFocus()?1f:SystemClock.elapsedRealtime()<until[0]?.82f:0f);
   chip.postDelayed(this,400);
  }});
  return chip;
 }
 public static String query(){
  String s=SystemClock.elapsedRealtime()-when<90000?pending:"";pending="";return s;
 }
 public static void result(Activity a,int req,int result,Intent i){
  if((req==Library.EXPORT||req==Library.IMPORT)&&result==Activity.RESULT_OK&&i!=null){Library.prompt(a,req==Library.EXPORT,i.getData());return;}
  if(req!=VOICE||result!=Activity.RESULT_OK||i==null)return;
  ArrayList<String> list=i.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
  if(list==null||list.isEmpty())return;
  pending=list.get(0);when=SystemClock.elapsedRealtime();
  tell(a,"Pulsa la lupa para buscar «"+pending+"»");
 }
 static void speech(Activity a){
  try{a.startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
   .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
   .putExtra(RecognizerIntent.EXTRA_PROMPT,"Canal, película o serie"),VOICE);}
  catch(Exception ignored){tell(a,"No hay servicio de reconocimiento de voz disponible.");}
 }
 static boolean slow(Context a){
  ConnectivityManager cm=(ConnectivityManager)a.getSystemService(Context.CONNECTIVITY_SERVICE);
  NetworkCapabilities c=cm.getNetworkCapabilities(cm.getActiveNetwork());
  return c!=null&&(c.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)||(c.getLinkDownstreamBandwidthKbps()>0&&c.getLinkDownstreamBandwidthKbps()<8000));
 }
 public static void buffer(Object b){
  Activity a=ref.get();if(!valid(a))return;
  try{
   int mode=prefs(a).getInt("mode",0);if(mode==3)return;
   boolean safe=mode==2||mode==0&&slow(a);
   b.getClass().getMethod("setBufferDurationsMs",int.class,int.class,int.class,int.class)
    .invoke(b,safe?18000:6500,safe?42000:22000,safe?2300:1000,safe?4600:2100);
  }catch(Exception ignored){}
 }
 static String stats(View pv){
  Object p=call(pv,"getPlayer"),f=call(p,"getVideoFormat");
  float fps=field(f,"frameRate"),rate=field(f,"bitrate");int w=(int)field(f,"width"),h=(int)field(f,"height");
  long buf=num(p,"getTotalBufferedDuration"),pos=num(p,"getCurrentPosition");
  return (w>0&&h>0?w+" × "+h:"Esperando formato")+(fps>0?String.format(Locale.US,"  ·  %.1f fps",fps):"")
   +(rate>0?String.format(Locale.US,"  ·  %.2f Mb/s",rate/1e6):"")
   +(buf>=0?String.format(Locale.US,"\nBúfer  %.1f s",buf/1000f):"")+(pos>0?"   ·   "+android.text.format.DateUtils.formatElapsedTime(pos/1000):"");
 }
 static TextView label(LinearLayout box,String s,int size,int c){
  TextView t=new TextView(box.getContext());t.setText(s);t.setTextColor(c);t.setTextSize(size);t.setPadding(12,14,12,14);box.addView(t);return t;
 }
 static void row(LinearLayout box,Dialog d,String text,Runnable action){
  Context a=box.getContext();
  TextView b=label(box,text,prefs(a).getBoolean("large",false)?19:16,Color.WHITE);
  b.setFocusable(true);b.setClickable(true);b.setGravity(Gravity.CENTER_VERTICAL);b.setMinHeight(dp(a,50));b.setPadding(dp(a,14),0,dp(a,14),0);
  LinearLayout.LayoutParams p=(LinearLayout.LayoutParams)b.getLayoutParams();p.bottomMargin=dp(a,6);
  StateListDrawable state=new StateListDrawable();
  state.addState(new int[]{android.R.attr.state_pressed},bg(0xff5d4778,24));
  state.addState(new int[]{android.R.attr.state_focused},bg(0xff473561,24));
  state.addState(new int[]{},bg(prefs(a).getBoolean("black",false)?0xff101010:0xff252330,24));b.setBackground(state);
  b.setOnClickListener(v->{d.dismiss();if(action!=null)action.run();});
 }
 static void panel(Activity a,View pv,TextView chip){
  if(!valid(a))return;
  SharedPreferences p=prefs(a);
  Dialog d=new Dialog(a);d.requestWindowFeature(Window.FEATURE_NO_TITLE);
  ScrollView sc=new ScrollView(a);LinearLayout box=new LinearLayout(a);box.setOrientation(LinearLayout.VERTICAL);
  int pad=dp(a,17);box.setPadding(pad,pad,pad,pad);sc.addView(box);d.setContentView(sc);
  d.getWindow().setBackgroundDrawable(bg(p.getBoolean("black",false)?Color.BLACK:0xff121119,dp(a,22)));
  label(box,"工V龱尺ㄚ㇌7    /    2.1",19,color(a)).setTypeface(Typeface.DEFAULT_BOLD);
  if(pv!=null){
   String t=title();if(!t.isEmpty())label(box,t,17,Color.WHITE);
   TextView info=label(box,stats(pv),14,0xffd0cadd);
   info.postDelayed(new Runnable(){public void run(){if(d.isShowing()){info.setText(stats(pv));info.postDelayed(this,1000);}}},1000);
   if(Build.VERSION.SDK_INT>=26&&a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE))
    row(box,d,"Ventana flotante  ·  PiP",()->chip.postDelayed(()->pip(a,pv),200));
   if(!a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK))row(box,d,"Orientación del vídeo",()->rotate(a,pv));
   row(box,d,"Continuar en otro dispositivo",()->progress(a,pv));
   row(box,d,"Buscar tráiler en YouTube",()->trailer(a,t));
  }else{
   Shelf.load(a,d,box);
   row(box,d,"Buscar por voz",()->speech(a));
   if(Build.VERSION.SDK_INT>=26)row(box,d,"Transferir favoritos y progreso",()->Library.choose(a));
   row(box,d,"Buscar tráiler en YouTube",()->trailer(a,""));
  }
  row(box,d,"Enviar pantalla a la TV",()->open(a,new Intent(Settings.ACTION_CAST_SETTINGS)));
  String[] modes={"Automático","Ágil","Estable","Original"};
  row(box,d,"Búfer  ·  "+modes[p.getInt("mode",0)],()->new AlertDialog.Builder(a).setTitle("Al abrir la siguiente emisión").setItems(modes,(x,i)->p.edit().putInt("mode",i).apply()).show());
  row(box,d,"Medir velocidad de descarga",()->new AlertDialog.Builder(a).setTitle("Prueba de conexión").setMessage("Descarga hasta 5 MB desde Cloudflare. Puede consumir datos móviles.").setPositiveButton("Medir",(x,i)->speed(a)).setNegativeButton("Cancelar",null).show());
  row(box,d,"Limpiar caché de imágenes",()->clean(a));
  label(box,"PERSONALIZAR PANEL",12,color(a));
  row(box,d,"Color de acento",()->new AlertDialog.Builder(a).setItems(new String[]{"Lima","Lavanda","Turquesa","Coral"},(x,i)->{p.edit().putInt("color",i).apply();chip.setTextColor(colors[i]);panel(a,pv,chip);}).show());
  for(String key:new String[]{"black","large"}){
   row(box,d,(key.equals("black")?"Negro OLED":"Letra grande")+(p.getBoolean(key,false)?"  ·  Sí":"  ·  No"),()->{p.edit().putBoolean(key,!p.getBoolean(key,false)).apply();panel(a,pv,chip);});
  }
  label(box,"ACTUALIZACIONES",12,color(a));
  row(box,d,"Consultar GitHub",()->check(a,true));
  row(box,d,"Aviso diario  ·  "+(p.getBoolean("updates",false)?"Sí":"No"),()->{p.edit().putBoolean("updates",!p.getBoolean("updates",false)).apply();panel(a,pv,chip);});
  row(box,d,"Cerrar",null);
  d.show();
  android.util.DisplayMetrics dm=a.getResources().getDisplayMetrics();
  d.getWindow().setLayout(Math.min(dp(a,392),(int)(dm.widthPixels*.94)),(int)(dm.heightPixels*.83));
 }
 static void rotate(Activity a,View pv){
  int previous=a.getRequestedOrientation();
  new AlertDialog.Builder(a).setTitle("Orientación durante el vídeo")
   .setItems(new String[]{"Automática del dispositivo","Horizontal · ambos lados","Vertical · ambos lados"},(d,i)->{
    if(!pv.isAttachedToWindow())return;
    if(rotationView.get()!=pv){
     rotationView=new WeakReference<>(pv);
     pv.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener(){
      public void onViewAttachedToWindow(View v){}
      public void onViewDetachedFromWindow(View v){
       v.removeOnAttachStateChangeListener(this);
       if(rotationView.get()==v){
        rotationView.clear();
        if(valid(a))try{a.setRequestedOrientation(previous);}catch(Exception ignored){}
       }
      }
     });
    }
    try{a.setRequestedOrientation(i==0?-1:i==1?6:7);}catch(Exception e){tell(a,"El dispositivo gestiona la orientación.");}
   }).show();
 }
 static WeakReference<View> rotationView=new WeakReference<>(null);
 static void pip(Activity a,View pv){
  if(Build.VERSION.SDK_INT<26||!valid(a)||!pv.isAttachedToWindow())return;
  try{
   Object f=call(call(pv,"getPlayer"),"getVideoFormat");
   int w=(int)field(f,"width"),h=(int)field(f,"height");
   if(h<=0||w<=0||w>2.36*h||h>2.36*w){w=16;h=9;}
   if(!a.enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(w,h)).build()))tell(a,"Activa el permiso de imagen en imagen.");
  }catch(Exception e){tell(a,"Android no permite PiP en esta pantalla.");}
 }
 static void trailer(Activity a,String t){
  EditText e=new EditText(a);e.setText(t);e.setHint("Película o serie");e.setSingleLine();
  new AlertDialog.Builder(a).setTitle("Buscar tráiler").setView(e).setPositiveButton("YouTube",(d,i)->{
   String s=e.getText().toString().trim();if(!s.isEmpty())web(a,"https://www.youtube.com/results?search_query="+Uri.encode(s+" tráiler español"));
  }).setNegativeButton("Cancelar",null).show();
 }
 static void progress(Activity a,View pv){
  Object player=call(pv,"getPlayer");long pos=num(player,"getCurrentPosition"),dur=num(player,"getDuration");
  if(dur<1000||pos<0||Boolean.TRUE.equals(call(player,"isCurrentMediaItemLive"))){tell(a,"Solo disponible para vídeos con duración conocida.");return;}
  String t=title(),stamp=android.text.format.DateUtils.formatElapsedTime(pos/1000);
  EditText e=new EditText(a);e.setSingleLine();e.setHint("01:23:45 o 23:45");e.setText(stamp);e.selectAll();
  new AlertDialog.Builder(a).setTitle("Continuar viendo").setMessage("Comparte el título y el minuto. En el otro dispositivo abre el mismo vídeo e introduce aquí el tiempo.").setView(e)
  .setNeutralButton("Compartir",(d,i)->open(a,Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t+" · "+stamp),"Enviar minuto")))
  .setNegativeButton("Cancelar",null).setPositiveButton("Ir al minuto",(d,i)->{
   try{long ms=parse(e.getText().toString());if(ms>=dur||player!=call(pv,"getPlayer"))throw new Exception();
    Method m=player.getClass().getMethod("seekTo",long.class);m.setAccessible(true);m.invoke(player,ms);
   }catch(Exception ex){tell(a,"Comprueba el tiempo y que el vídeo permite avanzar.");}
  }).show();
 }
 static long parse(String s){
  if(!s.matches("([0-9]{1,3}:)?[0-5]?[0-9]:[0-5][0-9]"))throw new IllegalArgumentException();
  long total=0;for(String x:s.split(":"))total=total*60+Long.parseLong(x);
  return total*1000;
 }
 static void clean(Activity a){
  worker.execute(()->{
   try{
    Class<?> c=Class.forName("com.elburlon.iptv.ArtworkDiskCache");
    java.lang.reflect.Constructor<?> init=c.getDeclaredConstructor(Context.class);init.setAccessible(true);
    Object cache=init.newInstance(a.getApplicationContext());long bytes=num(cache,"size");
    if(bytes<0)throw new IOException();
    a.runOnUiThread(()->{
     if(!valid(a))return;
     new AlertDialog.Builder(a).setTitle("Caché de carátulas").setMessage(String.format(Locale.getDefault(),"%.1f MB. Las imágenes se descargarán al volver a abrirlas. Se conservan las listas y los vídeos.",bytes/1048576.0))
     .setPositiveButton("Limpiar",(d,i)->worker.execute(()->{
      call(cache,"clear");long left=num(cache,"size");
      a.runOnUiThread(()->tell(a,left==0?"Caché vacía":"No se pudo vaciar toda la caché."));
     })).setNegativeButton("Cancelar",null).show();
    });
   }catch(Exception ex){a.runOnUiThread(()->tell(a,"No se pudo consultar la caché."));}
  });
 }
 static HttpURLConnection connect(String s)throws IOException{
  HttpURLConnection h=(HttpURLConnection)new URL(s).openConnection();
  h.setConnectTimeout(6000);h.setReadTimeout(8000);h.setUseCaches(false);
  h.setRequestProperty("User-Agent","Ivory37-IPTV/2.1.0");h.setInstanceFollowRedirects(false);
  return h;
 }
 static void speed(Activity a){
  tell(a,"Midiendo la conexión…");
  worker.execute(()->{
   HttpURLConnection h=null;
   try{
    h=connect("https://speed.cloudflare.com/__down?bytes=5000000");
    h.setRequestProperty("Accept-Encoding","identity");
    long start=SystemClock.elapsedRealtime();
    if(h.getResponseCode()!=200)throw new IOException();
    int bytes=0;
    try(InputStream in=h.getInputStream()){
     byte[] b=new byte[32768];int n;
     while(bytes<5000000&&(n=in.read(b,0,Math.min(b.length,5000000-bytes)))!=-1){bytes+=n;if(SystemClock.elapsedRealtime()-start>16000)break;}
    }
    if(bytes<100000)throw new IOException();
    double mbps=bytes*.008/Math.max(1,SystemClock.elapsedRealtime()-start);
    a.runOnUiThread(()->tell(a,String.format(Locale.getDefault(),"Descarga estimada · %.1f Mb/s",mbps)));
   }catch(Exception ex){a.runOnUiThread(()->tell(a,"No se pudo medir la conexión."));}
   finally{if(h!=null)h.disconnect();}
  });
 }
 static int version(String s){
  String[] v=s.replaceFirst("^[vV]","").split("\\.");
  if(v.length!=3)throw new IllegalArgumentException();
  int r=0;for(String p:v){if(!p.matches("[0-9]{1,3}"))throw new IllegalArgumentException();r=r*1000+Integer.parseInt(p);}return r;
 }
 static void check(Activity a,boolean manual){
  if(manual)tell(a,"Consultando la última publicación…");
  worker.execute(()->{
   HttpURLConnection h=null;
   try{
    h=connect("https://api.github.com/repos/Ivory37goku/ivory37-iptv/releases/latest");
    if(h.getResponseCode()!=200)throw new IOException();
    ByteArrayOutputStream data=new ByteArrayOutputStream();
    try(InputStream in=h.getInputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(data.size()+n>1000000)throw new IOException();data.write(b,0,n);}}
    String tag=new JSONObject(data.toString("UTF-8")).getString("tag_name");
    boolean newer=version(tag)>version("2.1.0");
    prefs(a).edit().putLong("checked",System.currentTimeMillis()).apply();
    a.runOnUiThread(()->{
     if(!valid(a))return;
     if(newer)new AlertDialog.Builder(a).setTitle("Nueva versión "+tag).setMessage("Comprueba las novedades y descarga la APK desde GitHub.").setPositiveButton("Abrir GitHub",(d,i)->web(a,RELEASE)).setNegativeButton("Ahora no",null).show();
     else if(manual)tell(a,"Sin actualización posterior a 2.1.0 · GitHub "+tag);
    });
   }catch(Exception ex){if(manual)a.runOnUiThread(()->{if(valid(a))new AlertDialog.Builder(a).setTitle("No se pudo consultar la versión").setPositiveButton("Ver GitHub",(d,i)->web(a,RELEASE)).setNegativeButton("Cerrar",null).show();});}
   finally{if(h!=null)h.disconnect();}
  });
 }
}
