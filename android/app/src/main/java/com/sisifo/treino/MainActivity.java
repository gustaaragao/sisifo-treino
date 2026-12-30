package com.sisifo.treino;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import org.json.JSONObject;

public class MainActivity extends Activity {

    private static final String ASSETS_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + ASSETS_HOST + "/assets/www/index.html";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_SAVE_FILE = 1002;
    private static final int REQ_POST_NOTIFICATIONS = 1003;
    private static final int REQ_UNKNOWN_SOURCES = 1004;
    private static final int REST_ALARM_REQ_CODE = 4101;

    private static volatile boolean foreground = false;

    static boolean isForeground() {
        return foreground;
    }

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingSaveContent;
    private File pendingInstallApk;
    private boolean askedNotificationPermission;
    private final ApkUpdater apkUpdater = new ApkUpdater();

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.parseColor("#0A0A0B"));
        getWindow().setNavigationBarColor(Color.parseColor("#0A0A0B"));
        RestAlertReceiver.ensureChannels(this);

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(Color.parseColor("#0A0A0B"));
        webView.setOverScrollMode(WebView.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(ASSETS_HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || !ASSETS_HOST.equalsIgnoreCase(uri.getHost())) {
                    return null;
                }
                WebResourceResponse response = assetLoader.shouldInterceptRequest(uri);
                if (response != null) {
                    applyStrictMimeType(uri.getPath(), response);
                }
                return response;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return uri == null || !ASSETS_HOST.equalsIgnoreCase(uri.getHost());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams fileChooserParams
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "application/json",
                            "text/*",
                            "application/csv",
                            "application/vnd.ms-excel",
                            "application/octet-stream"
                    });
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "SisifoAndroid");
        setContentView(webView);
        webView.loadUrl(START_URL);
    }

    private void applyStrictMimeType(String rawPath, WebResourceResponse response) {
        if (rawPath == null) return;
        String lower = rawPath.toLowerCase();
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
            response.setMimeType("text/javascript");
            response.setEncoding("UTF-8");
        } else if (lower.endsWith(".css")) {
            response.setMimeType("text/css");
            response.setEncoding("UTF-8");
        } else if (lower.endsWith(".html")) {
            response.setMimeType("text/html");
            response.setEncoding("UTF-8");
        } else if (lower.endsWith(".svg")) {
            response.setMimeType("image/svg+xml");
            response.setEncoding("UTF-8");
        } else if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) {
            response.setMimeType("application/json");
            response.setEncoding("UTF-8");
        } else if (lower.endsWith(".png")) {
            response.setMimeType("image/png");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback == null) return;
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        } else if (requestCode == REQ_SAVE_FILE) {
            String content = pendingSaveContent;
            pendingSaveContent = null;
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null && content != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out != null) {
                        out.write(content.getBytes(StandardCharsets.UTF_8));
                        out.flush();
                        Toast.makeText(this, "Arquivo salvo com sucesso!", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(this, "Erro ao salvar arquivo.", Toast.LENGTH_SHORT).show();
                }
            }
        } else if (requestCode == REQ_UNKNOWN_SOURCES) {
            File apk = pendingInstallApk;
            pendingInstallApk = null;
            if (apk != null && apk.exists()) {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                    launchApkInstaller(apk);
                } else {
                    emitUpdateStatus("error", 0, "", "Permissão de instalação não concedida.");
                }
            }
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        String js = "(function(){"
                + "var m=document.querySelector('app-modal .modal-backdrop.open [data-modal-action=\"close\"]');"
                + "if(m){m.click();return 'handled';}"
                + "var b=document.querySelector('[data-plans-action=\"back\"]');"
                + "if(b){b.click();return 'handled';}"
                + "var a=document.querySelector('app-bottom-nav .nav-btn.active');"
                + "if(a&&a.dataset.tab!=='home'){"
                + "var h=document.querySelector('app-bottom-nav .nav-btn[data-tab=\"home\"]');"
                + "if(h){h.click();return 'handled';}"
                + "}"
                + "return 'exit';"
                + "})()";

        webView.evaluateJavascript(js, value -> {
            if ("\"exit\"".equals(value)) {
                moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        RestAlertReceiver.cancelNotification(this);
    }

    @Override
    protected void onPause() {
        foreground = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        foreground = false;
        apkUpdater.shutdown();
        if (webView != null) {
            webView.removeJavascriptInterface("SisifoAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void dispatchNativeUpdateJson(final JSONObject payload) {
        if (payload == null) return;
        final String jsonText = payload.toString()
                .replace("\u2028", "\\u2028")
                .replace("\u2029", "\\u2029");
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed() || webView == null) return;
            webView.evaluateJavascript(
                    "window.__sisifoOnNativeUpdateEvent && window.__sisifoOnNativeUpdateEvent(" + jsonText + ");",
                    null
            );
        });
    }

    private void emitUpdateStatus(String type, int progress, String remoteVersion, String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", type);
            obj.put("progress", progress);
            obj.put("remoteVersion", remoteVersion != null ? remoteVersion : "");
            obj.put("message", message != null ? message : "");
            dispatchNativeUpdateJson(obj);
        } catch (Exception ignored) {
        }
    }

    private void launchApkInstaller(final File apkFile) {
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed() || apkFile == null || !apkFile.exists()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApk = apkFile;
                emitUpdateStatus(
                        "permission-required",
                        100,
                        "",
                        "Permita 'Instalar apps desconhecidos' para o Sísifo Treino e volte para concluir."
                );
                try {
                    Intent settingsIntent = new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())
                    );
                    startActivityForResult(settingsIntent, REQ_UNKNOWN_SOURCES);
                } catch (Exception e) {
                    pendingInstallApk = null;
                    emitUpdateStatus("error", 0, "", "Não foi possível abrir as permissões de instalação.");
                }
                return;
            }

            try {
                Uri apkUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                emitUpdateStatus("installing", 100, "", "Abrindo instalador do Android...");
                startActivity(installIntent);
            } catch (Exception e) {
                emitUpdateStatus("error", 0, "", "Não foi possível abrir o instalador do APK.");
            }
        });
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || askedNotificationPermission) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED) {
            return;
        }
        askedNotificationPermission = true;
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            ActivityCompat.requestPermissions(
                    MainActivity.this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REQ_POST_NOTIFICATIONS
            );
        });
    }

    private PendingIntent buildRestAlertPendingIntent(String label, boolean sound, boolean vibrate) {
        Intent intent = new Intent(this, RestAlertReceiver.class);
        intent.putExtra(RestAlertReceiver.EXTRA_LABEL, label != null ? label : "Descanso");
        intent.putExtra(RestAlertReceiver.EXTRA_SOUND, sound);
        intent.putExtra(RestAlertReceiver.EXTRA_VIBRATE, vibrate);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(this, REST_ALARM_REQ_CODE, intent, flags);
    }

    private String sanitizeFilename(String filename) {
        if (filename == null || filename.trim().isEmpty()) {
            return "sisifo-treino-backup.json";
        }
        String cleaned = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        while (cleaned.startsWith(".")) {
            cleaned = cleaned.substring(1);
        }
        return cleaned.isEmpty() ? "sisifo-treino-backup.json" : cleaned;
    }

    private class AndroidBridge {

        @JavascriptInterface
        public boolean isNativeApk() {
            return true;
        }

        @JavascriptInterface
        public String getVersionName() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public int getVersionCode() {
            return BuildConfig.VERSION_CODE;
        }

        @JavascriptInterface
        public boolean shareFile(final String filename, final String mimeType, final String content) {
            if (content == null) return false;
            try {
                File dir = new File(getCacheDir(), "exports");
                if (!dir.exists() && !dir.mkdirs()) {
                    return false;
                }
                File outFile = new File(dir, sanitizeFilename(filename));
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(content.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                }

                Uri uri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                );
                String safeMime = (mimeType != null && !mimeType.trim().isEmpty())
                        ? mimeType
                        : "application/json";

                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(safeMime);
                shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
                shareIntent.putExtra(Intent.EXTRA_SUBJECT, "Backup Sísifo Treino");
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    try {
                        startActivity(Intent.createChooser(shareIntent, "Compartilhar backup"));
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Nenhum app disponível para compartilhar.", Toast.LENGTH_SHORT).show();
                    }
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean saveFile(final String filename, final String mimeType, final String content) {
            if (content == null) return false;
            final String safeName = sanitizeFilename(filename);
            final String safeMime = (mimeType != null && !mimeType.trim().isEmpty())
                    ? mimeType
                    : "application/json";

            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                pendingSaveContent = content;
                try {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(safeMime);
                    intent.putExtra(Intent.EXTRA_TITLE, safeName);
                    startActivityForResult(intent, REQ_SAVE_FILE);
                } catch (Exception e) {
                    pendingSaveContent = null;
                    Toast.makeText(MainActivity.this, "Não foi possível abrir o seletor de salvamento.", Toast.LENGTH_SHORT).show();
                }
            });
            return true;
        }

        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public boolean vibrate(String patternCsv) {
            try {
                Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (vibrator == null || !vibrator.hasVibrator()) return false;

                String[] parts = (patternCsv == null || patternCsv.trim().isEmpty())
                        ? new String[]{"180"}
                        : patternCsv.split(",");
                long[] pattern = new long[parts.length + 1];
                pattern[0] = 0L;
                for (int i = 0; i < parts.length; i++) {
                    pattern[i + 1] = Math.max(0L, Long.parseLong(parts[i].trim()));
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1));
                } else {
                    vibrator.vibrate(pattern, -1);
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean setKeepScreenOn(final boolean enabled) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (enabled) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean scheduleRestAlert(
                final long delayMs,
                final String label,
                final boolean soundEnabled,
                final boolean vibrationEnabled
        ) {
            try {
                if (delayMs < 1000L) return false;
                requestNotificationPermissionIfNeeded();
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am == null) return false;

                PendingIntent pi = buildRestAlertPendingIntent(label, soundEnabled, vibrationEnabled);
                am.cancel(pi);
                long triggerAt = System.currentTimeMillis() + delayMs;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean cancelRestAlert() {
            try {
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am != null) {
                    Intent intent = new Intent(MainActivity.this, RestAlertReceiver.class);
                    int flags = PendingIntent.FLAG_NO_CREATE;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        flags |= PendingIntent.FLAG_IMMUTABLE;
                    }
                    PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, REST_ALARM_REQ_CODE, intent, flags);
                    if (pi != null) {
                        am.cancel(pi);
                        pi.cancel();
                    }
                }
                RestAlertReceiver.cancelNotification(MainActivity.this);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public boolean haptic(final String style) {
            try {
                Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (vibrator == null || !vibrator.hasVibrator()) return false;
                String s = style != null ? style.trim().toLowerCase() : "light";

                if ("success".equals(s)) {
                    long[] pat = new long[]{0L, 22L, 55L, 42L};
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createWaveform(pat, -1));
                    } else {
                        vibrator.vibrate(pat, -1);
                    }
                    return true;
                }
                if ("warning".equals(s)) {
                    long[] pat = new long[]{0L, 55L, 65L, 55L};
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createWaveform(pat, -1));
                    } else {
                        vibrator.vibrate(pat, -1);
                    }
                    return true;
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    int effect = "medium".equals(s)
                            ? VibrationEffect.EFFECT_CLICK
                            : VibrationEffect.EFFECT_TICK;
                    vibrator.vibrate(VibrationEffect.createPredefined(effect));
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    long dur = "medium".equals(s) ? 30L : 15L;
                    vibrator.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate("medium".equals(s) ? 30L : 15L);
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean checkAppUpdate(final boolean silent) {
            apkUpdater.checkForUpdate(BuildConfig.VERSION_NAME, silent, MainActivity.this::dispatchNativeUpdateJson);
            return true;
        }

        @JavascriptInterface
        public boolean downloadAndInstallUpdate(final String downloadUrl, final String remoteVersion) {
            apkUpdater.downloadApk(
                    MainActivity.this,
                    downloadUrl,
                    remoteVersion != null ? remoteVersion : "",
                    new ApkUpdater.DownloadCallback() {
                        @Override
                        public void onProgress(int percent, String version) {
                            emitUpdateStatus("downloading", percent, version, "Baixando APK (" + percent + "%)...");
                        }

                        @Override
                        public void onDownloaded(File apkFile, String version) {
                            launchApkInstaller(apkFile);
                        }

                        @Override
                        public void onError(String message) {
                            emitUpdateStatus("error", 0, remoteVersion, message);
                        }
                    }
            );
            return true;
        }
    }
}
