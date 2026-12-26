package com.ivory37.tvapp;
import android.app.*;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.lang.reflect.*;
import static com.ivory37.tvapp.Studio.*;

final class Shelf {
 static void load(Activity a, Dialog dialog,LinearLayout parent){
  LinearLayout area=new LinearLayout(a);area.setOrientation(LinearLayout.VERTICAL);parent.addView(area);
  worker.execute(()->{
   try{
    Object profile=call(Library.store(a,"ProfileStore"),"active");
    Object id=call(profile,"getId");if(id==null)return;
    Constructor<?> ctor=Class.forName("com.elburlon.iptv.MediaLibraryStore").getDeclaredConstructor(Context.class,String.class);
    ctor.setAccessible(true);Object lib=ctor.newInstance(a,id);
    List<?> history=(List<?>)call(lib,"continueWatching");
    if(history==null||history.isEmpty())return;
    Object cache=Library.store(a,"ArtworkDiskCache");
    Method read=cache.getClass().getDeclaredMethod("read",String.class);read.setAccessible(true);
    LinearLayout[] strip=new LinearLayout[1];
    a.runOnUiThread(()->{
     if(!valid(a)||!dialog.isShowing())return;
     label(area,"SEGUIR VIENDO   /   "+history.size(),12,color(a));
     HorizontalScrollView hs=new HorizontalScrollView(a);hs.setHorizontalScrollBarEnabled(false);
     strip[0]=new LinearLayout(a);hs.addView(strip[0]);area.addView(hs);
    });
    for(int j=0;j<Math.min(10,history.size());j++){
     Object record=history.get(j),m=call(record,"getMedia");
     Object title=call(m,"getTitle");if(title==null)continue;
     Object logo=call(m,"getLogo");
     Bitmap art=null;
     if(logo!=null)try{
      byte[] bytes=(byte[])read.invoke(cache,logo.toString());
      if(bytes!=null&&bytes.length<6000000){
       BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,opts);
       if(opts.outWidth>0&&opts.outHeight>0){
        opts.inSampleSize=1;while(Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>480)opts.inSampleSize*=2;
        opts.inJustDecodeBounds=false;art=BitmapFactory.decodeByteArray(bytes,0,bytes.length,opts);
       }
      }
     }catch(Exception ignored){}
     final Bitmap image=art;final int index=j;long pos=num(record,"getPositionMs"),dur=num(record,"getDurationMs");
     a.runOnUiThread(()->{
      if(valid(a)&&dialog.isShowing()&&strip[0]!=null)add(a,dialog,strip[0],title.toString(),pos,dur,image,index);
     });
    }
   }catch(Exception ignored){}
  });
 }
 static void add(Activity a,Dialog d,LinearLayout strip,String t,long pos,long dur,Bitmap image,int index){
  FrameLayout card=new FrameLayout(a);
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(dp(a,136),dp(a,163));lp.rightMargin=dp(a,9);lp.bottomMargin=dp(a,12);
  strip.addView(card,lp);card.setBackground(bg(0xff302342,dp(a,14)));card.setClipToOutline(true);
  if(image!=null){ImageView art=new ImageView(a);art.setScaleType(ImageView.ScaleType.CENTER_CROP);art.setImageBitmap(image);card.addView(art);}
  else{TextView monogram=new TextView(a);monogram.setText("✦");monogram.setGravity(Gravity.CENTER_HORIZONTAL);monogram.setTextSize(48);monogram.setTextColor(colors[index%4]);card.addView(monogram);}
  LinearLayout overlay=new LinearLayout(a);overlay.setOrientation(LinearLayout.VERTICAL);overlay.setGravity(Gravity.BOTTOM);
  overlay.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0x0012101a,0x5520192c,0xfa0b0910}));card.addView(overlay);
  TextView title=label(overlay,t,14,Color.WHITE);title.setTypeface(Typeface.DEFAULT_BOLD);title.setMaxLines(2);title.setEllipsize(android.text.TextUtils.TruncateAt.END);
  if(pos>=0)label(overlay,android.text.format.DateUtils.formatElapsedTime(pos/1000),12,color(a));
  if(dur>0){ProgressBar bar=new ProgressBar(a,null,android.R.attr.progressBarStyleHorizontal);bar.setProgress((int)Math.min(100,100L*Math.max(pos,0)/dur));bar.setProgressTintList(android.content.res.ColorStateList.valueOf(color(a)));overlay.addView(bar,-1,dp(a,5));}
  card.setFocusable(true);card.setContentDescription(t);card.setOnFocusChangeListener((v,f)->{v.animate().scaleX(f?.94f:1f).scaleY(f?.94f:1f).setDuration(150).start();});
  card.setAlpha(0f);card.animate().alpha(1).setDuration(220).start();
  card.setOnClickListener(v->new AlertDialog.Builder(a).setTitle(t).setItems(new String[]{"Preparar búsqueda en la lupa","Ver tráilers en YouTube"},(x,i)->{
   d.dismiss();if(i==1)trailer(a,t);else{pending=t;when=android.os.SystemClock.elapsedRealtime();tell(a,"Pulsa la lupa para buscar el título.");}
  }).show());
 }
}
