package app.kairo.blocker

import android.accessibilityservice.AccessibilityService
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar

/**
 * KairoAccessibilityService enforces:
 * 1. Full app blocks (user apps + blockable system apps like Play Store, Contacts, Phone/Dialer, Chrome),
 *    live Schedules, live Sleep Mode, and reboot-persisted Focus Sessions — while ALWAYS keeping emergency calls safe.
 * 2. Live daily app time limits via cached UsageStatsManager queries.
 * 3. Granular short-form blocking:
 *    - YouTube Shorts (Back)
 *    - Instagram Reels (visible bounds + selected-tab check; switches to Home tab ONLY when Home isn't already selected so it NEVER loops/reloads!)
 *    - TikTok (global + Asia + Lite package IDs)
 *    - Snapchat Spotlight (switches cleanly to Chat tab)
 *    - Reddit Home/Popular/Watch feeds (Compose-compatible detection; redirects to Search or Back)
 *    - X (Twitter) "For you" feed (checks parent TabView selection; switches to "Following")
 * 4. YouTube Study Mode:
 *    - Blocks Shorts, Comments, Home Feed (redirects to Search)
 *    - Enforces Channel Whitelist on active watch pages AND automatically closes non-whitelisted miniplayers!
 * 5. Strict Mode anti-tamper protection & Mindful Pause overlay with 5-minute pass handshake.
 */
class KairoAccessibilityService : AccessibilityService() {

  private var lastRedirectMs = 0L
  private var lastBlockOverlayMs = 0L
  private var lastStudyRedirectMs = 0L
  private var lastUsageCheckMs = 0L
  private var cachedUsageMinutes: Map<String, Int> = emptyMap()
  private var lastYoutubeAllowed = false

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return
    val root = rootInActiveWindow
    val pkg = root?.packageName?.toString() ?: event.packageName?.toString() ?: return

    // Never block Kairo itself, SystemUI, or emergency calling interfaces
    if (isNeverBlockPackage(pkg)) return

    val rules = KairoRulesStore.loadRules(this)
    val now = System.currentTimeMillis()
    val cal = Calendar.getInstance()

    // 1. Strict Mode anti-tamper: block Settings & Package Installer targeting Kairo while locked
    if (rules.isStrictLockedNow(now) && rules.strictBlockSettings) {
      if (pkg == "com.android.settings" || pkg.contains("packageinstaller")) {
        if (root != null && containsSensitiveKairoSettings(root)) {
          redirectHomeDebounced(now)
          return
        }
      }
    }

    // 2. Full App Block (Manual, Active Focus Session, Live Schedules, Live Sleep Mode — including System Apps!)
    var blockReason = rules.getBlockReasonNow(pkg, cal, now)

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

    if (root == null) return

