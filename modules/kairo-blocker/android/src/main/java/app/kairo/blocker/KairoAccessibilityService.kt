package app.kairo.blocker

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * KairoAccessibilityService enforces:
 * 1. Full app blocks & exceeded daily app limits
 * 2. Granular short-form blocking (YouTube Shorts, Instagram Reels, TikTok, Snapchat Spotlight)
 * 3. YouTube Study Mode (blocks Shorts & Comments; permits search and whitelisted channels)
 * 4. Strict Mode anti-tamper protection (blocks Settings / Uninstall screens during active lock)
 * 5. Mindful Pause overlay triggers for guarded apps
 *
 * All view-node inspection stays 100% on-device and ephemeral — zero content is stored or transmitted.
 */
class KairoAccessibilityService : AccessibilityService() {

  private var lastRedirectMs = 0L
  private var lastPausedPkg: String? = null
  private var lastPauseShownMs = 0L

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return
    val pkg = event.packageName?.toString() ?: return
    if (pkg == packageName || pkg.contains("systemui")) return

    val rules = KairoRulesStore.loadRules(this)
    val now = System.currentTimeMillis()

    // 1. Strict Mode anti-tamper: block Settings & Package Installer while locked
    if (rules.isStrictLockedNow(now) && rules.strictBlockSettings) {
      if (pkg == "com.android.settings" || pkg.contains("packageinstaller")) {
        val root = rootInActiveWindow
        if (root != null && containsSensitiveKairoSettings(root)) {
          redirectHomeDebounced(now)
          return
        }
      }
    }

    // 2. Full App Block (including daily limits, active schedules, sleep mode, focus session)
    if (rules.blockedPackages.contains(pkg)) {
      showOverlay(pkg, isHardBlock = true, rules = rules)
      redirectHomeDebounced(now)
      return
    }

    // 3. Short-form Video Feed Blocking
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

    if (pkg == "com.zhiliaoapp.musically" && rules.blockTiktok) {
      if (redirectHomeDebounced(now)) {
        KairoRulesStore.incrementShortsBlocked(this)
      }
      return
    }

    // 4. Mindful Pause gate when first entering a guarded app
    if (
      event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
      rules.mindfulPauseEnabled &&
      rules.mindfulPausePackages.contains(pkg)
    ) {
      val cooldownExpired = pkg != lastPausedPkg || (now - lastPauseShownMs) > 5 * 60 * 1000L
      if (cooldownExpired && Settings.canDrawOverlays(this)) {
        lastPausedPkg = pkg
        lastPauseShownMs = now
        showOverlay(pkg, isHardBlock = false, rules = rules)
      }
    }
  }

  override fun onInterrupt() {
    // No persistent state to tear down
  }

  private fun isYoutubeShortsActive(root: AccessibilityNodeInfo): Boolean {
    val shortIds = listOf(
      "com.google.android.youtube:id/reel_recycler",
      "com.google.android.youtube:id/reel_watch_fragment_root",
      "com.google.android.youtube:id/shorts_player_view"
    )
    return shortIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.isNotEmpty() == true
    }
  }

  private fun isYoutubeCommentsOpen(root: AccessibilityNodeInfo): Boolean {
    return root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/engagement_panel_wrapper")
      ?.isNotEmpty() == true
  }

  private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
    // Only target Instagram Clips/Reels player views (do NOT include legacy Stories `reel_viewer_root`).
    val reelIds = listOf(
      "com.instagram.android:id/clips_viewer_view_pager",
      "com.instagram.android:id/clips_video_container",
      "com.instagram.android:id/clips_swipe_refresh_container"
    )
    return reelIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.isNotEmpty() == true
    }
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

    // No bottom tab bar on screen (e.g. opened from DM/Explore): single Back returns to previous screen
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

  private fun showOverlay(targetPackage: String, isHardBlock: Boolean, rules: KairoNativeRules) {
    if (!Settings.canDrawOverlays(this)) return
    val intent = Intent(this, KairoOverlayService::class.java).apply {
      putExtra("targetPackage", targetPackage)
      putExtra("isHardBlock", isHardBlock)
      putExtra("pauseSeconds", rules.mindfulPauseSeconds)
      putExtra("message", rules.mindfulPauseMessage)
    }
    startService(intent)
  }
}
