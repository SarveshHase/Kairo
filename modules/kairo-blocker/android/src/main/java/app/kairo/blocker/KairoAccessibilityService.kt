package app.kairo.blocker

import android.accessibilityservice.AccessibilityService
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar

/**
 * KairoAccessibilityService enforces:
 * 1. Full app blocks, live Schedules, and live Sleep Mode (evaluated against device clock even when Kairo is closed)
 * 2. Live daily app time limits via cached UsageStatsManager queries
 * 3. Granular short-form blocking (YouTube Shorts, Instagram Reels via Home-tab switch, TikTok, Snapchat Spotlight, Reddit Popular, X For You)
 * 4. YouTube Study Mode (Shorts, Comments, Home Feed redirect to Search)
 * 5. Strict Mode anti-tamper protection (blocks Settings / Uninstall screens targeting Kairo during active lock)
 * 6. Mindful Pause overlay with proper 5-minute temporary pass handshake
 *
 * All view-node inspection stays 100% on-device and ephemeral — zero content is stored or transmitted.
 */
class KairoAccessibilityService : AccessibilityService() {

  private var lastRedirectMs = 0L
  private var lastBlockOverlayMs = 0L
  private var lastStudyRedirectMs = 0L
  private var lastUsageCheckMs = 0L
  private var cachedUsageMinutes: Map<String, Int> = emptyMap()

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return
    val pkg = event.packageName?.toString() ?: return
    if (pkg == packageName || pkg.contains("systemui")) return

    val rules = KairoRulesStore.loadRules(this)
    val now = System.currentTimeMillis()
    val cal = Calendar.getInstance()

    // 1. Strict Mode anti-tamper: block Settings & Package Installer targeting Kairo while locked
    if (rules.isStrictLockedNow(now) && rules.strictBlockSettings) {
      if (pkg == "com.android.settings" || pkg.contains("packageinstaller")) {
        val root = rootInActiveWindow
        if (root != null && containsSensitiveKairoSettings(root)) {
          redirectHomeDebounced(now)
          return
        }
      }
    }

    // 2. Full App Block (Manual, Active Focus Session, Live Schedules, Live Sleep Mode)
    var blockReason = rules.getBlockReasonNow(pkg, cal)

    // 2b. Live Daily App Limit check via cached UsageStatsManager
    if (blockReason == null) {
      val dailyLimit = rules.dailyLimits[pkg]
      if (dailyLimit != null && dailyLimit > 0) {
        val usedToday = getTodayUsageMinutesForPackage(pkg, now)
        if (usedToday >= dailyLimit) {
          blockReason = "Daily limit reached (${usedToday}m / ${dailyLimit}m)"
        }
      }
    }

    if (blockReason != null) {
      if (now - lastBlockOverlayMs >= 1000L) {
        lastBlockOverlayMs = now
        showOverlay(pkg, isHardBlock = true, reason = blockReason, rules = rules)
      }
      redirectHomeDebounced(now)
      return
    }

    // 3. Short-form Video Feed Blocking & YouTube Study Mode
    val root = rootInActiveWindow ?: return

