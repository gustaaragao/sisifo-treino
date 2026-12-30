package com.sisifo.treino;

import android.content.Context;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Verificador e baixador nativo de atualizações do APK via GitHub Releases pública.
 * Mantém o aplicativo 100% offline-first: só acessa a rede sob demanda ou checagem silenciosa.
 */
public class ApkUpdater {

    private static final String LATEST_RELEASE_API =
            "https://api.github.com/repos/gustaaragao/sisifo-treino/releases/latest";
    private static final String USER_AGENT = "SisifoTreino-Android";
    private static final int CONNECT_TIMEOUT_MS = 10000;
    private static final int READ_TIMEOUT_MS = 20000;
    private static final int MAX_REDIRECTS = 5;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean busy = false;

    public interface CheckCallback {
        void onResult(JSONObject payload);
    }

    public interface DownloadCallback {
        void onProgress(int percent, String version);
        void onDownloaded(File apkFile, String version);
        void onError(String message);
    }

    public void shutdown() {
        executor.shutdownNow();
    }

    public static boolean isAllowedGithubHost(String urlString) {
        if (urlString == null) return false;
        Uri uri = Uri.parse(urlString);
        if (!"https".equalsIgnoreCase(uri.getScheme())) return false;
        String host = uri.getHost();
        if (host == null) return false;
        String h = host.toLowerCase(Locale.ROOT);
        return h.equals("github.com")
                || h.equals("api.github.com")
                || h.equals("objects.githubusercontent.com")
                || h.equals("release-assets.githubusercontent.com")
                || h.endsWith(".githubusercontent.com");
    }

    static int[] parseSemver(String raw) {
        if (raw == null) return new int[]{0, 0, 0};
        String cleaned = raw.trim().replaceFirst("^[vV]", "");
        int sep = cleaned.indexOf('+');
        if (sep >= 0) cleaned = cleaned.substring(0, sep);
        sep = cleaned.indexOf('-');
        if (sep >= 0) cleaned = cleaned.substring(0, sep);

        String[] parts = cleaned.split("\\.");
        int[] out = new int[]{0, 0, 0};
        for (int i = 0; i < Math.min(3, parts.length); i++) {
            try {
                out[i] = Integer.parseInt(parts[i].replaceAll("[^0-9]", ""));
            } catch (Exception ignored) {
                out[i] = 0;
            }
        }
        return out;
    }

    public static boolean isNewerVersion(String remoteVersion, String currentVersion) {
        int[] r = parseSemver(remoteVersion);
        int[] c = parseSemver(currentVersion);
        for (int i = 0; i < 3; i++) {
            if (r[i] != c[i]) return r[i] > c[i];
        }
        return false;
    }

