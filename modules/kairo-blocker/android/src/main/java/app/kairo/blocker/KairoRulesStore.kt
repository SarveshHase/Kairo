package app.kairo.blocker

import android.content.Context
import org.json.JSONObject
import java.util.Calendar

data class NativeScheduleRule(
  val name: String,
  val days: Set<Int>,
  val startMinutes: Int,
  val endMinutes: Int,
  val enabled: Boolean,
  val strictMode: Boolean,
  val blockedPackages: Set<String>
) {
  fun isActiveNow(cal: Calendar = Calendar.getInstance()): Boolean {
    if (!enabled) return false
    val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    val today = cal.get(Calendar.DAY_OF_WEEK) - 1

    return if (startMinutes < endMinutes) {
      days.contains(today) && currentMinutes in startMinutes until endMinutes
    } else if (startMinutes > endMinutes) {
      if (currentMinutes >= startMinutes) {
        days.contains(today)
      } else if (currentMinutes < endMinutes) {
        val yesterday = (today + 6) % 7
        days.contains(yesterday)
      } else {
        false
      }
    } else {
      false
    }
  }
}

data class NativeSleepModeRule(
  val enabled: Boolean = false,
  val bedtimeMinutes: Int = 23 * 60,
  val wakeMinutes: Int = 7 * 60,
  val strictLock: Boolean = false,
  val blockedPackages: Set<String> = emptySet()
) {
  fun isActiveNow(cal: Calendar = Calendar.getInstance()): Boolean {
    if (!enabled || bedtimeMinutes == wakeMinutes) return false
    val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    return if (bedtimeMinutes < wakeMinutes) {
      currentMinutes in bedtimeMinutes until wakeMinutes
    } else {
      currentMinutes >= bedtimeMinutes || currentMinutes < wakeMinutes
    }
  }
}

data class KairoNativeRules(
  val blockedPackages: Set<String> = emptySet(),
  val dailyLimits: Map<String, Int> = emptyMap(),
  val mindfulPausePackages: Set<String> = emptySet(),
  val mindfulPauseEnabled: Boolean = true,
  val mindfulPauseSeconds: Int = 10,
  val mindfulPauseMessage: String = "Take a slow breath. Is opening this worth your Kairos?",
  val blockYoutubeShorts: Boolean = false,
  val blockInstagramReels: Boolean = false,
  val blockTiktok: Boolean = false,
  val blockSnapchatSpotlight: Boolean = false,
  val blockRedditFeed: Boolean = false,
  val blockXFeed: Boolean = false,
  val youtubeStudyModeEnabled: Boolean = false,
  val youtubeBlockHomeFeed: Boolean = false,
  val youtubeBlockComments: Boolean = false,
  val youtubeBlockRecommendations: Boolean = false,
  val youtubeWhitelistedChannels: Set<String> = emptySet(),
  val strictPreventUninstall: Boolean = true,
  val strictBlockSettings: Boolean = true,
  val strictLockedUntilMs: Long = 0L,
  val focusSessionUntilMs: Long = 0L,
  val focusBlockedPackages: Set<String> = emptySet(),
  val blockSoundEnabled: Boolean = true,
  val blockSoundId: String = "diwaliRoast",
  val blockSoundLoop: Boolean = true,
  val blockSoundCustomUri: String? = null,
  val themeBg: String = "#12120F",
  val themeSurface: String = "#1C1C18",
  val themeSurfaceElevated: String = "#262621",
  val themeBorder: String = "#34342D",
  val themeText: String = "#F5F3EE",
  val themeTextSecondary: String = "#AAA69C",
  val themeTextMuted: String = "#7B776E",
  val themeAccent: String = "#F05A36",
  val themeAccentText: String = "#140906",
  val themeSecondaryAccent: String = "#FF7D5C",
  val themeSuccess: String = "#34C77B",
  val themeDanger: String = "#F25C54",
  val themeIsDark: Boolean = true,
  val schedules: List<NativeScheduleRule> = emptyList(),
  val sleepMode: NativeSleepModeRule = NativeSleepModeRule()
) {
  fun isStrictLockedNow(nowMs: Long = System.currentTimeMillis()): Boolean {
    if (strictLockedUntilMs > nowMs) return true
    val cal = Calendar.getInstance()
    if (sleepMode.strictLock && sleepMode.isActiveNow(cal)) return true
    return schedules.any { it.strictMode && it.isActiveNow(cal) }
  }

  /**
   * Returns a human-readable reason if `pkg` is currently blocked by manual rules,
   * an active Focus Session (persisted across reboots!), an active Schedule, or Sleep Mode.
   */
  fun getBlockReasonNow(
    pkg: String,
    cal: Calendar = Calendar.getInstance(),
    nowMs: Long = System.currentTimeMillis()
  ): String? {
    if (blockedPackages.contains(pkg)) return "Blocked by Kairo"
    if (focusSessionUntilMs > nowMs && focusBlockedPackages.contains(pkg)) {
      return "Blocked during Focus Session"
    }
    if (sleepMode.isActiveNow(cal) && sleepMode.blockedPackages.contains(pkg)) {
      return "Blocked by Sleep Mode"
    }
    val activeSchedule = schedules.firstOrNull {
      it.isActiveNow(cal) && it.blockedPackages.contains(pkg)
    }
    if (activeSchedule != null) {
      return "Blocked by ${activeSchedule.name}"
    }
    return null
  }
}

