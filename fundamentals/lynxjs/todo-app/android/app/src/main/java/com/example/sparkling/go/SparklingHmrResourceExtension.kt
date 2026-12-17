package com.example.sparkling.go

import android.util.Log
import com.lynx.tasm.LynxBooleanOption
import com.lynx.tasm.LynxViewBuilder
import com.lynx.tasm.resourceprovider.LynxResourceCallback
import com.lynx.tasm.resourceprovider.LynxResourceRequest
import com.lynx.tasm.resourceprovider.LynxResourceResponse
import com.lynx.tasm.resourceprovider.generic.LynxGenericResourceFetcher
import com.lynx.tasm.resourceprovider.generic.StreamDelegate
import com.lynx.tasm.service.ILynxTrailService
import com.lynx.tasm.service.ILynxTrailServiceExtension
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit

internal fun resolveDevResourceUrl(baseUrl: String, resourceUrl: String): String? {
    val serverUrl = "${baseUrl.trim().trimEnd('/')}/".toHttpUrlOrNull() ?: return null
    val resolvedUrl = serverUrl.resolve(resourceUrl) ?: return null
    if (resolvedUrl.scheme != serverUrl.scheme ||
        resolvedUrl.host != serverUrl.host ||
        resolvedUrl.port != serverUrl.port
    ) {
        return null
    }
    return resolvedUrl.toString()
}

internal class SparklingHmrResourceExtension(baseUrl: String) :
    ILynxTrailService,
    ILynxTrailServiceExtension {
    private val resourceFetcher = RspeedyHmrResourceFetcher(baseUrl)

    override fun stringValueForTrailKey(key: String): String? = null

    override fun objectValueForTrailKey(key: String): Any? = null

    override fun getAllValues(): Map<String, Any> = emptyMap()

    override fun parseLynxViewBuilder(builder: LynxViewBuilder) {
        builder.setEnableGenericResourceFetcher(LynxBooleanOption.TRUE)
        builder.setGenericResourceFetcher(resourceFetcher)
    }
}

private class RspeedyHmrResourceFetcher(private val baseUrl: String) : LynxGenericResourceFetcher() {
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .followRedirects(false)
        .build()

    override fun fetchResource(
        request: LynxResourceRequest,
        callback: LynxResourceCallback<ByteArray>,
    ) {
        val resourceUrl = resolveDevResourceUrl(baseUrl, request.url)
        if (resourceUrl == null) {
            fail(callback, IOException("HMR resource is outside the configured dev server"))
            return
        }

        val call = try {
            httpClient.newCall(Request.Builder().url(resourceUrl).get().build())
        } catch (e: IllegalArgumentException) {
            fail(callback, e)
            return
        }

        call.enqueue(object : okhttp3.Callback {
            override fun onFailure(call: okhttp3.Call, e: IOException) {
                fail(callback, e)
            }

            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) {
                response.use {
                    val body = response.body
                    val result = when {
                        !response.isSuccessful -> failedResponse<ByteArray>(
                            IOException("Dev server returned HTTP ${response.code}"),
                        )
                        body == null -> failedResponse<ByteArray>(
                            IOException("Dev server returned an empty HMR resource"),
                        )
                        else -> try {
                            LynxResourceResponse.onSuccess(body.bytes())
                        } catch (e: IOException) {
                            failedResponse<ByteArray>(e)
                        }
                    }
                    callback.onResponse(result)
                }
            }
        })
    }

    override fun fetchResourcePath(
        request: LynxResourceRequest,
        callback: LynxResourceCallback<String>,
    ) {
        callback.onResponse(
            failedResponse<String>(UnsupportedOperationException("HMR resource paths are unsupported")),
        )
    }

    override fun fetchStream(request: LynxResourceRequest, delegate: StreamDelegate) {
        delegate.onError("HMR resource streams are unsupported")
    }

    private fun fail(callback: LynxResourceCallback<ByteArray>, error: Throwable) {
        Log.e(TAG, "Could not fetch HMR resource", error)
        callback.onResponse(failedResponse(error))
    }

    private companion object {
        const val TAG = "SparklingHmrResourceFetcher"
    }
}

@Suppress("UNCHECKED_CAST")
private fun <T> failedResponse(error: Throwable): LynxResourceResponse<T> =
    LynxResourceResponse.onFailed(error) as LynxResourceResponse<T>