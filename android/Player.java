package com.ivory37.iptv;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.regex.*;
import java.util.zip.GZIPInputStream;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.UiModeManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.content.pm.ActivityInfo;
import android.media.MediaPlayer;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.MediaController;
import android.widget.VideoView;
import org.json.JSONArray;
import org.json.JSONObject;

public class Player extends Activity {
    private WebView web;
    private FrameLayout frame;
    private View video;
    private VideoView nativeFallback;
    private MediaController nativeController;
    private WebChromeClient.CustomViewCallback closeVideo;
    private ValueCallback<Uri[]> picker;
    private boolean trackedFallback;
    private int fallbackDuration;
    private volatile String pendingReminder;
    private String fileToSave;
    private Pairing pairing;
    private boolean immersiveVideo;
    private int priorOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    private int priorSystemUiVisibility;
    private int priorCutoutMode;
    private static final int IMMERSIVE_FLAGS = View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;

    private void setSystemBarsHidden(boolean hidden) {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                if (hidden) controller.hide(WindowInsets.Type.systemBars());
                else controller.show(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(hidden ? IMMERSIVE_FLAGS : priorSystemUiVisibility);
        }
    }

    private void enterImmersiveVideo() {
        if (!immersiveVideo) {
            priorOrientation = getRequestedOrientation();
            priorSystemUiVisibility = getWindow().getDecorView().getSystemUiVisibility();
            if (android.os.Build.VERSION.SDK_INT >= 28) {
                priorCutoutMode = getWindow().getAttributes().layoutInDisplayCutoutMode;
                getWindow().getAttributes().layoutInDisplayCutoutMode =
                    android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            }
            immersiveVideo = true;
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            frame.setPadding(0, 0, 0, 0);
        }
        setSystemBarsHidden(true);
    }

