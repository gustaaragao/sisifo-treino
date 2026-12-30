package com.sisifo.treino

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.io.ByteArrayInputStream
import java.util.concurrent.atomic.AtomicBoolean

class LegacyWebViewMigratorModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val ASSETS_HOST = "appassets.androidplatform.net"
        private const val MIGRATOR_URL = "https://$ASSETS_HOST/assets/legacy-migrator.html"
        private const val BRIDGE_NAME = "SisifoMigratorBridge"
        private const val TIMEOUT_MS = 12000L
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var activeWebView: WebView? = null
    private var activeTimeout: Runnable? = null

    override fun getName(): String = "SisifoLegacyMigrator"

    @SuppressLint("SetJavaScriptEnabled")
    @ReactMethod
    fun extractLegacyData(promise: Promise) {
        val settled = AtomicBoolean(false)

        fun finish(result: String?) {
            if (settled.compareAndSet(false, true)) {
                promise.resolve(result)
            }
            UiThreadUtil.runOnUiThread {
                cleanupActiveWebView()
            }
        }

        val timeoutRunnable = Runnable {
            finish(null)
        }

        UiThreadUtil.runOnUiThread {
            cleanupActiveWebView()
            activeTimeout = timeoutRunnable
            mainHandler.postDelayed(timeoutRunnable, TIMEOUT_MS)

            try {
                val assetLoader = WebViewAssetLoader.Builder()
                    .setDomain(ASSETS_HOST)
                    .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(reactContext))
                    .build()

                val webView = WebView(reactContext)
                activeWebView = webView

                webView.settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    databaseEnabled = true
                    allowFileAccess = false
                    allowContentAccess = false
                    cacheMode = WebSettings.LOAD_NO_CACHE
                }

                webView.webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): WebResourceResponse {
                        val uri: Uri? = request?.url
                        if (uri == null || !ASSETS_HOST.equals(uri.host, ignoreCase = true)) {
                            return WebResourceResponse(
                                "text/plain",
                                "UTF-8",
                                403,
                                "Forbidden",
                                emptyMap(),
                                ByteArrayInputStream(ByteArray(0))
                            )
                        }
                        val response = assetLoader.shouldInterceptRequest(uri)
                        if (response != null) {
                            val path = uri.path?.lowercase() ?: ""
                            if (path.endsWith(".html")) {
                                response.mimeType = "text/html"
                                response.encoding = "UTF-8"
                            }
                            return response
                        }
                        return WebResourceResponse(
                            "text/plain",
                            "UTF-8",
                            404,
                            "Not Found",
                            emptyMap(),
                            ByteArrayInputStream(ByteArray(0))
                        )
                    }

                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): Boolean {
                        val uri: Uri? = request?.url
                        return uri == null || !ASSETS_HOST.equals(uri.host, ignoreCase = true)
                    }
                }

                webView.addJavascriptInterface(
                    object {
                        @JavascriptInterface
                        fun onResult(json: String?) {
                            finish(json)
                        }
                    },
                    BRIDGE_NAME
                )

                webView.loadUrl(MIGRATOR_URL)
            } catch (_: Exception) {
                finish(null)
            }
        }
    }

    private fun cleanupActiveWebView() {
        activeTimeout?.let { mainHandler.removeCallbacks(it) }
        activeTimeout = null

        val wv = activeWebView
        activeWebView = null
        if (wv != null) {
            try {
                wv.stopLoading()
                wv.removeJavascriptInterface(BRIDGE_NAME)
                wv.destroy()
            } catch (_: Exception) {
            }
        }
    }

    override fun invalidate() {
        UiThreadUtil.runOnUiThread {
            cleanupActiveWebView()
        }
        super.invalidate()
    }
}
