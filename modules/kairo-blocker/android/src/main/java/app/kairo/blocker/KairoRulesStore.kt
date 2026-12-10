package app.kairo.blocker

import android.content.Context
import org.json.JSONObject

data class KairoNativeRules(
  val blockedPackages: Set<String> = emptySet(),
  val mindfulPausePackages: Set<String> = emptySet(),
  val mindfulPauseEnabled: Boolean = true,
  val mindfulPauseSeconds: Int = 10,
  val mindfulPauseMessage: String = "Take a slow breath. Is opening this worth your Kairos?",
  val blockYoutubeShorts: Boolean = false,
  val blockInstagramReels: Boolean = false,
  val blockTiktok: Boolean = false,
  val blockSnapchatSpotlight: Boolean = false,
  val youtubeStudyModeEnabled: Boolean = false,
  val youtubeBlockComments: Boolean = false,
  val youtubeWhitelistedChannels: Set<String> = emptySet(),
  val strictPreventUninstall: Boolean = true,
  val strictBlockSettings: Boolean = true,
  val strictLockedUntilMs: Long = 0L
) {
  fun isStrictLockedNow(nowMs: Long = System.currentTimeMillis()): Boolean {
    return strictLockedUntilMs > nowMs
  }
}

object KairoRulesStore {
  private const val PREFS = "kairo_blocker_prefs"
  private const val KEY_RULES_JSON = "rules_json"
  private const val KEY_STRICT_UNTIL = "strict_until_ms"
  private const val KEY_SHORTS_BLOCKED_TODAY = "shorts_blocked_today"

  fun saveRulesJson(context: Context, json: String) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_RULES_JSON, json)
      .apply()
  }

  fun setStrictUntil(context: Context, timestampMs: Long) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putLong(KEY_STRICT_UNTIL, timestampMs)
      .apply()
  }

  fun getStrictUntil(context: Context): Long {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getLong(KEY_STRICT_UNTIL, 0L)
  }

  fun incrementShortsBlocked(context: Context) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val current = prefs.getInt(KEY_SHORTS_BLOCKED_TODAY, 0)
    prefs.edit().putInt(KEY_SHORTS_BLOCKED_TODAY, current + 1).apply()
  }

  fun getShortsBlockedCount(context: Context): Int {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getInt(KEY_SHORTS_BLOCKED_TODAY, 0)
  }

  fun loadRules(context: Context): KairoNativeRules {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY_RULES_JSON, null)
    val strictUntil = prefs.getLong(KEY_STRICT_UNTIL, 0L)
    if (raw.isNullOrBlank()) {
      return KairoNativeRules(strictLockedUntilMs = strictUntil)
    }

    return try {
      val root = JSONObject(raw)
      val blocked = mutableSetOf<String>()
      val blockedArr = root.optJSONArray("blockedPackages")
      if (blockedArr != null) {
        for (i in 0 until blockedArr.length()) blocked.add(blockedArr.getString(i))
      }

      val pausePkgs = mutableSetOf<String>()
      val pauseArr = root.optJSONArray("mindfulPausePackages")
      if (pauseArr != null) {
        for (i in 0 until pauseArr.length()) pausePkgs.add(pauseArr.getString(i))
      }

      val shortForm = root.optJSONObject("shortForm")
      val pause = root.optJSONObject("mindfulPause")
      val study = root.optJSONObject("youtubeStudyMode")
      val strict = root.optJSONObject("strictMode")

      val whitelist = mutableSetOf<String>()
      val wlArr = study?.optJSONArray("whitelistedChannels")
      if (wlArr != null) {
        for (i in 0 until wlArr.length()) {
          whitelist.add(wlArr.getString(i).trim().lowercase())
        }
      }

      val jsonStrictUntil = strict?.optLong("activeUntilTimestamp", 0L) ?: 0L
      val effectiveStrictUntil = maxOf(strictUntil, jsonStrictUntil)

      KairoNativeRules(
        blockedPackages = blocked,
        mindfulPausePackages = pausePkgs,
        mindfulPauseEnabled = pause?.optBoolean("enabled", true) ?: true,
        mindfulPauseSeconds = pause?.optInt("durationSeconds", 10) ?: 10,
        mindfulPauseMessage = pause?.optString("customMessage")
          ?: "Take a slow breath. Is opening this worth your Kairos?",
        blockYoutubeShorts = shortForm?.optBoolean("youtubeShorts", false) ?: false,
        blockInstagramReels = shortForm?.optBoolean("instagramReels", false) ?: false,
        blockTiktok = shortForm?.optBoolean("tiktok", false) ?: false,
        blockSnapchatSpotlight = shortForm?.optBoolean("snapchatSpotlight", false) ?: false,
        youtubeStudyModeEnabled = study?.optBoolean("enabled", false) ?: false,
        youtubeBlockComments = study?.optBoolean("blockComments", false) ?: false,
        youtubeWhitelistedChannels = whitelist,
        strictPreventUninstall = strict?.optBoolean("preventUninstall", true) ?: true,
        strictBlockSettings = strict?.optBoolean("blockDeviceSettings", true) ?: true,
        strictLockedUntilMs = effectiveStrictUntil
      )
    } catch (_: Exception) {
      KairoNativeRules(strictLockedUntilMs = strictUntil)
    }
  }
}
