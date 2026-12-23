// Hands one or several pictures to Android's share sheet at once: expo-sharing sends a single file,
// and an ayah's picture may take more than one card (docs/decisions.md#mushaf, 28 Nov 2026).

package com.mohadishibli.fouadi.shareimages

import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class ShareImagesFileProvider : FileProvider()

class ShareImagesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShareImages")

    /** `uris`: file:// URIs of PNGs in the cache's share/ folder, in order. */
    Function("share") { uris: List<String> ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val authority = "${activity.packageName}.shareimages"
      val shared = ArrayList(uris.map { uri ->
        FileProvider.getUriForFile(activity, authority, File(requireNotNull(Uri.parse(uri).path)))
      })
      require(shared.isNotEmpty()) { "Nothing to share" }
      val send = Intent(if (shared.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
        type = "image/png"
        if (shared.size == 1) putExtra(Intent.EXTRA_STREAM, shared[0])
        else putParcelableArrayListExtra(Intent.EXTRA_STREAM, shared)
        // Every picture is lent to the app chosen, the second card as much as the first.
        clipData = ClipData.newRawUri(null, shared[0]).apply {
          shared.drop(1).forEach { addItem(ClipData.Item(it)) }
        }
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      activity.startActivity(Intent.createChooser(send, null))
    }
  }
}
