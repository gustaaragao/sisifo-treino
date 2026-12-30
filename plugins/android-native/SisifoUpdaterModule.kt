package com.sisifo.treino

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject
import java.io.File

class SisifoUpdaterModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val EVENT_NAME = "sisifoUpdateEvent"
        private const val REQ_UNKNOWN_SOURCES = 1004
    }

    private val apkUpdater = ApkUpdater()
    private var pendingInstallApk: File? = null
    private var pendingRemoteVersion: String = ""

    private val activityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?
        ) {
            if (requestCode != REQ_UNKNOWN_SOURCES) return
            val apk = pendingInstallApk
            val remoteVersion = pendingRemoteVersion
            pendingInstallApk = null
            pendingRemoteVersion = ""

            if (apk != null && apk.exists()) {
                val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
                    reactContext.packageManager.canRequestPackageInstalls()
                if (allowed) {
                    launchApkInstaller(apk, remoteVersion)
                } else {
                    emitStatus(
                        type = "error",
                        progress = 0,
                        remoteVersion = remoteVersion,
                        message = "Permissão de instalação não concedida."
                    )
                }
            }
        }
    }

    init {
        reactContext.addActivityEventListener(activityEventListener)
    }

    override fun getName(): String = "SisifoUpdater"

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun isSupported(): Boolean = true

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun getVersionName(): String {
        return try {
            val info = getPackageInfo()
            info.versionName ?: "2.0.0"
        } catch (_: Exception) {
            "2.0.0"
        }
    }

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun getVersionCode(): Int {
        return try {
            val info = getPackageInfo()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.longVersionCode.toInt()
            } else {
                @Suppress("DEPRECATION")
                info.versionCode
            }
        } catch (_: Exception) {
            20000
        }
    }

    @ReactMethod
    fun checkForUpdate(silent: Boolean) {
        apkUpdater.checkForUpdate(getVersionName(), silent) { payload ->
            emitJson(payload)
        }
    }

    @ReactMethod
    fun downloadAndInstallUpdate(downloadUrl: String, remoteVersion: String) {
        val safeVersion = remoteVersion
        apkUpdater.downloadApk(
            reactContext,
            downloadUrl,
            safeVersion,
            object : ApkUpdater.DownloadCallback {
                override fun onProgress(percent: Int, version: String) {
                    emitStatus(
                        type = "downloading",
                        progress = percent,
                        remoteVersion = version,
                        message = "Baixando APK ($percent%)..."
                    )
                }

                override fun onDownloaded(apkFile: File, version: String) {
                    launchApkInstaller(apkFile, version)
                }

                override fun onError(message: String) {
                    emitStatus(
                        type = "error",
                        progress = 0,
                        remoteVersion = safeVersion,
                        message = message
                    )
                }
            }
        )
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Necessário para NativeEventEmitter no React Native sem warnings.
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Necessário para NativeEventEmitter no React Native sem warnings.
    }

    override fun invalidate() {
        reactContext.removeActivityEventListener(activityEventListener)
        apkUpdater.shutdown()
        super.invalidate()
    }

    @Suppress("DEPRECATION")
    private fun getPackageInfo() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        reactContext.packageManager.getPackageInfo(
            reactContext.packageName,
            PackageManager.PackageInfoFlags.of(0)
        )
    } else {
        reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
    }

    private fun launchApkInstaller(apkFile: File, remoteVersion: String) {
        UiThreadUtil.runOnUiThread {
            if (!apkFile.exists()) return@runOnUiThread

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !reactContext.packageManager.canRequestPackageInstalls()
            ) {
                pendingInstallApk = apkFile
                pendingRemoteVersion = remoteVersion
                emitStatus(
                    type = "permission-required",
                    progress = 100,
                    remoteVersion = remoteVersion,
                    message = "Permita 'Instalar apps desconhecidos' para o Sísifo Treino e volte para concluir."
                )
                try {
                    val settingsIntent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${reactContext.packageName}")
                    )
                    val activity = currentActivity
                    if (activity != null && !activity.isFinishing && !activity.isDestroyed) {
                        activity.startActivityForResult(settingsIntent, REQ_UNKNOWN_SOURCES)
                    } else {
                        settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        reactContext.startActivity(settingsIntent)
                    }
                } catch (_: Exception) {
                    pendingInstallApk = null
                    pendingRemoteVersion = ""
                    emitStatus(
                        type = "error",
                        progress = 0,
                        remoteVersion = remoteVersion,
                        message = "Não foi possível abrir as permissões de instalação."
                    )
                }
                return@runOnUiThread
            }

            try {
                val apkUri = FileProvider.getUriForFile(
                    reactContext,
                    "${reactContext.packageName}.fileprovider",
                    apkFile
                )
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                emitStatus(
                    type = "installing",
                    progress = 100,
                    remoteVersion = remoteVersion,
                    message = "Abrindo instalador do Android..."
                )
                reactContext.startActivity(installIntent)
            } catch (_: Exception) {
                emitStatus(
                    type = "error",
                    progress = 0,
                    remoteVersion = remoteVersion,
                    message = "Não foi possível abrir o instalador do APK."
                )
            }
        }
    }

    private fun emitStatus(
        type: String,
        progress: Int,
        remoteVersion: String,
        message: String
    ) {
        val map = Arguments.createMap().apply {
            putString("type", type)
            putInt("progress", progress)
            putString("remoteVersion", remoteVersion)
            putString("message", message)
        }
        emitMap(map)
    }

    private fun emitJson(payload: JSONObject?) {
        if (payload == null) return
        val map = Arguments.createMap()
        val keys = payload.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            val value = payload.opt(key)
            when (value) {
                is Boolean -> map.putBoolean(key, value)
                is Int -> map.putInt(key, value)
                is Long -> map.putDouble(key, value.toDouble())
                is Double -> map.putDouble(key, value)
                is String -> map.putString(key, value)
                JSONObject.NULL, null -> map.putNull(key)
                else -> map.putString(key, value.toString())
            }
        }
        emitMap(map)
    }

    private fun emitMap(params: WritableMap) {
        try {
            if (!reactContext.hasActiveReactInstance()) return
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT_NAME, params)
        } catch (_: Exception) {
        }
    }
}
