// Copyright (c) 2025 TikTok Pte. Ltd.
// Licensed under the Apache License Version 2.0 that can be found in the
// LICENSE file in the root directory of this source tree.
package com.example.sparkling.go

import java.io.IOException
import org.junit.Test

import org.junit.Assert.*

/**
 * Example local unit test, which will execute on the development machine (host).
 *
 * See [testing documentation](http://d.android.com/tools/testing).
 */
class SparklingGoUnitTest {
    @Test
    fun addition_isCorrect() {
        assertEquals(4, 2 + 2)
    }

    @Test
    fun devTemplateUrlUsesConfiguredHostAndBundlePath() {
        assertEquals(
            "http://10.0.2.2:3000/main.lynx.bundle",
            buildDevTemplateUrl("http://10.0.2.2:3000/", "main.lynx.bundle"),
        )
    }

    @Test
    fun devTemplateUrlIsUnavailableWhenServerIsNotConfigured() {
        assertNull(buildDevTemplateUrl("", "main.lynx.bundle"))
    }

    @Test
    fun devTemplateUrlLoadsBundleFromServer() {
        val bundle = byteArrayOf(1, 2, 3)
        var requestedUrl: String? = null

        assertArrayEquals(
            bundle,
            loadTemplateBytes(
                "main.lynx.bundle",
                "http://10.0.2.2:3000",
                true,
                { url ->
                    requestedUrl = url
                    bundle
                },
                { throw AssertionError("Debug bundle should not be loaded from assets") },
            ),
        )
        assertEquals("http://10.0.2.2:3000/main.lynx.bundle", requestedUrl)
    }

    @Test
    fun devServerFailureIsNotMaskedByBundledAsset() {
        var assetLoaded = false

        assertThrows(IOException::class.java) {
            loadTemplateBytes(
                "main.lynx.bundle",
                "http://10.0.2.2:3000",
                true,
                { null },
                {
                    assetLoaded = true
                    byteArrayOf(4, 5, 6)
                },
            )
        }
        assertFalse(assetLoaded)
    }

    @Test
    fun emptyDevServerBundleIsRejected() {
        assertThrows(IOException::class.java) {
            loadTemplateBytes(
                "main.lynx.bundle",
                "http://10.0.2.2:3000",
                true,
                { ByteArray(0) },
                { throw AssertionError("Empty debug bundle should not fall back to assets") },
            )
        }
    }

    @Test
    fun unsuccessfulDevServerResponseIsRejected() {
        assertThrows(IOException::class.java) {
            requireSuccessfulDevTemplate(503, byteArrayOf(1, 2, 3))
        }
    }

    @Test
    fun releaseBundleLoadsFromAssetsWithoutRequestingDevServer() {
        val bundledAsset = byteArrayOf(7, 8, 9)

        assertArrayEquals(
            bundledAsset,
            loadTemplateBytes(
                "main.lynx.bundle",
                "http://10.0.2.2:3000",
                false,
                { throw AssertionError("Release bundle should not request the dev server") },
                { bundledAsset },
            ),
        )
    }

    @Test
    fun hmrResourceUrlUsesConfiguredDevServerOrigin() {
        assertEquals(
            "http://10.0.2.2:3000/main.abc.hot-update.json",
            resolveDevResourceUrl(
                "http://10.0.2.2:3000",
                "main.abc.hot-update.json",
            ),
        )
    }

    @Test
    fun hmrResourceUrlRejectsOtherOrigins() {
        assertNull(
            resolveDevResourceUrl(
                "http://10.0.2.2:3000",
                "http://192.168.1.20:3000/main.abc.hot-update.json",
            ),
        )
    }
}