    // 3. YouTube Shorts & YouTube Study Mode (with Channel Whitelist + Miniplayer close!)
    if (pkg == "com.google.android.youtube" && (rules.blockYoutubeShorts || rules.youtubeStudyModeEnabled)) {
      if (isYoutubeShortsActive(root)) {
        if (performBackDebounced(now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }

      if (rules.youtubeStudyModeEnabled) {
        // Block Comments drawer
        if (rules.youtubeBlockComments && isYoutubeCommentsOpen(root)) {
          performBackDebounced(now)
          return
        }

        // Enforce Channel Whitelist on Watch Player
        if (rules.youtubeWhitelistedChannels.isNotEmpty() && isYoutubeWatchPageActive(root)) {
          val channelName = extractYoutubeChannelName(root)
          if (!channelName.isNullOrBlank()) {
            val allowed = isChannelWhitelisted(channelName, rules.youtubeWhitelistedChannels)
            lastYoutubeAllowed = allowed
            if (!allowed) {
              closeYoutubeMiniplayerIfVisible(root)
              if (now - lastStudyRedirectMs >= 1400L) {
                lastStudyRedirectMs = now
                KairoRulesStore.incrementShortsBlocked(this)
                performGlobalAction(GLOBAL_ACTION_BACK)
                if (now - lastBlockOverlayMs >= 1800L) {
                  lastBlockOverlayMs = now
                  showOverlay(
                    pkg,
                    isHardBlock = true,
                    reason = "YouTube Study Mode: '$channelName' is not in your whitelisted study channels.",
                    rules = rules
                  )
                }
              }
              return
            }
          }
        }

        // Close miniplayer automatically if a non-whitelisted video collapsed into miniplayer
        if (!lastYoutubeAllowed && isYoutubeMiniplayerVisible(root)) {
          closeYoutubeMiniplayerIfVisible(root)
        }

        // Redirect Home feed to Search when Study Mode Home Feed block is active
        if (rules.youtubeBlockHomeFeed && isYoutubeHomeTabActive(root)) {
          if (now - lastStudyRedirectMs >= 3000L) {
            val searchBtn = findYoutubeSearchButton(root)
            if (searchBtn != null && clickNodeOrClickableParent(searchBtn)) {
              lastStudyRedirectMs = now
            }
          }
          return
        }
      }
    }

    // 4. Instagram Reels (visibility + bounds verified; NEVER clicks feed_tab if Home is already selected!)
    if (pkg == "com.instagram.android" && rules.blockInstagramReels) {
      if (isInstagramReelsActive(root)) {
        if (exitInstagramReelsDebounced(root, now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    // 5. Snapchat Spotlight (switches cleanly to Chat tab instead of closing Snapchat)
    if (pkg == "com.snapchat.android" && rules.blockSnapchatSpotlight) {
      if (isSnapchatSpotlightActive(root)) {
        if (exitSnapchatSpotlightDebounced(root, now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    // 6. TikTok (Global, Asia/EU `trill`, and TikTok Lite `musically.go`)
    if (
      (pkg == "com.zhiliaoapp.musically" ||
        pkg == "com.ss.android.ugc.trill" ||
        pkg == "com.zhiliaoapp.musically.go") &&
      rules.blockTiktok
    ) {
      if (now - lastBlockOverlayMs >= 1200L) {
        lastBlockOverlayMs = now
        showOverlay(pkg, isHardBlock = true, reason = "TikTok Feed shielded by Kairo", rules = rules)
      }
      if (redirectHomeDebounced(now)) {
        KairoRulesStore.incrementShortsBlocked(this)
      }
      return
    }

    // 7. Reddit Home / Popular / Watch Feed (Jetpack Compose & XML compatible)
    if (pkg == "com.reddit.frontpage" && rules.blockRedditFeed) {
      if (isRedditInfiniteFeedActive(root)) {
        if (exitRedditFeedDebounced(root, now)) {
          KairoRulesStore.incrementShortsBlocked(this)
        }
        return
      }
    }

    // 8. X (Twitter) "For you" Feed (checks parent TabView selection; switches cleanly to "Following")
    if ((pkg == "com.twitter.android" || pkg == "com.x.android") && rules.blockXFeed) {
      if (isXForYouTabSelected(root)) {
        if (now - lastRedirectMs >= 1500L) {
          val followingTab = findNodeByTextOrDesc(root, setOf("following"))
          if (followingTab != null && clickNodeOrClickableParent(followingTab)) {
            lastRedirectMs = now
            KairoRulesStore.incrementShortsBlocked(this)
          } else {
            lastRedirectMs = now
            KairoRulesStore.incrementShortsBlocked(this)
            showOverlay(pkg, isHardBlock = true, reason = "X For You feed shielded by Kairo", rules = rules)
            performGlobalAction(GLOBAL_ACTION_HOME)
          }
        }
        return
      }
    }

    // 9. Mindful Pause gate when entering a guarded app without an active 5-minute pass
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

  private fun isNeverBlockPackage(pkg: String): Boolean {
    if (pkg == packageName) return true
    val lower = pkg.lowercase()
    return lower.contains("systemui") ||
      lower.contains("emergency") ||
      lower.contains("incallui") ||
      lower == "com.android.server.telecom" ||
      lower == "com.android.phone" ||
      lower.contains("inputmethod") ||
      lower.contains("gboard")
  }

  private fun screenHeightPx(): Int {
    return resources.displayMetrics.heightPixels.coerceAtLeast(1)
  }

  private fun isVisibleAndLarge(node: AccessibilityNodeInfo, minHeightRatio: Float): Boolean {
    if (!node.isVisibleToUser) return false
    val rect = Rect()
    node.getBoundsInScreen(rect)
    return rect.width() > 0 && rect.height() >= (screenHeightPx() * minHeightRatio).toInt()
  }

  private fun isNodeOrParentSelected(node: AccessibilityNodeInfo, maxHops: Int = 3): Boolean {
    var current: AccessibilityNodeInfo? = node
    for (i in 0..maxHops) {
      if (current == null) return false
      if (current.isSelected) return true
      current = current.parent
    }
    return false
  }

  // -------------------- Usage Stats (Cached Daily Limits) --------------------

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

  // -------------------- YouTube Shorts & Study Mode --------------------

  private fun isYoutubeShortsActive(root: AccessibilityNodeInfo): Boolean {
    val shortIds = listOf(
      "com.google.android.youtube:id/reel_recycler",
      "com.google.android.youtube:id/reel_watch_fragment_root",
      "com.google.android.youtube:id/shorts_player_view",
      "com.google.android.youtube:id/reel_player_page_container"
    )
    return shortIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true
    }
  }

  private fun isYoutubeCommentsOpen(root: AccessibilityNodeInfo): Boolean {
    return root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/engagement_panel_wrapper")
      ?.any { it.isVisibleToUser } == true
  }

  private fun isYoutubeWatchPageActive(root: AccessibilityNodeInfo): Boolean {
    val playerIds = listOf(
      "com.google.android.youtube:id/watch_player",
      "com.google.android.youtube:id/player_view",
      "com.google.android.youtube:id/watch_while_time_bar_view",
      "com.google.android.youtube:id/video_metadata_layout"
    )
    return playerIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.any { isVisibleAndLarge(it, 0.15f) } == true
    }
  }

  private fun extractYoutubeChannelName(root: AccessibilityNodeInfo): String? {
    val ownerIds = listOf(
      "com.google.android.youtube:id/channel_name",
      "com.google.android.youtube:id/owner_text",
      "com.google.android.youtube:id/video_owner_name",
      "com.google.android.youtube:id/channel_title"
    )
    for (id in ownerIds) {
      val nodes = root.findAccessibilityNodeInfosByViewId(id) ?: continue
      for (n in nodes) {
        val label = (n.text ?: n.contentDescription)?.toString()?.trim()
        if (!label.isNullOrBlank() && n.isVisibleToUser) return label
      }
    }

    // Fallback for newer YouTube Compose/Litho watch metadata: locate the visible Subscribe button
    // and inspect sibling text nodes in the same row container for the channel name.
    val subNode = findNodeByTextOrDesc(root, setOf("subscribe", "subscribed"))
    val rowParent = subNode?.parent
    if (rowParent != null) {
      for (i in 0 until rowParent.childCount) {
        val sibling = rowParent.getChild(i) ?: continue
        val label = collectFirstNonMetaText(sibling)
        if (!label.isNullOrBlank()) return label
      }
    }
    return null
  }

  private fun collectFirstNonMetaText(node: AccessibilityNodeInfo, depth: Int = 0): String? {
    if (depth > 4) return null
    val txt = (node.text ?: node.contentDescription)?.toString()?.trim()
    if (!txt.isNullOrBlank()) {
      val low = txt.lowercase()
      if (
        low != "subscribe" &&
        low != "subscribed" &&
        low != "join" &&
        !low.contains("subscribers") &&
        !low.contains("views") &&
        txt.length in 2..60
      ) {
        return txt
      }
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val found = collectFirstNonMetaText(child, depth + 1)
      if (found != null) return found
    }
    return null
  }

  private fun isChannelWhitelisted(channelName: String, whitelist: Set<String>): Boolean {
    val normalized = channelName.trim().lowercase()
    return whitelist.any { allowed ->
      normalized == allowed || normalized.contains(allowed) || allowed.contains(normalized)
    }
  }

  private fun isYoutubeMiniplayerVisible(root: AccessibilityNodeInfo): Boolean {
    val miniIds = listOf(
      "com.google.android.youtube:id/floaty_bar_root",
      "com.google.android.youtube:id/miniplayer_container",
      "com.google.android.youtube:id/floaty_close_button",
      "com.google.android.youtube:id/miniplayer_close_button"
    )
    if (miniIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true }) {
      return true
    }
    return findNodeByContentDescription(root, setOf("close miniplayer", "close player")) != null
  }

  private fun closeYoutubeMiniplayerIfVisible(root: AccessibilityNodeInfo): Boolean {
    val closeIds = listOf(
      "com.google.android.youtube:id/floaty_close_button",
      "com.google.android.youtube:id/miniplayer_close_button",
      "com.google.android.youtube:id/modern_miniplayer_close"
    )
    for (id in closeIds) {
      val btn = root.findAccessibilityNodeInfosByViewId(id)?.firstOrNull { it.isVisibleToUser }
      if (btn != null && clickNodeOrClickableParent(btn)) return true
    }
    val byDesc = findNodeByContentDescription(root, setOf("close miniplayer", "close player"))
    if (byDesc != null && clickNodeOrClickableParent(byDesc)) return true
    return false
  }

  private fun isYoutubeHomeTabActive(root: AccessibilityNodeInfo): Boolean {
    if (isYoutubeWatchPageActive(root)) return false
    val searchInputOpen = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/search_edit_text")
      ?.any { it.isVisibleToUser } == true
    if (searchInputOpen) return false

    val homeNode = findNodeByTextOrDesc(root, setOf("home"))
    return homeNode != null && isNodeOrParentSelected(homeNode)
  }

  private fun findYoutubeSearchButton(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    val byId = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/menu_search")
    if (!byId.isNullOrEmpty()) return byId.firstOrNull { it.isVisibleToUser } ?: byId.first()
    return findNodeByContentDescription(root, setOf("search"))
  }

  // -------------------- Instagram Reels (Zero Reload Loop!) --------------------

  private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
    // 1. Check if Reels bottom tab is explicitly selected
    val reelsTab = root.findAccessibilityNodeInfosByViewId("com.instagram.android:id/clips_tab")
      ?.firstOrNull { it.isVisibleToUser }
      ?: findNodeByContentDescription(root, setOf("reels", "reels tab"))
    if (reelsTab != null && isNodeOrParentSelected(reelsTab)) {
      return true
    }

    // 2. Otherwise check if a FULL-SCREEN Reels player is visibly covering the screen
    // (ignores offscreen cached fragments and small inline Reels cards on the Home feed!)
    val fullScreenReelIds = listOf(
      "com.instagram.android:id/clips_viewer_view_pager",
      "com.instagram.android:id/clips_swipe_refresh_container"
    )
    return fullScreenReelIds.any { id ->
      root.findAccessibilityNodeInfosByViewId(id)?.any { isVisibleAndLarge(it, 0.55f) } == true
    }
  }

  private fun exitInstagramReelsDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1300L) return false

    val homeTab = findInstagramHomeTab(root)
    // CRITICAL: Only click Home tab if Home is NOT already selected!
    // Clicking an already-selected Home tab triggers Instagram's feed refresh/reload loop.
    if (homeTab != null && !isNodeOrParentSelected(homeTab)) {
      if (clickNodeOrClickableParent(homeTab)) {
        lastRedirectMs = now
        return true
      }
    }

    // If Home tab is absent (full-screen Reel opened from DM/Explore) OR Home is already selected underneath,
    // a single debounced Back closes the Reel viewer without exiting Instagram.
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

  // -------------------- Snapchat Spotlight --------------------

  private fun isSnapchatSpotlightActive(root: AccessibilityNodeInfo): Boolean {
    val spotlightTab = findNodeByTextOrDesc(root, setOf("spotlight"))
    if (spotlightTab != null && isNodeOrParentSelected(spotlightTab)) {
      return true
    }
    return hasVisibleLargeViewIdContaining(root, "spotlight", 0.45f)
  }

  private fun exitSnapchatSpotlightDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1300L) return false
    val chatTab = root.findAccessibilityNodeInfosByViewId("com.snapchat.android:id/ngs_chat_icon_container")
      ?.firstOrNull { it.isVisibleToUser }
      ?: findNodeByTextOrDesc(root, setOf("chat", "chats"))
    if (chatTab != null && !isNodeOrParentSelected(chatTab) && clickNodeOrClickableParent(chatTab)) {
      lastRedirectMs = now
      return true
    }
    lastRedirectMs = now
    performGlobalAction(GLOBAL_ACTION_BACK)
    return true
  }

  // -------------------- Reddit Popular / Home / Watch Feed --------------------

  private fun isRedditInfiniteFeedActive(root: AccessibilityNodeInfo): Boolean {
    // Allow searching or reading a specific post/comments
    val searchFocused = findNodeByTextOrDesc(root, setOf("search reddit", "clear search"))
      ?.let { it.isFocused } == true
    if (searchFocused) return false

    // Legacy XML IDs
    val feedIds = listOf(
      "com.reddit.frontpage:id/watch_feed_recycler",
      "com.reddit.frontpage:id/popular_feed_recycler"
    )
    if (feedIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true }) {
      return true
    }

    // Modern Compose Reddit: check if top feed switcher or bottom tab is on Home / Popular / Watch
    val feedTabs = findNodeByTextOrDesc(root, setOf("popular", "watch", "home"))
    if (feedTabs != null && isNodeOrParentSelected(feedTabs)) {
      // Do not block if user has drilled into a specific subreddit (`r/...`)
      val inSubreddit = hasVisibleTextPrefix(root, "r/")
      if (!inSubreddit) return true
    }
    return false
  }

  private fun exitRedditFeedDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1500L) return false
    val searchBtn = findNodeByContentDescription(root, setOf("search", "search reddit"))
    if (searchBtn != null && clickNodeOrClickableParent(searchBtn)) {
      lastRedirectMs = now
      return true
    }
    lastRedirectMs = now
    showOverlay("com.reddit.frontpage", isHardBlock = true, reason = "Reddit feed shielded by Kairo", rules = KairoRulesStore.loadRules(this))
    performGlobalAction(GLOBAL_ACTION_HOME)
    return true
  }

