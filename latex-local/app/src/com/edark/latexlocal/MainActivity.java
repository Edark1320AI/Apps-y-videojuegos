package com.edark.latexlocal;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.database.Cursor;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;
import org.json.JSONArray;
import org.json.JSONObject;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final int REQ_PICK_FILES = 4101;
    private static final int REQ_FILE_CHOOSER = 4102;
    private static final long MAX_IMPORT_BYTES = 40L * 1024 * 1024;
    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    static final String HOST = "appassets.androidplatform.net";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(false);
        WebView.setWebContentsDebuggingEnabled(true);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    fileChooserCallback = null;
                    return false;
                }
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path == null) return null;
                if (path.startsWith("/imported/")) return serveImported(path);
                if (path.equals("/") || path.equals("/index.html")) path = "/assets/www/index.html";
                if (!path.startsWith("/assets/")) return notFound();
                String assetPath = path.substring("/assets/".length());
                try {
                    InputStream in = getAssets().open(assetPath);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cross-Origin-Opener-Policy", "same-origin");
                    headers.put("Cross-Origin-Embedder-Policy", "require-corp");
                    headers.put("Cross-Origin-Resource-Policy", "same-origin");
                    headers.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(mimeFor(assetPath), encodingFor(assetPath), 200, "OK", headers, in);
                } catch (IOException e) {
                    return notFound();
                }
            }
        });
        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl("https://" + HOST + "/assets/www/index.html");
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
    }

    static String mimeFor(String p) {
        String l = p.toLowerCase();
        if (l.endsWith(".html")) return "text/html";
        if (l.endsWith(".js") || l.endsWith(".mjs")) return "text/javascript";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".wasm")) return "application/wasm";
        if (l.endsWith(".json")) return "application/json";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".txt") || l.endsWith(".ldf") || l.endsWith(".sty") || l.endsWith(".tex")) return "text/plain";
        return "application/octet-stream"; // .data y demás
    }

    static String encodingFor(String p) {
        String m = mimeFor(p);
        return (m.startsWith("text/") || m.equals("application/json")) ? "UTF-8" : null;
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    /** Sirve un archivo importado (cacheDir/imports/...) a la UI web. */
    private WebResourceResponse serveImported(String path) {
        try {
            String rel = Uri.decode(path.substring("/imported/".length()));
            File base = new File(getCacheDir(), "imports");
            File f = new File(base, rel);
            String canonBase = base.getCanonicalPath();
            if (!f.getCanonicalPath().startsWith(canonBase) || !f.isFile()) return notFound();
            Map<String, String> headers = new HashMap<>();
            headers.put("Cross-Origin-Opener-Policy", "same-origin");
            headers.put("Cross-Origin-Embedder-Policy", "require-corp");
            headers.put("Cross-Origin-Resource-Policy", "same-origin");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mimeFor(f.getName()), null, 200, "OK", headers,
                    new java.io.FileInputStream(f));
        } catch (Exception e) {
            return notFound();
        }
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0 && c.getString(i) != null) return c.getString(i);
            }
        } catch (Exception ignored) {}
        String seg = uri.getLastPathSegment();
        return seg != null ? seg : "archivo";
    }

    /** Copia los Uri elegidos a caché y avisa a JS con nombre+URL local. */
    private void deliverPickedFiles(java.util.List<Uri> uris) {
        new Thread(() -> {
            try {
                String session = String.valueOf(System.currentTimeMillis());
                File dir = new File(new File(getCacheDir(), "imports"), session);
                if (!dir.exists()) dir.mkdirs();
                JSONArray metas = new JSONArray();
                int idx = 0;
                for (Uri uri : uris) {
                    String name = displayName(uri);
                    File out = new File(dir, idx + "_" + sanitize(name, "archivo"));
                    long total = 0;
                    try (InputStream in = getContentResolver().openInputStream(uri);
                         FileOutputStream fos = new FileOutputStream(out)) {
                        if (in == null) throw new IOException("Sin acceso a " + name);
                        byte[] buf = new byte[65536];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            total += n;
                            if (total > MAX_IMPORT_BYTES) throw new IOException(name + " supera 40 MB");
                            fos.write(buf, 0, n);
                        }
                    }
                    JSONObject meta = new JSONObject();
                    meta.put("name", name);
                    meta.put("url", "https://" + HOST + "/imported/" + session + "/" + Uri.encode(out.getName()));
                    metas.put(meta);
                    idx++;
                }
                String js = "window.__onNativeFiles && window.__onNativeFiles(" + metas.toString() + ")";
                runOnUiThread(() -> webView.evaluateJavascript(js, null));
            } catch (Exception e) {
                String msg = JSONObject.quote("Error al importar: " + e.getMessage());
                runOnUiThread(() -> webView.evaluateJavascript(
                        "window.__onNativeError && window.__onNativeError(" + msg + ")", null));
            }
        }).start();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        java.util.List<Uri> uris = new java.util.ArrayList<>();
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    uris.add(data.getClipData().getItemAt(i).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
        }
        if (requestCode == REQ_PICK_FILES) {
            if (!uris.isEmpty()) deliverPickedFiles(uris);
        } else if (requestCode == REQ_FILE_CHOOSER) {
            if (fileChooserCallback != null) {
                fileChooserCallback.onReceiveValue(
                        uris.isEmpty() ? null : uris.toArray(new Uri[0]));
                fileChooserCallback = null;
            }
        }
    }

    private String sanitize(String name, String fallback) {
        if (name == null || name.trim().isEmpty()) return fallback;
        return name.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    /** Guarda en Descargas (MediaStore, API 29+) o en almacenamiento de la app. */
    private String saveToDownloads(String fileName, String mime, byte[] bytes) throws IOException {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/LaTeX Local");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IOException("MediaStore devolvió null");
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IOException("Sin stream de salida");
                out.write(bytes);
            }
            return "Descargas/LaTeX Local/" + fileName;
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
        if (dir == null) dir = getFilesDir();
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, fileName);
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes); }
        return f.getAbsolutePath();
    }

    private File writeShared(String fileName, byte[] bytes) throws IOException {
        File dir = new File(getCacheDir(), "shared");
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, fileName);
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes); }
        return f;
    }

    private Uri sharedUri(File f) {
        return new Uri.Builder().scheme("content")
                .authority("com.edark.latexlocal.files")
                .appendPath(f.getName()).build();
    }

    public class Bridge {
        /** Abre el selector de archivos del sistema (SAF, sin permisos). */
        @JavascriptInterface
        public void pickFiles() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        "text/*", "application/pdf", "application/zip",
                        "image/*", "font/*", "application/octet-stream"});
                try {
                    startActivityForResult(intent, REQ_PICK_FILES);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "No se pudo abrir el selector de archivos", Toast.LENGTH_LONG).show();
                }
            });
        }

        /** Guarda cualquier archivo (zip, tex, pdf…) en Descargas/LaTeX Local. */
        @JavascriptInterface
        public String saveFile(String fileName, String mime, String base64) {
            try {
                String name = sanitize(fileName, "archivo");
                String where = saveToDownloads(name,
                        mime == null || mime.isEmpty() ? "application/octet-stream" : mime,
                        Base64.decode(base64, Base64.DEFAULT));
                toast("Guardado en " + where);
                return where;
            } catch (Exception e) {
                toast("Error al guardar: " + e.getMessage());
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public String savePdf(String fileName, String base64) {
            try {
                String name = sanitize(fileName, "documento.pdf");
                String where = saveToDownloads(name, "application/pdf", Base64.decode(base64, Base64.DEFAULT));
                toast("PDF guardado en " + where);
                return where;
            } catch (Exception e) {
                toast("Error al guardar PDF: " + e.getMessage());
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public String saveTex(String fileName, String text) {
            try {
                String name = sanitize(fileName, "main.tex");
                String where = saveToDownloads(name, "text/x-tex", text.getBytes(StandardCharsets.UTF_8));
                toast("Guardado en " + where);
                return where;
            } catch (Exception e) {
                toast("Error al guardar: " + e.getMessage());
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public String sharePdf(String fileName, String base64) {
            try {
                String name = sanitize(fileName, "documento.pdf");
                File f = writeShared(name, Base64.decode(base64, Base64.DEFAULT));
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("application/pdf");
                intent.putExtra(Intent.EXTRA_STREAM, sharedUri(f));
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(intent, "Compartir PDF")));
                return "ok";
            } catch (Exception e) {
                return "ERROR: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public String openPdf(String fileName, String base64) {
            try {
                String name = sanitize(fileName, "documento.pdf");
                File f = writeShared(name, Base64.decode(base64, Base64.DEFAULT));
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(sharedUri(f), "application/pdf");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> {
                    try { startActivity(intent); }
                    catch (Exception e) { toast("No hay visor de PDF instalado"); }
                });
                return "ok";
            } catch (Exception e) {
                return "ERROR: " + e.getMessage();
            }
        }

        private void toast(String msg) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
        }
    }
}