    if (pkg == "com.google.android.youtube" && (rules.blockYoutubeShorts || rules.youtubeStudyModeEnabled)) {
      if (isYoutubeShortsActive(root)) {
        if (performBackDebounced(now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
      if (rules.youtubeStudyModeEnabled && rules.youtubeBlockComments && isYoutubeCommentsOpen(root)) {
        performBackDebounced(now)
        return
      }
      if (rules.youtubeStudyModeEnabled && rules.youtubeBlockHomeFeed && isYoutubeHomeTabActive(root)) {
        if (now - lastStudyRedirectMs >= 2500L) {
          val searchBtn = findYoutubeSearchButton(root)
          if (searchBtn != null && clickNodeOrClickableParent(searchBtn)) {
            lastStudyRedirectMs = now
          }
        }
        return
      }
    }

    if (pkg == "com.instagram.android" && rules.blockInstagramReels) {
      if (isInstagramReelsActive(root)) {
        if (exitInstagramReelsDebounced(root, now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    if (pkg == "com.snapchat.android" && rules.blockSnapchatSpotlight) {
      if (hasViewIdContaining(root, "spotlight")) {
        if (performBackDebounced(now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    if ((pkg == "com.zhiliaoapp.musically" || pkg == "com.ss.android.ugc.trill") && rules.blockTiktok) {
      if (redirectHomeDebounced(now)) {
        KairoRulesStore.incrementShortsBlocked(this)
      }
      return
    }

    if (pkg == "com.reddit.frontpage" && rules.blockRedditFeed) {
      if (isRedditPopularOrWatchActive(root)) {
        if (performBackDebounced(now, 1200L)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    if ((pkg == "com.twitter.android" || pkg == "com.x.android") && rules.blockXFeed) {
      if (isXForYouTabSelected(root)) {
        val followingTab = findNodeByTextOrDesc(root, setOf("following"))
        if (followingTab != null && now - lastRedirectMs >= 1500L) {
          if (clickNodeOrClickableParent(followingTab)) {
            lastRedirectMs = now
            KairoRulesStore.incrementShortsBlocked(this)
          }
        }
        return
      }
    }

    // 4. Mindful Pause gate when entering a guarded app without an active 5-minute pass
    if (
      event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
      rules.mindfulPauseEnabled &&
      rules.mindfulPausePackages.contains(pkg)
    ) {
      if (
        !KairoRulesStore.hasTemporaryPass(this, pkg, now) &&
        (now - lastBlockOverlayMs) >= 1500L &&
        Settings.canDrawOverlays(this)
      ) {
        lastBlockOverlayMs = now
        showOverlay(pkg, isHardBlock = false, reason = rules.mindfulPauseMessage, rules = rules)
      }
    }
  }

  override fun onInterrupt() {
    // No persistent state to tear down
  }

  private fun getTodayUsageMinutesForPackage(pkg: String, nowMs: Long): Int {
    if (nowMs - lastUsageCheckMs >= 30_000L) {
      lastUsageCheckMs = nowMs
      cachedUsageMinutes = fetchTodayUsageMap()
    }
    return cachedUsageMinutes[pkg] ?: 0
  }

  private fun fetchTodayUsageMap(): Map<String, Int> {
    return try {
      val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
        ?: return emptyMap()
      val cal = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      val stats = usm.queryUsageStats(
        UsageStatsManager.INTERVAL_DAILY,
        cal.timeInMillis,
        System.currentTimeMillis()
      ) ?: return emptyMap()

      val result = mutableMapOf<String, Int>()
      for (stat in stats) {
        if (stat.totalTimeInForeground > 0) {
          val mins = (stat.totalTimeInForeground / 60_000L).toInt()
          result[stat.packageName] = maxOf(result[stat.packageName] ?: 0, mins)
        }
      }
      result
    } catch (_: Exception) {
      emptyMap()
    }
  }

  private fun isYoutubeShortsActive(root: AccessibilityNodeInfo): Boolean {
    val shortIds = listOf(
      "com.google.android.youtube:id/reel_recycler",
      "com.google.android.youtube:id/reel_watch_fragment_root",
      "com.google.android.youtube:id/shorts_player_view",
      "com.google.android.youtube:id/reel_player_page_container"
    )
    return shortIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.isNotEmpty() == true
    }
  }

  private fun isYoutubeCommentsOpen(root: AccessibilityNodeInfo): Boolean {
    return root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/engagement_panel_wrapper")
      ?.isNotEmpty() == true
  }

  private fun isYoutubeHomeTabActive(root: AccessibilityNodeInfo): Boolean {
    // Do not interrupt if user is actively watching a video or typing in search
    val playerActive = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/player_view")
      ?.any { it.isVisibleToUser } == true
    if (playerActive) return false

    val searchInputOpen = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/search_edit_text")
      ?.any { it.isVisibleToUser } == true
    if (searchInputOpen) return false

    val homeNode = findNodeByTextOrDesc(root, setOf("home"))
    return homeNode != null && homeNode.isSelected
  }

  private fun findYoutubeSearchButton(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    val byId = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/menu_search")
    if (!byId.isNullOrEmpty()) return byId.first()
    return findNodeByContentDescription(root, setOf("search"))
  }

  private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
    // Only target Instagram Clips/Reels player views (excludes legacy Stories `reel_viewer_root`).
    val reelIds = listOf(
      "com.instagram.android:id/clips_viewer_view_pager",
      "com.instagram.android:id/clips_video_container",
      "com.instagram.android:id/clips_swipe_refresh_container"
    )
    return reelIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.isNotEmpty() == true
    }
  }

  private fun isRedditPopularOrWatchActive(root: AccessibilityNodeInfo): Boolean {
    val watchIds = listOf(
      "com.reddit.frontpage:id/watch_feed_recycler",
      "com.reddit.frontpage:id/popular_feed_recycler"
    )
    if (watchIds.any { root.findAccessibilityNodeInfosByViewId(it)?.isNotEmpty() == true }) {
      return true
    }
    val popularTab = findNodeByTextOrDesc(root, setOf("popular"))
    return popularTab != null && popularTab.isSelected
  }

  private fun isXForYouTabSelected(root: AccessibilityNodeInfo): Boolean {
    val forYou = findNodeByTextOrDesc(root, setOf("for you"))
    return forYou != null && forYou.isSelected
  }

  /**
   * Switches Instagram cleanly to the Home tab instead of blindly pressing Back
   * (pressing Back on the Reels bottom tab exits Instagram to the launcher).
   * Falls back to a single debounced Back only when the bottom tab bar is absent
   * (e.g. a full-screen Reel opened from DMs or Explore).
   */
  private fun exitInstagramReelsDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1200L) return false

    val homeTab = findInstagramHomeTab(root)
    if (homeTab != null && clickNodeOrClickableParent(homeTab)) {
      lastRedirectMs = now
      return true
    }

    lastRedirectMs = now
    performGlobalAction(GLOBAL_ACTION_BACK)
    return true
  }

  private fun findInstagramHomeTab(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    val byId = root.findAccessibilityNodeInfosByViewId("com.instagram.android:id/feed_tab")
    if (!byId.isNullOrEmpty()) {
      return byId.firstOrNull { it.isVisibleToUser } ?: byId.first()
    }
    return findNodeByContentDescription(root, setOf("home", "home tab"))
  }

  private fun findNodeByContentDescription(
    node: AccessibilityNodeInfo,
    targets: Set<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 10) return null
    val desc = node.contentDescription?.toString()?.trim()?.lowercase()
    if (desc != null && desc in targets && node.isVisibleToUser) {
      return node
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val match = findNodeByContentDescription(child, targets, depth + 1)
      if (match != null) return match
    }
    return null
  }

  private fun findNodeByTextOrDesc(
    node: AccessibilityNodeInfo,
    targets: Set<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 10) return null
    val text = node.text?.toString()?.trim()?.lowercase()
    val desc = node.contentDescription?.toString()?.trim()?.lowercase()
    if (node.isVisibleToUser && ((text != null && text in targets) || (desc != null && desc in targets))) {
      return node
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val match = findNodeByTextOrDesc(child, targets, depth + 1)
      if (match != null) return match
    }
    return null
  }

  private fun clickNodeOrClickableParent(node: AccessibilityNodeInfo): Boolean {
    var current: AccessibilityNodeInfo? = node
    for (i in 0..3) {
      if (current == null) return false
      if (current.isClickable) {
        return current.performAction(AccessibilityNodeInfo.ACTION_CLICK)
      }
      current = current.parent
    }
    return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
  }

  private fun containsSensitiveKairoSettings(root: AccessibilityNodeInfo): Boolean {
    val matches = root.findAccessibilityNodeInfosByText("Kairo")
    return matches != null && matches.isNotEmpty()
  }

  private fun hasViewIdContaining(node: AccessibilityNodeInfo, needle: String, depth: Int = 0): Boolean {
    if (depth > 8) return false
    val id = node.viewIdResourceName
    if (id != null && id.contains(needle, ignoreCase = true)) return true
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      if (hasViewIdContaining(child, needle, depth + 1)) return true
    }
    return false
  }

  private fun performBackDebounced(now: Long, cooldownMs: Long = 800L): Boolean {
    if (now - lastRedirectMs < cooldownMs) return false
    lastRedirectMs = now
    performGlobalAction(GLOBAL_ACTION_BACK)
    return true
  }

  private fun redirectHomeDebounced(now: Long, cooldownMs: Long = 800L): Boolean {
    if (now - lastRedirectMs < cooldownMs) return false
    lastRedirectMs = now
    performGlobalAction(GLOBAL_ACTION_HOME)
    return true
  }

  private fun showOverlay(
    targetPackage: String,
    isHardBlock: Boolean,
    reason: String,
    rules: KairoNativeRules
  ) {
    if (!Settings.canDrawOverlays(this)) return
    val intent = Intent(this, KairoOverlayService::class.java).apply {
      putExtra("targetPackage", targetPackage)
      putExtra("isHardBlock", isHardBlock)
      putExtra("pauseSeconds", rules.mindfulPauseSeconds)
      putExtra("message", reason)
    }
    startService(intent)
  }
}
