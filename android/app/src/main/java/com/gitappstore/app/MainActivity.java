package com.gitappstore.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

/**
 * Git App-Store 安卓客户端：WebView 套壳 + 原生下载安装桥
 * 与网页版共用同一套服务端与账号体系。
 */
public class MainActivity extends Activity {

    public static final String APP_VERSION = "1.0.0";
    /** 默认服务端地址（cpolar 公网）；连接失败时可长按标题栏或在错误弹窗里改，改完写入本机偏好 */
    public static final String SERVER_URL = "https://your-server.example.com";
    private static final String PREFS = "gas";
    private static final String KEY_SERVER = "server";

    private WebView web;
    private ProgressBar bar;
    private long lastDownloadId = -1L;

    /** 当前使用的服务端地址（可通过弹窗改） */
    private String serverUrl() {
        String v = getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_SERVER, SERVER_URL);
        if (v == null || v.trim().isEmpty()) v = SERVER_URL;
        v = v.trim();
        if (!v.startsWith("http")) v = "http://" + v;
        return v.endsWith("/") ? v.substring(0, v.length() - 1) : v;
    }

    /** 服务端连不上时，让用户填一个可用地址（例如 cpolar 域名变了） */
    private void askServer(String reason) {
        final EditText input = new EditText(this);
        input.setText(serverUrl());
        input.setSingleLine(true);
        new AlertDialog.Builder(this)
                .setTitle("连不上服务器")
                .setMessage((reason == null ? "" : reason + "\n\n")
                        + "请填写服务端地址（例如 http://xxxx.cpolar.top 或 http://192.168.1.10:2041）")
                .setView(input)
                .setCancelable(false)
                .setPositiveButton("保存并重连", (d, w) -> {
                    String v = input.getText().toString().trim();
                    if (v.isEmpty()) return;
                    if (!v.startsWith("http")) v = "http://" + v;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_SERVER, v).apply();
                    web.loadUrl(serverUrl());
                })
                .setNegativeButton("退出", (d, w) -> finish())
                .show();
    }

    private final BroadcastReceiver downloadReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
            if (id != lastDownloadId) return;
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) return;
            Uri uri = dm.getUriForDownloadedFile(id);
            if (uri == null) {
                Toast.makeText(MainActivity.this, "下载失败，请重试", Toast.LENGTH_SHORT).show();
                return;
            }
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(uri, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                startActivity(install);
            } catch (Exception e) {
                Toast.makeText(MainActivity.this, "无法拉起安装器：" + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        }
    };

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#FFC24B"));
        w.setNavigationBarColor(Color.parseColor("#FFF8F2"));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#FFF8F2"));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " GitAppStoreAndroid/" + APP_VERSION);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme() == null ? "" : u.getScheme();
                if (scheme.equals("http") || scheme.equals("https")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception ignored) {}
                return true;
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    runOnUiThread(() -> askServer(error == null ? "" : String.valueOf(error.getDescription())));
                }
            }

            @Override public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                askServer(description);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int newProgress) {
                if (bar == null) return;
                bar.setProgress(newProgress);
                bar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setProgress(0);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#FFB300")));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 8);
        root.addView(bar, lp);

        setContentView(root);
        web.loadUrl(serverUrl());
    }

    @Override protected void onResume() {
        super.onResume();
        IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(downloadReceiver, f, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(downloadReceiver, f);
        }
    }

    @Override protected void onPause() {
        try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) {}
        super.onPause();
    }

    @Override public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    /** 暴露给网页版的桥接对象 */
    public class Bridge {
        @JavascriptInterface public String getVersion() { return APP_VERSION; }

        @JavascriptInterface public String getPlatform() { return "android"; }

        @JavascriptInterface public String getServer() { return serverUrl(); }

        @JavascriptInterface public void toast(final String msg) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Toast.makeText(MainActivity.this, msg == null ? "" : msg, Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface public void copy(final String text) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Git App-Store", text));
                    Toast.makeText(MainActivity.this, "已复制", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface public void openExternal(String url) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception e) {
                toast("打不开链接：" + e.getMessage());
            }
        }

        /** 下载 APK，完成后自动拉起系统安装器 */
        @JavascriptInterface public void downloadApk(final String url, final String fileName) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                        if (dm == null) { toast("系统下载服务不可用"); return; }
                        String name = (fileName == null || fileName.trim().isEmpty()) ? "app-" + System.currentTimeMillis() + ".apk" : fileName;
                        if (!name.toLowerCase().endsWith(".apk")) name = name + ".apk";
                        DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                        req.setTitle("Git App-Store 正在下载");
                        req.setDescription(name);
                        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, name);
                        req.setMimeType("application/vnd.android.package-archive");
                        req.setAllowedOverMetered(true);
                        req.setAllowedOverRoaming(true);
                        lastDownloadId = dm.enqueue(req);
                        toast("正在下载 " + name);
                    } catch (Exception e) {
                        toast("下载失败：" + e.getMessage());
                    }
                }
            });
        }
    }
}
