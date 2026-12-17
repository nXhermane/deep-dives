// Copyright (c) 2025 TikTok Pte. Ltd.
// Licensed under the Apache License Version 2.0 that can be found in the
// LICENSE file in the root directory of this source tree.
package com.example.sparkling.go

import android.content.Context
import android.util.Log
import com.lynx.tasm.provider.AbsTemplateProvider
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.util.concurrent.TimeUnit

internal fun buildDevTemplateUrl(baseUrl: String, uri: String): String? {
    val base = baseUrl.trim().trimEnd('/')
    val path = uri.removePrefix("./").trimStart('/')
    if (base.isEmpty() || path.isEmpty()) return null
    return "$base/$path"
}

internal fun loadTemplateBytes(
    uri: String,
    devServerBaseUrl: String,
    isDebug: Boolean,
    loadFromDevServer: (String) -> ByteArray?,
    loadFromAssets: (String) -> ByteArray,
): ByteArray {
    if (!isDebug) return loadFromAssets(uri)

    val devUrl = buildDevTemplateUrl(devServerBaseUrl, uri)
        ?: throw IOException("Could not resolve the development bundle URL for $uri")
    val template = loadFromDevServer(devUrl)
        ?: throw IOException("Dev server returned no Lynx bundle for $uri")
    if (template.isEmpty()) throw IOException("Dev server returned an empty Lynx bundle for $uri")
    return template
}

internal fun requireSuccessfulDevTemplate(responseCode: Int, body: ByteArray?): ByteArray {
    if (responseCode !in 200..299) {
        throw IOException("Dev server returned HTTP $responseCode")
    }
    return body?.takeIf { it.isNotEmpty() }
        ?: throw IOException("Dev server returned an empty Lynx bundle")
}

class BuiltinTemplateProvider(context: Context) : AbsTemplateProvider() {

    private val appContext = context.applicationContext
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    override fun loadTemplate(uri: String, callback: Callback) {
        Thread {
            try {
                val template = loadTemplateBytes(
                    uri,
                    BuildConfig.LYNX_DEV_SERVER_URL,
                    BuildConfig.DEBUG,
                    ::loadFromDevServer,
                    ::loadFromAssets,
                )
                callback.onSuccess(template)
            } catch (e: Exception) {
                Log.e(TAG, "Could not load Lynx template for $uri", e)
                callback.onFailed(e.message)
            }
        }.start()
    }

    private fun loadFromDevServer(url: String): ByteArray? {
        val request = Request.Builder().url(url).build()
        httpClient.newCall(request).execute().use { response ->
            return requireSuccessfulDevTemplate(response.code, response.body?.bytes())
        }
    }

    private fun loadFromAssets(uri: String): ByteArray {
        appContext.assets.open(uri).use { inputStream ->
            ByteArrayOutputStream().use { byteArrayOutputStream ->
                val buffer = ByteArray(1024)
                var length: Int
                while ((inputStream.read(buffer).also { length = it }) != -1) {
                    byteArrayOutputStream.write(buffer, 0, length)
                }
                return byteArrayOutputStream.toByteArray()
            }
        }
    }

    private companion object {
        const val TAG = "BuiltinTemplateProvider"
    }
}