    public void checkForUpdate(final String currentVersion, final boolean silent, final CheckCallback callback) {
        if (busy) {
            emitCheckError(callback, silent, "Já existe uma atualização em andamento.");
            return;
        }
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = openGithubConnection(LATEST_RELEASE_API, "application/vnd.github+json");
                int code = conn.getResponseCode();
                if (code == 404 || code == 403) {
                    emitCheckError(callback, silent,
                            "Não foi possível consultar Releases (verifique se o repositório está público).");
                    return;
                }
                if (code < 200 || code >= 300) {
                    emitCheckError(callback, silent, "Falha ao verificar atualizações (HTTP " + code + ").");
                    return;
                }

                String body = readStreamText(conn.getInputStream());
                JSONObject release = new JSONObject(body);
                String tagName = release.optString("tag_name", "").trim();
                String remoteVersion = tagName.replaceFirst("^[vV]", "");
                String releaseUrl = release.optString("html_url", "");

                String downloadUrl = "";
                long apkSize = 0L;
                JSONArray assets = release.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.optJSONObject(i);
                        if (asset == null) continue;
                        String name = asset.optString("name", "").toLowerCase(Locale.ROOT);
                        String url = asset.optString("browser_download_url", "");
                        if (name.equals("sisifo-treino.apk") && isAllowedGithubHost(url)) {
                            downloadUrl = url;
                            apkSize = asset.optLong("size", 0L);
                            break;
                        }
                        if (downloadUrl.isEmpty() && name.endsWith(".apk") && isAllowedGithubHost(url)) {
                            downloadUrl = url;
                            apkSize = asset.optLong("size", 0L);
                        }
                    }
                }

                JSONObject out = new JSONObject();
                out.put("silent", silent);
                out.put("currentVersion", currentVersion);
                out.put("remoteVersion", remoteVersion);
                out.put("releaseUrl", releaseUrl);

                if (!remoteVersion.isEmpty() && isNewerVersion(remoteVersion, currentVersion) && !downloadUrl.isEmpty()) {
                    out.put("type", "update-available");
                    out.put("downloadUrl", downloadUrl);
                    out.put("sizeBytes", apkSize);
                    out.put("message", "Nova versão v" + remoteVersion + " disponível.");
                } else {
                    out.put("type", "up-to-date");
                    out.put("message", "Seu aplicativo já está na versão mais recente.");
                }
                callback.onResult(out);
            } catch (Exception e) {
                emitCheckError(callback, silent, "Sem conexão ou falha ao consultar GitHub Releases.");
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    public void downloadApk(
            final Context context,
            final String downloadUrl,
            final String remoteVersion,
            final DownloadCallback callback
    ) {
        if (busy) {
            callback.onError("Já existe um download de atualização em andamento.");
            return;
        }
        if (!isAllowedGithubHost(downloadUrl)) {
            callback.onError("Endereço de download não permitido.");
            return;
        }

        busy = true;
        executor.execute(() -> {
            HttpURLConnection conn = null;
            File tmpFile = null;
            try {
                conn = openFollowingGithubRedirects(downloadUrl);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    callback.onError("Falha ao baixar APK (HTTP " + code + ").");
                    return;
                }

                File updatesDir = new File(context.getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    callback.onError("Não foi possível preparar pasta temporária para atualização.");
                    return;
                }

                tmpFile = new File(updatesDir, "sisifo-treino-update.tmp");
                File finalFile = new File(updatesDir, "sisifo-treino-update.apk");
                if (tmpFile.exists()) tmpFile.delete();
                if (finalFile.exists()) finalFile.delete();

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0L;
                int lastPercent = -1;

                callback.onProgress(0, remoteVersion);

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(tmpFile)) {
                    byte[] buf = new byte[16384];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        out.write(buf, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(99L, (downloaded * 100L) / totalBytes);
                            if (pct != lastPercent && (pct - lastPercent >= 4 || pct == 99)) {
                                lastPercent = pct;
                                callback.onProgress(pct, remoteVersion);
                            }
                        }
                    }
                    out.flush();
                }

                if (downloaded < 100_000L || !tmpFile.renameTo(finalFile)) {
                    if (tmpFile.exists()) tmpFile.delete();
                    callback.onError("Arquivo APK baixado está incompleto.");
                    return;
                }

                callback.onProgress(100, remoteVersion);
                callback.onDownloaded(finalFile, remoteVersion);
            } catch (Exception e) {
                if (tmpFile != null && tmpFile.exists()) tmpFile.delete();
                callback.onError("Erro ao baixar atualização. Verifique sua conexão e tente novamente.");
            } finally {
                busy = false;
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void emitCheckError(CheckCallback callback, boolean silent, String message) {
        try {
            JSONObject out = new JSONObject();
            out.put("type", "error");
            out.put("silent", silent);
            out.put("message", message);
            callback.onResult(out);
        } catch (Exception ignored) {
        }
    }

    private HttpURLConnection openGithubConnection(String urlStr, String acceptHeader) throws Exception {
        if (!isAllowedGithubHost(urlStr)) {
            throw new SecurityException("Host não permitido: " + urlStr);
        }
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
        conn.setReadTimeout(READ_TIMEOUT_MS);
        conn.setRequestMethod("GET");
        conn.setRequestProperty("User-Agent", USER_AGENT);
        if (acceptHeader != null) {
            conn.setRequestProperty("Accept", acceptHeader);
        }
        return conn;
    }

    private HttpURLConnection openFollowingGithubRedirects(String initialUrl) throws Exception {
        String currentUrl = initialUrl;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            HttpURLConnection conn = openGithubConnection(currentUrl, "application/octet-stream");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String next = conn.getHeaderField("Location");
                conn.disconnect();
                if (next == null || next.trim().isEmpty()) {
                    throw new SecurityException("Redirecionamento inválido durante download.");
                }
                String resolved = new URL(new URL(currentUrl), next).toString();
                if (!isAllowedGithubHost(resolved)) {
                    throw new SecurityException("Redirecionamento inválido durante download.");
                }
                currentUrl = resolved;
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Excesso de redirecionamentos ao baixar APK.");
    }

    private String readStreamText(InputStream in) throws Exception {
        StringBuilder sb = new StringBuilder();
        final int maxChars = 512 * 1024;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            char[] buf = new char[4096];
            int n;
            while ((n = reader.read(buf)) != -1) {
                if (sb.length() + n > maxChars) {
                    throw new IllegalStateException("Resposta da API excedeu o limite esperado.");
                }
                sb.append(buf, 0, n);
            }
        }
        return sb.toString();
    }
}