  // -------------------- X (Twitter) For You --------------------

  private fun isXForYouTabSelected(root: AccessibilityNodeInfo): Boolean {
    val forYou = findNodeByTextOrDesc(root, setOf("for you"))
    return forYou != null && isNodeOrParentSelected(forYou)
  }

  // -------------------- Generic Accessibility Helpers --------------------

  private fun findNodeByContentDescription(
    node: AccessibilityNodeInfo,
    targets: Set<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 12) return null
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
    if (depth > 12) return null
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

  private fun hasVisibleTextPrefix(node: AccessibilityNodeInfo, prefix: String, depth: Int = 0): Boolean {
    if (depth > 8) return false
    val txt = node.text?.toString()?.trim()?.lowercase()
    if (node.isVisibleToUser && txt != null && txt.startsWith(prefix)) return true
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      if (hasVisibleTextPrefix(child, prefix, depth + 1)) return true
    }
    return false
  }

  private fun hasVisibleLargeViewIdContaining(
    node: AccessibilityNodeInfo,
    needle: String,
    minHeightRatio: Float,
    depth: Int = 0
  ): Boolean {
    if (depth > 10) return false
    val id = node.viewIdResourceName
    if (id != null && id.contains(needle, ignoreCase = true) && isVisibleAndLarge(node, minHeightRatio)) {
      return true
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      if (hasVisibleLargeViewIdContaining(child, needle, minHeightRatio, depth + 1)) return true
    }
    return false
  }

  private fun clickNodeOrClickableParent(node: AccessibilityNodeInfo): Boolean {
    var current: AccessibilityNodeInfo? = node
    for (i in 0..4) {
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

  private fun performBackDebounced(now: Long, cooldownMs: Long = 900L): Boolean {
    if (now - lastRedirectMs < cooldownMs) return false
    lastRedirectMs = now
    performGlobalAction(GLOBAL_ACTION_BACK)
    return true
  }

  private fun redirectHomeDebounced(now: Long, cooldownMs: Long = 900L): Boolean {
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
