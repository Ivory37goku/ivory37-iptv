package com.ivory37.iptv;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

public class Player extends Activity {
    private WebView web;
    private FrameLayout frame;
    private View video;
    private WebChromeClient.CustomViewCallback closeVideo;
    private ValueCallback<Uri[]> picker;
    private static final String HOST="appassets.androidplatform.net";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        frame=new FrameLayout(this);
        web=new WebView(this);
        frame.addView(web);
        setContentView(frame);
        if(android.os.Build.VERSION.SDK_INT>=35) frame.setOnApplyWindowInsetsListener((view,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return insets;
        });
        WebSettings settings=web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setUserAgentString("IPTVSmartersPlayer");
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                return r.isForMainFrame();
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                Uri u=req.getUrl();
                if(HOST.equals(u.getHost())){
                    String file=u.getPath().substring(1);
                    if(file.isEmpty()) file="index.html";
                    if(file.matches("[a-zA-Z0-9._-]+")&&!file.contains("..")){
                        String ext=file.substring(file.lastIndexOf('.')+1);
                        String mime=ext.equals("js")?"application/javascript":MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                        try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));}
                        catch(IOException ignored){}
                    }
                    return new WebResourceResponse("text/plain","UTF-8",404,"Missing",java.util.Collections.emptyMap(),null);
                }
                // Proxy transparente para peticiones IPTV externas (inyecta CORS y soporta HTTP :8080)
                if("GET".equalsIgnoreCase(req.getMethod()) && ("http".equalsIgnoreCase(u.getScheme()) || "https".equalsIgnoreCase(u.getScheme()))){
                    try{
                        HttpURLConnection conn=(HttpURLConnection)new URL(u.toString()).openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(15000);
                        conn.setRequestProperty("User-Agent","IPTVSmartersPlayer");
                        int code=conn.getResponseCode();
                        if(code>=200 && code<400){
                            String ct=conn.getContentType();
                            String mime=(ct!=null && ct.contains(";"))?ct.split(";")[0].trim():(ct!=null?ct:"application/octet-stream");
                            Map<String,String> cors=new HashMap<>();
                            cors.put("Access-Control-Allow-Origin","*");
                            cors.put("Access-Control-Allow-Headers","*");
                            return new WebResourceResponse(mime,"UTF-8",code,"OK",cors,conn.getInputStream());
                        }
                    }catch(Exception ignored){}
                }
                return null;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(String.join(",",params.getAcceptTypes()).contains("image/")?"image/*":"*/*");
                try{startActivityForResult(i,42);}catch(android.content.ActivityNotFoundException e){picker=null;cb.onReceiveValue(null);}
                return true;
            }
            @Override public void onShowCustomView(View view,CustomViewCallback cb){
                if(video!=null){cb.onCustomViewHidden();return;}
                video=view;closeVideo=cb;frame.addView(view,-1,-1);web.setVisibility(View.GONE);
            }
            @Override public void onHideCustomView(){exitVideo();}
        });
        web.loadUrl("https://"+HOST+"/index.html");
    }
    private void exitVideo(){
        if(video==null)return;
        frame.removeView(video);video=null;web.setVisibility(View.VISIBLE);closeVideo.onCustomViewHidden();
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==42&&picker!=null){
            Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            picker.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);
            picker=null;
        }
    }
    @Override public void onBackPressed(){
        if(video!=null)exitVideo();else super.onBackPressed();
    }
    @Override protected void onPause(){web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