object KairoRulesStore {
  private const val PREFS = "kairo_blocker_prefs"
  private const val KEY_RULES_JSON = "rules_json"
  private const val KEY_STRICT_UNTIL = "strict_until_ms"
  private const val KEY_SHORTS_BLOCKED_TODAY = "shorts_blocked_today"
  private const val KEY_SHORTS_BLOCKED_DATE = "shorts_blocked_date"
  private const val KEY_PASS_PREFIX = "temp_pass_"

  private fun todayKey(): String {
    val cal = Calendar.getInstance()
    val y = cal.get(Calendar.YEAR)
    val m = (cal.get(Calendar.MONTH) + 1).toString().padStart(2, '0')
    val d = cal.get(Calendar.DAY_OF_MONTH).toString().padStart(2, '0')
    return "$y-$m-$d"
  }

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
    val today = todayKey()
    val storedDate = prefs.getString(KEY_SHORTS_BLOCKED_DATE, null)
    val current = if (storedDate == today) prefs.getInt(KEY_SHORTS_BLOCKED_TODAY, 0) else 0
    prefs.edit()
      .putString(KEY_SHORTS_BLOCKED_DATE, today)
      .putInt(KEY_SHORTS_BLOCKED_TODAY, current + 1)
      .apply()
  }

  fun getShortsBlockedCount(context: Context): Int {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val today = todayKey()
    return if (prefs.getString(KEY_SHORTS_BLOCKED_DATE, null) == today) {
      prefs.getInt(KEY_SHORTS_BLOCKED_TODAY, 0)
    } else {
      0
    }
  }

  fun grantTemporaryPass(context: Context, pkg: String, durationMs: Long) {
    val until = System.currentTimeMillis() + durationMs
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putLong(KEY_PASS_PREFIX + pkg, until)
      .apply()
  }

  fun hasTemporaryPass(context: Context, pkg: String, nowMs: Long = System.currentTimeMillis()): Boolean {
    val until = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getLong(KEY_PASS_PREFIX + pkg, 0L)
    return until > nowMs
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

      val dailyLimits = mutableMapOf<String, Int>()
      val limitsObj = root.optJSONObject("dailyLimits")
      if (limitsObj != null) {
        val keys = limitsObj.keys()
        while (keys.hasNext()) {
          val k = keys.next()
          val limit = limitsObj.optInt(k, 0)
          if (limit > 0) dailyLimits[k] = limit
        }
      }

      val pausePkgs = mutableSetOf<String>()
      val pauseArr = root.optJSONArray("mindfulPausePackages")
      if (pauseArr != null) {
        for (i in 0 until pauseArr.length()) pausePkgs.add(pauseArr.getString(i))
      }

      val focusBlocked = mutableSetOf<String>()
      val focusArr = root.optJSONArray("focusBlockedPackages")
      if (focusArr != null) {
        for (i in 0 until focusArr.length()) focusBlocked.add(focusArr.getString(i))
      }
      val focusSessionUntilMs = root.optLong("focusSessionUntilMs", 0L)

      val shortForm = root.optJSONObject("shortForm")
      val pause = root.optJSONObject("mindfulPause")
      val study = root.optJSONObject("youtubeStudyMode")
      val strict = root.optJSONObject("strictMode")
      val blockSound = root.optJSONObject("blockSound")
      val themeObj = root.optJSONObject("themeColors")

      val whitelist = mutableSetOf<String>()
      val wlArr = study?.optJSONArray("whitelistedChannels")
      if (wlArr != null) {
        for (i in 0 until wlArr.length()) {
          whitelist.add(wlArr.getString(i).trim().lowercase())
        }
      }

      val scheduleList = mutableListOf<NativeScheduleRule>()
      val schedArr = root.optJSONArray("schedules")
      if (schedArr != null) {
        for (i in 0 until schedArr.length()) {
          val obj = schedArr.optJSONObject(i) ?: continue
          val daysSet = mutableSetOf<Int>()
          val dArr = obj.optJSONArray("days")
          if (dArr != null) {
            for (j in 0 until dArr.length()) daysSet.add(dArr.getInt(j))
          }
          val pkgSet = mutableSetOf<String>()
          val pArr = obj.optJSONArray("blockedPackages")
          if (pArr != null) {
            for (j in 0 until pArr.length()) pkgSet.add(pArr.getString(j))
          }
          scheduleList.add(
            NativeScheduleRule(
              name = obj.optString("name", "Focus Schedule"),
              days = daysSet,
              startMinutes = obj.optInt("startMinutes", 0),
              endMinutes = obj.optInt("endMinutes", 0),
              enabled = obj.optBoolean("enabled", false),
              strictMode = obj.optBoolean("strictMode", false),
              blockedPackages = pkgSet
            )
          )
        }
      }

      val sleepObj = root.optJSONObject("sleepMode")
      val sleepPkgs = mutableSetOf<String>()
      val sleepPkgArr = sleepObj?.optJSONArray("blockedPackages")
      if (sleepPkgArr != null) {
        for (i in 0 until sleepPkgArr.length()) sleepPkgs.add(sleepPkgArr.getString(i))
      }
      val sleepRule = NativeSleepModeRule(
        enabled = sleepObj?.optBoolean("enabled", false) ?: false,
        bedtimeMinutes = sleepObj?.optInt("bedtimeMinutes", 23 * 60) ?: (23 * 60),
        wakeMinutes = sleepObj?.optInt("wakeMinutes", 7 * 60) ?: (7 * 60),
        strictLock = sleepObj?.optBoolean("strictLock", false) ?: false,
        blockedPackages = sleepPkgs
      )

      val jsonStrictUntil = strict?.optLong("activeUntilTimestamp", 0L) ?: 0L
      val effectiveStrictUntil = maxOf(strictUntil, jsonStrictUntil)

      KairoNativeRules(
        blockedPackages = blocked,
        dailyLimits = dailyLimits,
        mindfulPausePackages = pausePkgs,
        mindfulPauseEnabled = pause?.optBoolean("enabled", true) ?: true,
        mindfulPauseSeconds = pause?.optInt("durationSeconds", 10) ?: 10,
        mindfulPauseMessage = pause?.optString("customMessage")
          ?: "Take a slow breath. Is opening this worth your Kairos?",
        blockYoutubeShorts = shortForm?.optBoolean("youtubeShorts", false) ?: false,
        blockInstagramReels = shortForm?.optBoolean("instagramReels", false) ?: false,
        blockTiktok = shortForm?.optBoolean("tiktok", false) ?: false,
        blockSnapchatSpotlight = shortForm?.optBoolean("snapchatSpotlight", false) ?: false,
        blockRedditFeed = shortForm?.optBoolean("redditFeed", false) ?: false,
        blockXFeed = shortForm?.optBoolean("xFeed", false) ?: false,
        youtubeStudyModeEnabled = study?.optBoolean("enabled", false) ?: false,
        youtubeBlockHomeFeed = study?.optBoolean("blockHomeFeed", false) ?: false,
        youtubeBlockComments = study?.optBoolean("blockComments", false) ?: false,
        youtubeBlockRecommendations = study?.optBoolean("blockRecommendations", false) ?: false,
        youtubeWhitelistedChannels = whitelist,
        strictPreventUninstall = strict?.optBoolean("preventUninstall", true) ?: true,
        strictBlockSettings = strict?.optBoolean("blockDeviceSettings", true) ?: true,
        strictLockedUntilMs = effectiveStrictUntil,
        focusSessionUntilMs = focusSessionUntilMs,
        focusBlockedPackages = focusBlocked,
        blockSoundEnabled = blockSound?.optBoolean("enabled", true) ?: true,
        blockSoundId = blockSound?.optString("soundId", "diwaliRoast") ?: "diwaliRoast",
        blockSoundLoop = blockSound?.optBoolean("loop", true) ?: true,
        blockSoundCustomUri = blockSound?.optString("customUri")?.takeIf { it.isNotBlank() && it != "null" },
        themeBg = themeObj?.optString("bg")?.takeIf { it.startsWith("#") } ?: "#12120F",
        themeSurface = themeObj?.optString("surface")?.takeIf { it.startsWith("#") } ?: "#1C1C18",
        themeSurfaceElevated = themeObj?.optString("surfaceElevated")?.takeIf { it.startsWith("#") } ?: "#262621",
        themeBorder = themeObj?.optString("border")?.takeIf { it.startsWith("#") } ?: "#34342D",
        themeText = themeObj?.optString("text")?.takeIf { it.startsWith("#") } ?: "#F5F3EE",
        themeTextSecondary = themeObj?.optString("textSecondary")?.takeIf { it.startsWith("#") } ?: "#AAA69C",
        themeTextMuted = themeObj?.optString("textMuted")?.takeIf { it.startsWith("#") } ?: "#7B776E",
        themeAccent = themeObj?.optString("accent")?.takeIf { it.startsWith("#") } ?: "#F05A36",
        themeAccentText = themeObj?.optString("accentText")?.takeIf { it.startsWith("#") } ?: "#140906",
        themeSecondaryAccent = themeObj?.optString("secondaryAccent")?.takeIf { it.startsWith("#") } ?: "#FF7D5C",
        themeSuccess = themeObj?.optString("success")?.takeIf { it.startsWith("#") } ?: "#34C77B",
        themeDanger = themeObj?.optString("danger")?.takeIf { it.startsWith("#") } ?: "#F25C54",
        themeIsDark = themeObj?.optBoolean("isDark", true) ?: true,
        schedules = scheduleList,
        sleepMode = sleepRule
      )
    } catch (_: Exception) {
      KairoNativeRules(strictLockedUntilMs = strictUntil)
    }
  }
}