    private void leaveImmersiveVideo() {
        if (!immersiveVideo) return;
        immersiveVideo = false;
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) controller.show(WindowInsets.Type.systemBars());
        }
        getWindow().getDecorView().setSystemUiVisibility(priorSystemUiVisibility);
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = priorCutoutMode;
        }
        setRequestedOrientation(priorOrientation);
        frame.requestApplyInsets();
    }

    private boolean playNativeFallback(String rawUrl, String userAgent, String referer, String origin, int startMs, boolean tracked) {
        try {
            Uri uri = Uri.parse(rawUrl);
            if (tracked && !"http".equals(uri.getScheme()) && !"https".equals(uri.getScheme())) return false;
            closeNativeFallback(false);
            enterImmersiveVideo();
            VideoView player = new VideoView(this);
            player.setBackgroundColor(android.graphics.Color.BLACK);
            MediaController controls = new MediaController(this);
            player.setMediaController(controls);
            player.setOnTouchListener((view, event) -> {
                if (event.getAction() == android.view.MotionEvent.ACTION_UP) {
                    setSystemBarsHidden(false);
                    view.postDelayed(() -> { if (nativeFallback == player) setSystemBarsHidden(true); }, 2800);
                }
                return false;
            });
            nativeFallback = player;
            trackedFallback = tracked;
            fallbackDuration = 0;
            nativeController = controls;
            frame.addView(player, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
            player.setOnPreparedListener(media -> {
                media.setScreenOnWhilePlaying(true);
                fallbackDuration = Math.max(0, media.getDuration());
                if (startMs > 0 && startMs < fallbackDuration) player.seekTo(startMs);
                player.start();
            });
            player.setOnCompletionListener(media -> { if (nativeFallback == player) closeNativeFallback(true, true); });
            player.setOnErrorListener((media, what, extra) -> {
                if (nativeFallback == player) {
                    closeNativeFallback(false);
                    web.evaluateJavascript("window.nativeFallbackFailed && window.nativeFallbackFailed(" + what + "," + extra + ")", null);
                }
                return true;
            });
            Map<String, String> headers = new HashMap<>();
            if (userAgent != null && !userAgent.isEmpty()) headers.put("User-Agent", userAgent);
            if (referer != null && !referer.isEmpty()) headers.put("Referer", referer);
            if (origin != null && !origin.isEmpty()) headers.put("Origin", origin);
            player.setVideoURI(uri, headers);
            player.requestFocus();
            return true;
        } catch (Exception ignored) {
            closeNativeFallback(false);
            return false;
        }
    }

    private void closeNativeFallback(boolean notifyWeb) { closeNativeFallback(notifyWeb, false); }

    private void closeNativeFallback(boolean notifyWeb, boolean ended) {
        VideoView player = nativeFallback;
        int position = player == null || !trackedFallback ? 0 : player.getCurrentPosition() / 1000;
        int length = trackedFallback ? fallbackDuration / 1000 : 0;
        nativeFallback = null;
        nativeController = null;
        if (player != null) {
            player.stopPlayback();
            frame.removeView(player);
        }
        if (video == null && immersiveVideo) leaveImmersiveVideo();
        if (notifyWeb && web != null) web.evaluateJavascript("window.nativeFallbackClosed && window.nativeFallbackClosed(" + position + "," + length + "," + (ended && trackedFallback) + ")", null);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        pendingReminder = Reminders.idOf(getIntent());
        frame = new FrameLayout(this);
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);
        if (android.os.Build.VERSION.SDK_INT >= 35) frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (immersiveVideo) {
                view.setPadding(0, 0, 0, 0);
                return insets;
            }
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new NativeNetwork(), "IvoryNetwork");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                if(!r.getUrl().toString().startsWith(ORIGIN))return null;
                try{return route(r);}catch(Exception e){
                    return new WebResourceResponse("text/plain","UTF-8",502,"Error",null,new ByteArrayInputStream(new byte[0]));
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                if(r.isForMainFrame()&&r.hasGesture()&&"ivoryvlc".equals(r.getUrl().getScheme())){
                    String u=r.getUrl().getQueryParameter("u");
                    if(u!=null&&u.matches("https?://.+")){
                        try{startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(u),"video/*").setPackage("org.videolan.vlc"));}
                        catch(android.content.ActivityNotFoundException ex){android.widget.Toast.makeText(Player.this,"Instala VLC para usar este botón.",android.widget.Toast.LENGTH_SHORT).show();}
                    }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(String.join(",", params.getAcceptTypes()).contains("image/") ? "image/*" : "*/*");
                try { startActivityForResult(i, 42); } catch (android.content.ActivityNotFoundException e) { picker = null; cb.onReceiveValue(null); }
                return true;
            }
            @Override public void onShowCustomView(View view, CustomViewCallback cb) {
                if (video != null) { cb.onCustomViewHidden(); return; }
                enterImmersiveVideo();
                video = view; closeVideo = cb;
                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(-1, -1, Gravity.TOP | Gravity.LEFT);
                params.setMargins(0, 0, 0, 0);
                frame.addView(view, params);
                web.setVisibility(View.GONE);
            }
            @Override public void onHideCustomView() { exitVideo(); }
        });
        web.loadUrl(ORIGIN+"index.html");
    }
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private final class NativeNetwork {
        @JavascriptInterface public void setKeepScreenOn(boolean keep) {
            runOnUiThread(() -> {
                if (keep) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface public void setSystemBarsVisible(boolean visible) {
            runOnUiThread(() -> {
                if (immersiveVideo) setSystemBarsHidden(!visible);
            });
        }
        @JavascriptInterface public void setImmersiveVideo(boolean immersive) {
            runOnUiThread(() -> {
                if (immersive) enterImmersiveVideo();
                else leaveImmersiveVideo();
            });
        }
        @JavascriptInterface public boolean playNativeFallback(String url, String userAgent, String referer, String origin, int startMs) {
            if (url == null || !url.matches("https?://.+")) return false;
            runOnUiThread(() -> Player.this.playNativeFallback(url, userAgent, referer, origin, startMs, true));
            return true;
        }
        @JavascriptInterface public boolean isTv() {
            UiModeManager mode = (UiModeManager) getSystemService(UI_MODE_SERVICE);
            return mode != null && mode.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION
                || getPackageManager().hasSystemFeature("android.software.leanback");
        }
        @JavascriptInterface public void saveFile(String name, String text) {
            runOnUiThread(() -> {
                fileToSave = text;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name), 43);
                } catch (android.content.ActivityNotFoundException e) {
                    // Muchos televisores no incluyen selector de archivos.
                    try {
                        File file = new File(getExternalFilesDir(null), new File(name).getName());
                        write(new FileOutputStream(file), text);
                        toast("Copia guardada en " + file.getPath());
                    } catch (Exception error) { toast("No se pudo guardar el archivo."); }
                    fileToSave = null;
                }
            });
        }
        @JavascriptInterface public void scheduleReminder(String id, String title, String channel, double startMs) {
            Reminders.schedule(Player.this, id, title, channel, (long) startMs);
            if (android.os.Build.VERSION.SDK_INT >= 33
                && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 44));
        }
        @JavascriptInterface public void cancelReminder(String id) { Reminders.cancel(Player.this, id); }
        @JavascriptInterface public String pendingReminder() {
            String id = pendingReminder;
            pendingReminder = null;
            return id;
        }
        @JavascriptInterface public String download(String url, String title, String extension, String ua, String referer) {
            if (url == null || !url.matches("https?://.+")) return "Dirección no válida";
            try {
                String base = title.replaceAll("[^\\p{L}\\p{N} ._-]", " ").trim();
                if (base.length() > 80) base = base.substring(0, 80);
                String file = base + "-" + System.currentTimeMillis() + "." + extension.replaceAll("[^a-zA-Z0-9]", "");
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                    .setTitle(title).setDescription("Ivory37 IPTV")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                    .setDestinationInExternalFilesDir(Player.this, "videos", file);
                if (ua != null && !ua.isEmpty()) request.addRequestHeader("User-Agent", ua);
                if (referer != null && !referer.isEmpty()) request.addRequestHeader("Referer", referer);
                manager().enqueue(request);
                return "";
            } catch (Exception error) { return "No se pudo iniciar la descarga"; }
        }
        @JavascriptInterface public String downloads() {
            JSONArray rows = new JSONArray();
            try (Cursor c = manager().query(new DownloadManager.Query())) {
                while (c != null && c.moveToNext()) {
                    int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    rows.put(new JSONObject()
                        .put("id", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_ID)))
                        .put("title", c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TITLE)))
                        .put("done", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)))
                        .put("total", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)))
                        .put("status", status == DownloadManager.STATUS_SUCCESSFUL ? "done" : status == DownloadManager.STATUS_FAILED ? "failed"
                            : status == DownloadManager.STATUS_PAUSED ? "paused" : status == DownloadManager.STATUS_RUNNING ? "running" : "pending"));
                }
            } catch (Exception ignored) {}
            return rows.toString();
        }
        @JavascriptInterface public void removeDownload(String id) {
            try { manager().remove(Long.parseLong(id)); } catch (NumberFormatException ignored) {}
        }
        @JavascriptInterface public boolean playDownload(String id) {
            try (Cursor c = manager().query(new DownloadManager.Query().setFilterById(Long.parseLong(id)))) {
                if (c == null || !c.moveToFirst()) return false;
                String local = c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI));
                if (local == null || !new File(Uri.parse(local).getPath()).exists()) return false;
                runOnUiThread(() -> Player.this.playNativeFallback(local, "", "", "", 0, false));
                return true;
            } catch (Exception error) { return false; }
        }
        @JavascriptInterface public synchronized String startPairing() {
            stopPairing();
            try {
                pairing = new Pairing(name -> getAssets().open(name), json -> runOnUiThread(() -> {
                    // JSONObject valida y vuelve a escapar lo recibido antes de entregarlo a la página.
                    try { web.evaluateJavascript("window.pairingReceived(" + new JSONObject(json) + ")", null); }
                    catch (org.json.JSONException ignored) {}
                }));
                return new JSONObject().put("url", pairing.start()).toString();
            } catch (Exception error) {
                stopPairing();
                return "{\"error\":\"Conecta este dispositivo a una red local.\"}";
            }
        }
        @JavascriptInterface public synchronized void stopPairing() {
            if (pairing != null) { pairing.stop(); pairing = null; }
        }
        @JavascriptInterface public String probe(String rawUrl,String ua,String ref,String org,String proxy) {
            HttpURLConnection conn=null;
            try {
                URL url=new URL(rawUrl);
                for(int i=0;i<8;i++){
                    if(!url.getProtocol().matches("https?"))return "other";
                    Proxy route=Proxy.NO_PROXY;
                    if(proxy!=null&&!proxy.isEmpty()&&url.getProtocol().equals("http")){
                        URL p=new URL(proxy);route=new Proxy(Proxy.Type.HTTP,new InetSocketAddress(p.getHost(),p.getPort()<0?80:p.getPort()));
                    }
                    conn=(HttpURLConnection)url.openConnection(route);conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(5000);conn.setReadTimeout(5000);
                    conn.setRequestProperty("Accept-Encoding","identity");
                    conn.setRequestProperty("User-Agent",ua==null||ua.isEmpty()?"Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36":ua);
                    if(ref!=null&&!ref.isEmpty())conn.setRequestProperty("Referer",ref);
                    if(org!=null&&!org.isEmpty())conn.setRequestProperty("Origin",org);
                    int code=conn.getResponseCode();
                    if(code>=300&&code<400){url=new URL(url,conn.getHeaderField("Location"));conn.disconnect();conn=null;continue;}
                    String type=conn.getContentType();
                    if(type!=null&&type.toLowerCase(Locale.ROOT).contains("mpegurl"))return "hls";
                    if(type!=null&&type.toLowerCase(Locale.ROOT).contains("mp2t"))return "ts";
                    InputStream in=code>=400?conn.getErrorStream():conn.getInputStream();
                    if(in==null)return "other";
                    byte[] prefix=new byte[8192];int n;
                    try(InputStream stream=in){n=stream.read(prefix);}
                    if(n<=0)return "other";
                    String head=new String(prefix,0,n,"UTF-8").replace("\uFEFF","").trim();
                    if(head.startsWith("#EXTM3U"))return "hls";
                    if(n>188&&(prefix[0]&0xff)==0x47&&(prefix[188]&0xff)==0x47)return "ts";
                    return "other";
                }
            }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
            return "other";
        }
        @JavascriptInterface public String fetch(String rawUrl,String ua,String ref,String org,String proxy) {
            HttpURLConnection conn=null;
            try {
                URL url=new URL(rawUrl);
                if(!url.getProtocol().matches("https?"))throw new IOException("Solo se admiten fuentes HTTP o HTTPS");
                Proxy route=Proxy.NO_PROXY;
                if(proxy!=null&&!proxy.isEmpty()&&url.getProtocol().equals("http")){
                    URL p=new URL(proxy);
                    route=new Proxy(Proxy.Type.HTTP,new InetSocketAddress(p.getHost(),p.getPort()<0?80:p.getPort()));
                }
                conn=(HttpURLConnection)url.openConnection(route);
                conn.setConnectTimeout(15000);conn.setReadTimeout(45000);
                conn.setRequestProperty("Accept","*/*");conn.setRequestProperty("Accept-Encoding","gzip");
                conn.setRequestProperty("User-Agent",ua==null||ua.isEmpty()?"Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36":ua);
                if(ref!=null&&!ref.isEmpty())conn.setRequestProperty("Referer",ref);
                if(org!=null&&!org.isEmpty())conn.setRequestProperty("Origin",org);
                int code=conn.getResponseCode();
                InputStream stream=code>=400?conn.getErrorStream():conn.getInputStream();
                if(stream==null)stream=new ByteArrayInputStream(new byte[0]);
                if("gzip".equalsIgnoreCase(conn.getHeaderField("Content-Encoding")))stream=new GZIPInputStream(stream);
                final int maxResponseBytes=32_000_000;
                long declaredLength=conn.getContentLengthLong();if(declaredLength>maxResponseBytes)throw new IOException("La respuesta del servicio supera 32 MB");
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] buffer=new byte[16384];int count;
                while((count=stream.read(buffer))!=-1){if(bytes.size()+count>maxResponseBytes)throw new IOException("La respuesta del servicio supera 32 MB");bytes.write(buffer,0,count);}
                JSONObject result=new JSONObject();result.put("status",code);result.put("url",conn.getURL().toString());result.put("body",bytes.toString("UTF-8"));
                result.put("type",conn.getContentType()==null?"text/plain; charset=utf-8":conn.getContentType());
                return result.toString();
            } catch(Exception error){try{return new JSONObject().put("error",error.getMessage()==null?"No se pudo contactar con el servidor":error.getMessage()).toString();}catch(Exception ignored){return "{}";}}
            finally{if(conn!=null)conn.disconnect();}
        }
    }
    private static String link(URL base,String ref,Uri uri)throws Exception{
        return uri.buildUpon().clearQuery().appendQueryParameter("u",new URL(base,ref).toString())
          .appendQueryParameter("ua",uri.getQueryParameter("ua")).appendQueryParameter("ref",uri.getQueryParameter("ref"))
          .appendQueryParameter("px",uri.getQueryParameter("px")).appendQueryParameter("org",uri.getQueryParameter("org")).build().toString();
    }
    private WebResourceResponse route(WebResourceRequest request)throws Exception{
        Uri uri=request.getUrl();
        String name=uri.getPath().substring(1);
        if((name.equals("api")||name.equals("p"))&&"OPTIONS".equalsIgnoreCase(request.getMethod())){
            Map<String,String> cors=new HashMap<>();cors.put("Access-Control-Allow-Origin","*");cors.put("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");cors.put("Access-Control-Allow-Headers","Range, Content-Type, Accept");cors.put("Access-Control-Max-Age","600");
            return new WebResourceResponse("text/plain","UTF-8",204,"No Content",cors,new ByteArrayInputStream(new byte[0]));
        }
        if(!name.equals("api")&&!name.equals("p")){
            boolean characterAsset=name.matches("characters/(goku|vegeta|gohan)\\.webp");
            if(!characterAsset&&!name.matches("[a-zA-Z0-9][a-zA-Z0-9._-]*"))throw new IOException();
            String mime=URLConnection.guessContentTypeFromName(name);
            if(name.endsWith(".js"))mime="application/javascript";
            if(name.endsWith(".css"))mime="text/css";
            if(name.endsWith(".webp"))mime="image/webp";
            boolean text=mime!=null&&(mime.startsWith("text/")||mime.equals("application/javascript"));
            return new WebResourceResponse(mime==null?"application/octet-stream":mime,text?"UTF-8":null,getAssets().open(name));
        }
        URL url=new URL(uri.getQueryParameter("u"));
        for(int i=0;i<9;i++){
            if(!url.getProtocol().matches("https?"))throw new IOException();
            String px=uri.getQueryParameter("px");
            Proxy proxy=Proxy.NO_PROXY;
            if(px!=null&&px.startsWith("http://")&&url.getProtocol().equals("http")){
                URL server=new URL(px);
                proxy=new Proxy(Proxy.Type.HTTP,new InetSocketAddress(server.getHost(),server.getPort()<0?80:server.getPort()));
            }
            HttpURLConnection conn=(HttpURLConnection)url.openConnection(proxy);
            conn.setInstanceFollowRedirects(false);
            // Live streams may remain open indefinitely and can pause between chunks.
            // A finite read timeout here turns a healthy IPTV stream into a silent
            // disconnect while WebView is still consuming the response.
            conn.setConnectTimeout(15000);conn.setReadTimeout(0);
            conn.setRequestProperty("Accept-Encoding","identity");
            String[] params={"ua","ref","org"},keys={"User-Agent","Referer","Origin"};
            for(int j=0;j<3;j++){
                String val=uri.getQueryParameter(params[j]);
                if(val!=null&&!val.isEmpty())conn.setRequestProperty(keys[j],val);
            }
            String range=request.getRequestHeaders().get("Range");
            if(range!=null)conn.setRequestProperty("Range",range);
            int code=conn.getResponseCode();
            if(code>=300&&code<400){
                url=new URL(url,conn.getHeaderField("Location"));conn.disconnect();continue;
            }
            InputStream data=code>=400?conn.getErrorStream():conn.getInputStream();
            String mime=conn.getContentType()==null?"application/octet-stream":conn.getContentType().split(";")[0];
            Map<String,String> headers=new HashMap<>();
            headers.put("Access-Control-Allow-Origin","*");headers.put("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");headers.put("Access-Control-Allow-Headers","Range, Content-Type, Accept");
            boolean manifest=name.equals("p")&&code==200&&(mime.toLowerCase(Locale.ROOT).contains("mpegurl")||url.getPath().toLowerCase(Locale.ROOT).endsWith(".m3u8"));
            if(name.equals("p")&&code==200&&!manifest){
                PushbackInputStream peek=new PushbackInputStream(data,8192);byte[] prefix=new byte[8192];int n=peek.read(prefix);
                if(n>0)peek.unread(prefix,0,n);data=peek;
                if(n>0)manifest=new String(prefix,0,n,"UTF-8").replace("\uFEFF","").trim().startsWith("#EXTM3U");
            }
            if(manifest){
                StringBuilder body=new StringBuilder();
                try(BufferedReader in=new BufferedReader(new InputStreamReader(data,"UTF-8"))){
                    String line;
                    Pattern pattern=Pattern.compile("URI=\"([^\"]+)\"");
                    while((line=in.readLine())!=null){
                        line=line.trim();
                        if(line.startsWith("#")){
                            Matcher match=pattern.matcher(line);
                            StringBuffer out=new StringBuffer();
                            while(match.find())match.appendReplacement(out,Matcher.quoteReplacement("URI=\""+link(url,match.group(1),uri)+"\""));
                            line=match.appendTail(out).toString();
                        }else if(!line.isEmpty())line=link(url,line,uri);
                        body.append(line).append('\n');
                    }
                }
                data=new ByteArrayInputStream(body.toString().getBytes("UTF-8"));mime="application/vnd.apple.mpegurl";
            }else for(String k:new String[]{"Content-Length","Content-Range","Accept-Ranges"})
                if(conn.getHeaderField(k)!=null)headers.put(k,conn.getHeaderField(k));
            // Keep the HttpURLConnection alive for the lifetime of the body stream;
            // disconnecting it as soon as the response returns truncates long streams.
            InputStream responseStream=data;
            InputStream ownedStream=new FilterInputStream(responseStream){
                @Override public void close()throws IOException{
                    try{super.close();}finally{conn.disconnect();}
                }
            };
            return new WebResourceResponse(mime,null,code,code<400?"OK":"Error",headers,ownedStream);
        }
        throw new IOException();
    }
    private DownloadManager manager() { return (DownloadManager) getSystemService(DOWNLOAD_SERVICE); }
    private void toast(String text) { android.widget.Toast.makeText(this, text, android.widget.Toast.LENGTH_LONG).show(); }
    private static void write(OutputStream stream, String text) throws IOException {
        try (OutputStream out = stream) { out.write(text.getBytes("UTF-8")); }
    }
    private void exitVideo() {
        if (video == null) return;
        frame.removeView(video); video = null; web.setVisibility(View.VISIBLE);
        leaveImmersiveVideo();
        if (closeVideo != null) { closeVideo.onCustomViewHidden(); closeVideo = null; }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 43) {
            String text = fileToSave;
            fileToSave = null;
            if (result != RESULT_OK || data == null || data.getData() == null || text == null) return;
            try { write(getContentResolver().openOutputStream(data.getData()), text); toast("Archivo guardado."); }
            catch (Exception error) { toast("No se pudo guardar el archivo."); }
        }
        if (code == 42 && picker != null) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            picker.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
            picker = null;
        }
    }
    @Override public void onBackPressed() {
        if (nativeFallback != null) closeNativeFallback(true);
        else if (video != null) exitVideo();
        // La página cierra primero su ventana, la pantalla completa o el catálogo.
        else web.evaluateJavascript("!!window.ivoryBack?.()", used -> { if (!"true".equals(used)) finish(); });
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String id = Reminders.idOf(intent);
        if (id != null) web.evaluateJavascript("window.openReminder?.(" + JSONObject.quote(id) + ")", null);
    }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { if (pairing != null) pairing.stop(); closeNativeFallback(false); web.destroy(); super.onDestroy(); }
}
