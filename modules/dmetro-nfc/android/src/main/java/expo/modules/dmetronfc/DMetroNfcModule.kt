package expo.modules.dmetronfc

import android.app.Activity
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.NfcF
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException

/**
 * Read-only FeliCa reader for Dhaka MRT Pass and Rapid Pass.
 *
 * It sends only the standard "Read Without Encryption" command (0x06) to service 0x220F,
 * which the card exposes without authentication. It never writes to the card, never
 * authenticates, and never attempts to access protected services. Raw 16-byte blocks are
 * returned to JavaScript, where src/core/felica.ts parses them (and is unit tested).
 */
class DMetroNfcModule : Module() {
  private var readerActivity: Activity? = null

  override fun definition() = ModuleDefinition {
    Name("DMetroNfc")

    Events("onCardRead", "onCardError")

    Function("getStatus") {
      val ctx = appContext.reactContext ?: return@Function "unsupported"
      val adapter = NfcAdapter.getDefaultAdapter(ctx)
      when {
        adapter == null -> "unsupported"
        !adapter.isEnabled -> "disabled"
        else -> "ready"
      }
    }

    Function("startScan") {
      val activity = appContext.currentActivity ?: return@Function false
      val adapter = NfcAdapter.getDefaultAdapter(activity) ?: return@Function false
      if (!adapter.isEnabled) return@Function false
      val flags = NfcAdapter.FLAG_READER_NFC_F or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
      val extras = Bundle().apply { putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 300) }
      activity.runOnUiThread {
        adapter.enableReaderMode(activity, { tag -> handleTag(tag) }, flags, extras)
      }
      readerActivity = activity
      true
    }

    Function("stopScan") {
      stopReader()
      true
    }

    OnActivityEntersBackground { stopReader() }

    OnDestroy { stopReader() }
  }

  private fun stopReader() {
    val activity = readerActivity ?: return
    readerActivity = null
    activity.runOnUiThread {
      try {
        NfcAdapter.getDefaultAdapter(activity)?.disableReaderMode(activity)
      } catch (_: Exception) {
        // Activity may already be finishing; nothing to clean up.
      }
    }
  }

  private fun handleTag(tag: Tag) {
    val nfcF = NfcF.get(tag)
    if (nfcF == null) {
      sendEvent("onCardError", mapOf("code" to "UNSUPPORTED_CARD", "message" to "This card is not a FeliCa transit card."))
      return
    }
    try {
      nfcF.connect()
      nfcF.timeout = 1500
      val idm = tag.id
      val blocks = ArrayList<String>()
      for (start in intArrayOf(0, 10)) {
        val response = nfcF.transceive(buildReadCommand(idm, start, BLOCKS_PER_READ))
        val parsed = parseResponse(response) ?: break
        blocks.addAll(parsed)
      }
      if (blocks.isEmpty()) {
        sendEvent("onCardError", mapOf("code" to "READ_FAILED", "message" to "The card did not return transit data. It may not be an MRT Pass or Rapid Pass."))
        return
      }
      sendEvent(
        "onCardRead",
        mapOf(
          "idm" to toHex(idm),
          "systemCode" to toHex(nfcF.systemCode),
          "blocks" to blocks,
          "readAtMillis" to System.currentTimeMillis().toDouble(),
        ),
      )
    } catch (e: TagLostException) {
      sendEvent("onCardError", mapOf("code" to "TAG_LOST", "message" to "Card moved away. Hold it still against the back of the phone."))
    } catch (e: IOException) {
      sendEvent("onCardError", mapOf("code" to "IO_ERROR", "message" to (e.message ?: "Communication with the card failed.")))
    } catch (e: SecurityException) {
      sendEvent("onCardError", mapOf("code" to "TAG_LOST", "message" to "Card moved away. Hold it still against the back of the phone."))
    } finally {
      try {
        nfcF.close()
      } catch (_: IOException) {
      }
    }
  }

  companion object {
    private const val SERVICE_CODE = 0x220F
    private const val BLOCKS_PER_READ = 10
    private const val BLOCK_SIZE = 16

    fun buildReadCommand(idm: ByteArray, startBlock: Int, count: Int): ByteArray {
      val length = 1 + 1 + 8 + 1 + 2 + 1 + 2 * count
      val cmd = ByteArray(length)
      var i = 0
      cmd[i++] = length.toByte()
      cmd[i++] = 0x06
      System.arraycopy(idm, 0, cmd, i, 8)
      i += 8
      cmd[i++] = 1
      cmd[i++] = (SERVICE_CODE and 0xFF).toByte()
      cmd[i++] = ((SERVICE_CODE shr 8) and 0xFF).toByte()
      cmd[i++] = count.toByte()
      for (b in 0 until count) {
        cmd[i++] = 0x80.toByte()
        cmd[i++] = (startBlock + b).toByte()
      }
      return cmd
    }

    /** Returns block hex strings, or null when the status flags report an error. */
    fun parseResponse(resp: ByteArray): List<String>? {
      if (resp.size < 13 || resp[1].toInt() != 0x07) return null
      if (resp[10].toInt() != 0 || resp[11].toInt() != 0) return null
      val count = resp[12].toInt() and 0xFF
      val out = ArrayList<String>(count)
      for (b in 0 until count) {
        val start = 13 + b * BLOCK_SIZE
        if (start + BLOCK_SIZE > resp.size) break
        out.add(toHex(resp.copyOfRange(start, start + BLOCK_SIZE)))
      }
      return out
    }

    fun toHex(bytes: ByteArray): String = bytes.joinToString("") { String.format("%02X", it.toInt() and 0xFF) }
  }
}
