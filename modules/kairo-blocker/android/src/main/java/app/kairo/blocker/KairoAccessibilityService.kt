package app.kairo.blocker

import android.accessibilityservice.AccessibilityService
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar

/**
 * KairoAccessibilityService enforces:
 * 1. Full app blocks (user + system apps), live Schedules, live Sleep Mode, and reboot-persisted Focus Sessions.
 * 2. Live daily app time limits via cached UsageStatsManager queries.
 * 3. Granular short-form & feed blocking:
 *    - YouTube Shorts (Back)
 *    - YouTube Study Mode (Litho + XML channel whitelist, fail-closed on watch pages, miniplayer auto-close, Home -> Search)
 *    - Instagram Reels (visibility + bounds verified; switches to Home ONLY when Home isn't already selected)
 *    - TikTok (global, Asia/EU `trill`, Lite `musically.go`)
 *    - Snapchat Spotlight (switches cleanly to Chat tab)
 *    - Reddit Home/Popular/Watch feeds (Compose-compatible; redirects to Search or shields)
 *    - X (Twitter) Home / For You feed (prefix/substring + parent selection detection; redirects to Search/Messages or shields)
 * 4. Strict Mode anti-tamper & Mindful Pause overlay with 5-minute temporary pass handshake.
 */
class KairoAccessibilityService : AccessibilityService() {

  private var lastRedirectMs = 0L
  private var lastCountedShortMs = 0L
  private var lastBlockOverlayMs = 0L
  private var lastStudyRedirectMs = 0L
  private var lastMiniplayerActionMs = 0L
  private var lastUsageCheckMs = 0L
  private var cachedUsageMinutes: Map<String, Int> = emptyMap()
  private var lastYoutubeAllowed = false
  private var youtubeWatchOpenedMs = 0L
  private var pendingMiniplayerKill = false

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return
    val root = rootInActiveWindow
    val pkg = root?.packageName?.toString() ?: event.packageName?.toString() ?: return

    if (isNeverBlockPackage(pkg)) return

    val rules = KairoRulesStore.loadRules(this)
    val now = System.currentTimeMillis()
    val cal = Calendar.getInstance()

    // 1. Strict Mode anti-tamper & anti-uninstall: block Settings, OEM Security, Package Installer,
    // and Play Store uninstall/deactivate screens targeting Kairo while Strict Lock is active
    if (rules.isStrictLockedNow(now) && (rules.strictBlockSettings || rules.strictPreventUninstall)) {
      val lowerPkg = pkg.lowercase()
      val isAdminSurface =
        lowerPkg.contains("settings") ||
          lowerPkg.contains("packageinstaller") ||
          lowerPkg.contains("securitycenter") ||
          lowerPkg.contains("securitypermission") ||
          lowerPkg == "com.android.vending"

      if (isAdminSurface && root != null && containsSensitiveKairoTamper(root)) {
        if (now - lastBlockOverlayMs >= 1200L) {
          lastBlockOverlayMs = now
          val untilMins = ((rules.strictLockedUntilMs - now) / 60_000L).coerceAtLeast(1L)
          showOverlay(
            pkg,
            isHardBlock = true,
            reason = "Strict Mode Lock active (${untilMins}m left). Uninstall and permission changes are locked until your session ends.",
            rules = rules
          )
        }
        redirectHomeDebounced(now)
        return
      }
    }

    // 2. Full App Block (Manual, Active Focus Session, Live Schedules, Live Sleep Mode, System Apps)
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

    // 3. YouTube Shorts & YouTube Study Mode (Litho-compatible fail-closed whitelist + miniplayer kill)
    if (pkg == "com.google.android.youtube" && (rules.blockYoutubeShorts || rules.youtubeStudyModeEnabled)) {
      if (isYoutubeShortsActive(root)) {
        if (performBackDebounced(now)) {
          recordShortBlockedDebounced(now)
        }
        return
      }

      if (rules.youtubeStudyModeEnabled) {
        // 3a. Block Comments drawer (strictly Comments — never Description/Chapters/Transcript)
        if (rules.youtubeBlockComments && isYoutubeCommentsOpen(root)) {
          performBackDebounced(now)
          return
        }

        // 3b. Enforce Channel Whitelist on Watch Pages (Litho + XML, zero false miniplayer collapse!)
        if (isYoutubeWatchPageActive(root)) {
          if (youtubeWatchOpenedMs == 0L) {
            youtubeWatchOpenedMs = now
            lastYoutubeAllowed = false
          }

          val texts = collectVisibleStrings(root, maxDepth = 26, maxNodes = 700)
          val extractedChannel = extractYoutubeChannelFromStrings(root, texts)
          val matchedWhitelist =
            rules.youtubeWhitelistedChannels.isNotEmpty() &&
              matchesAnyWhitelistedChannel(extractedChannel, texts, rules.youtubeWhitelistedChannels)

          if (matchedWhitelist) {
            lastYoutubeAllowed = true
            pendingMiniplayerKill = false
            return
          }

          // If this watch session was already approved and no different non-whitelisted channel appeared,
          // keep allowing smoothly (e.g., when scrolling down through video details).
          if (lastYoutubeAllowed && extractedChannel.isNullOrBlank()) {
            return
          }

          // Wait briefly (1200ms) for Litho metadata to render unless we already have an explicit non-whitelisted channel name
          val elapsedSinceWatchOpen = now - youtubeWatchOpenedMs
          val metadataLoaded = isYoutubeWatchMetadataLoaded(texts)
          val confidentBlocked =
            !extractedChannel.isNullOrBlank() ||
              (metadataLoaded && elapsedSinceWatchOpen >= 1200L)

          if (confidentBlocked) {
            lastYoutubeAllowed = false
            pendingMiniplayerKill = true
            pauseYoutubeAudioPlayback()
            if (now - lastStudyRedirectMs >= 1400L) {
              lastStudyRedirectMs = now
              recordShortBlockedDebounced(now)
              // Pause playback immediately, collapse watch page, and kill miniplayer on next event
              performGlobalAction(GLOBAL_ACTION_BACK)
              if (now - lastBlockOverlayMs >= 1800L) {
                lastBlockOverlayMs = now
                val msg = if (!extractedChannel.isNullOrBlank()) {
                  "YouTube Study Mode: '$extractedChannel' is not in your whitelisted study channels."
                } else {
                  "YouTube Study Mode: Only whitelisted study channels are allowed."
                }
                showOverlay(pkg, isHardBlock = true, reason = msg, rules = rules)
              }
            }
          }
          return
        } else {
          // Left the full watch page
          youtubeWatchOpenedMs = 0L
        }

        // 3c. Kill miniplayer ONLY when a non-whitelisted video was collapsed/minimized
        if ((pendingMiniplayerKill || !lastYoutubeAllowed) && isYoutubeMiniplayerVisible(root)) {
          pauseYoutubeAudioPlayback()
          if (now - lastMiniplayerActionMs >= 650L) {
            lastMiniplayerActionMs = now
            val closed = closeYoutubeMiniplayerIfVisible(root)
            if (closed) {
              pendingMiniplayerKill = false
            }
          }
          return
        }

        // 3d. Block YouTube Home Feed -> jump straight into YouTube Search (NEVER kick user out of YouTube!)
        if (rules.youtubeBlockHomeFeed && isYoutubeHomeFeedActive(root)) {
          if (now - lastStudyRedirectMs >= 2200L) {
            val searchBtn = findYoutubeSearchButton(root)
            if (searchBtn != null && clickNodeOrClickableParent(searchBtn)) {
              lastStudyRedirectMs = now
            } else if (openYoutubeSearchIntent()) {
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
          recordShortBlockedDebounced(now)
        }
        return
      }
    }

    // 5. Snapchat Spotlight (switches cleanly to Chat tab instead of closing Snapchat)
    if (pkg == "com.snapchat.android" && rules.blockSnapchatSpotlight) {
      if (isSnapchatSpotlightActive(root)) {
        if (exitSnapchatSpotlightDebounced(root, now)) {
          recordShortBlockedDebounced(now)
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
        recordShortBlockedDebounced(now)
      }
      return
    }

    // 7. Reddit Home / Popular / Watch Feed (Jetpack Compose & XML compatible)
    if (pkg == "com.reddit.frontpage" && rules.blockRedditFeed) {
      if (isRedditInfiniteFeedActive(root)) {
        if (exitRedditFeedDebounced(root, now)) {
          recordShortBlockedDebounced(now)
        }
        return
      }
    }

    // 8. X (Twitter) Home & For You Feed (blocks entire Home timeline while keeping Search & DMs usable!)
    if ((pkg == "com.twitter.android" || pkg == "com.x.android") && rules.blockXFeed) {
      if (isXHomeFeedActive(root)) {
        if (exitXHomeFeedDebounced(root, pkg, now, rules)) {
          recordShortBlockedDebounced(now)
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

  private fun isNodeOrParentSelected(node: AccessibilityNodeInfo, maxHops: Int = 4): Boolean {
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

  // -------------------- YouTube Shorts & Study Mode (Litho + XML) --------------------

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
    return findNodeContainingTextOrDesc(root, listOf("add a comment", "top comments", "newest comments")) != null
  }

  private fun isYoutubeWatchPageActive(root: AccessibilityNodeInfo): Boolean {
    // CRITICAL: Never treat Home, Search, Search Results, Subscriptions, or Channel pages as a video watch page!
    // When an expanded video watch page is open, YouTube hides BOTH the Search bar and the bottom navigation bar.
    if (isYoutubeSearchUiVisible(root)) return false
    if (isYoutubeBottomNavVisible(root)) return false

    // Require watch-page-only controls (present ONLY on an active expanded video watch screen)
    return findNodeContainingTextOrDesc(
      root,
      listOf(
        "like this video",
        "dislike this video",
        "enter fullscreen",
        "exit fullscreen",
        "minimize",
        "hide player controls",
        "seek slider",
        "save to playlist"
      )
    ) != null
  }

  private fun isYoutubeBottomNavVisible(root: AccessibilityNodeInfo): Boolean {
    val pivotBar = root.findAccessibilityNodeInfosByViewId("com.google.android.youtube:id/pivot_bar")
    if (pivotBar?.any { it.isVisibleToUser } == true) return true

    // Fallback: check if at least two bottom-nav tabs are visibly rendered on screen
    var tabsVisible = 0
    if (findNodeStartingWithTextOrDesc(root, listOf("subscriptions")) != null) tabsVisible++
    if (findNodeStartingWithTextOrDesc(root, listOf("home")) != null) tabsVisible++
    if (findNodeByTextOrDesc(root, setOf("you", "library", "shorts")) != null) tabsVisible++
    return tabsVisible >= 2
  }

  private fun isYoutubeSearchUiVisible(root: AccessibilityNodeInfo): Boolean {
    val searchIds = listOf(
      "com.google.android.youtube:id/search_edit_text",
      "com.google.android.youtube:id/search_query",
      "com.google.android.youtube:id/search_typeahead_recycler_view",
      "com.google.android.youtube:id/voice_search"
    )
    if (searchIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true }) {
      return true
    }
    return findNodeContainingTextOrDesc(root, listOf("search youtube", "clear query")) != null
  }

  private fun isYoutubeWatchMetadataLoaded(visibleStrings: List<String>): Boolean {
    return visibleStrings.any { s ->
      val low = s.lowercase()
      low.startsWith("subscribe to ") ||
        low.startsWith("unsubscribe from ") ||
        low == "subscribe" ||
        low == "subscribed" ||
        low.contains("like this video") ||
        low.contains("subscribers") ||
        low.contains("share")
    }
  }

  private fun extractYoutubeChannelFromStrings(
    root: AccessibilityNodeInfo,
    visibleStrings: List<String>
  ): String? {
    // 1. Litho's standard accessibility label on the Subscribe button: "Subscribe to 3Blue1Brown."
    for (raw in visibleStrings) {
      val trimmed = raw.trim()
      val low = trimmed.lowercase()
      val prefixes = listOf("subscribe to ", "unsubscribe from ", "subscribed to ", "go to channel ")
      for (prefix in prefixes) {
        if (low.startsWith(prefix) && trimmed.length > prefix.length) {
          return trimmed.substring(prefix.length).trimEnd('.', ' ', ',')
        }
      }
    }

    // 2. Legacy XML resource IDs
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
    return null
  }

  private fun matchesAnyWhitelistedChannel(
    extractedChannel: String?,
    visibleStrings: List<String>,
    whitelist: Set<String>
  ): Boolean {
    if (!extractedChannel.isNullOrBlank()) {
      val norm = extractedChannel.trim().lowercase()
      if (whitelist.any { allowed -> norm == allowed || norm.contains(allowed) || allowed.contains(norm) }) {
        return true
      }
    }
    // Also check all visible watch-page strings (handles cases where channel name is rendered in Litho text nodes)
    for (raw in visibleStrings) {
      val norm = raw.trim().lowercase()
      if (norm.length < 2) continue
      if (whitelist.any { allowed -> norm == allowed || norm.contains(allowed) }) {
        return true
      }
    }
    return false
  }

  private fun pauseYoutubeAudioPlayback() {
    try {
      val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build()
          )
          .build()
        am.requestAudioFocus(req)
        am.abandonAudioFocusRequest(req)
      } else {
        @Suppress("DEPRECATION")
        am.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
      }
    } catch (_: Exception) {
    }
  }

  private fun isYoutubeMiniplayerVisible(root: AccessibilityNodeInfo): Boolean {
    val miniIds = listOf(
      "com.google.android.youtube:id/floaty_bar_root",
      "com.google.android.youtube:id/floaty_bar_controls",
      "com.google.android.youtube:id/miniplayer_container",
      "com.google.android.youtube:id/modern_miniplayer_container",
      "com.google.android.youtube:id/miniplayer_bar",
      "com.google.android.youtube:id/floaty_close_button",
      "com.google.android.youtube:id/miniplayer_close_button",
      "com.google.android.youtube:id/modern_miniplayer_close",
      "com.google.android.youtube:id/modern_miniplayer_close_button",
      "com.google.android.youtube:id/miniplayer_play_pause_replay_button",
      "com.google.android.youtube:id/watch_while_time_bar_view"
    )
    if (miniIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true }) {
      return true
    }
    if (
      findNodeContainingTextOrDesc(
        root,
        listOf("close miniplayer", "expand miniplayer", "close player", "dismiss miniplayer", "miniplayer")
      ) != null
    ) {
      return true
    }
    // Modern floating YouTube miniplayer renders a bottom-band Play/Pause + Close button pair
    return findNodeInBottomBandByDesc(root, setOf("pause video", "play video", "expand")) != null &&
      findNodeInBottomBandByDesc(root, setOf("close", "dismiss")) != null
  }

  private fun closeYoutubeMiniplayerIfVisible(root: AccessibilityNodeInfo): Boolean {
    val closeIds = listOf(
      "com.google.android.youtube:id/floaty_close_button",
      "com.google.android.youtube:id/miniplayer_close_button",
      "com.google.android.youtube:id/modern_miniplayer_close",
      "com.google.android.youtube:id/modern_miniplayer_close_button",
      "com.google.android.youtube:id/miniplayer_dismiss_button"
    )
    for (id in closeIds) {
      val btn = root.findAccessibilityNodeInfosByViewId(id)?.firstOrNull { it.isVisibleToUser }
      if (btn != null && clickNodeOrClickableParent(btn)) return true
    }
    val byDesc = findNodeContainingTextOrDesc(
      root,
      listOf("close miniplayer", "close player", "dismiss miniplayer")
    )
    if (byDesc != null && clickNodeOrClickableParent(byDesc)) return true

    // Modern YouTube floating miniplayer uses plain "Close" / "Dismiss" inside the bottom band
    val bottomClose = findNodeInBottomBandByDesc(root, setOf("close", "dismiss"))
    if (bottomClose != null && clickNodeOrClickableParent(bottomClose)) return true

    // Fallback: tap Pause in the bottom miniplayer bar so playback stops even if Close moved
    val bottomPause = findNodeInBottomBandByDesc(root, setOf("pause video", "pause"))
    if (bottomPause != null) {
      clickNodeOrClickableParent(bottomPause)
    }
    return false
  }

  private fun findNodeInBottomBandByDesc(
    root: AccessibilityNodeInfo,
    exactLabels: Set<String>
  ): AccessibilityNodeInfo? {
    val minTop = (screenHeightPx() * 0.56f).toInt()
    val queue = ArrayDeque<AccessibilityNodeInfo>()
    queue.add(root)
    var visited = 0
    val rect = Rect()
    while (queue.isNotEmpty() && visited < 450) {
      val node = queue.removeFirst()
      visited++
      if (node.isVisibleToUser) {
        val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
        val text = node.text?.toString()?.trim()?.lowercase() ?: ""
        if (exactLabels.contains(desc) || exactLabels.contains(text)) {
          node.getBoundsInScreen(rect)
          if (rect.top >= minTop && rect.width() > 0 && rect.height() > 0) {
            return node
          }
        }
      }
      for (i in 0 until node.childCount) {
        node.getChild(i)?.let { queue.add(it) }
      }
    }
    return null
  }

  private fun isYoutubeHomeFeedActive(root: AccessibilityNodeInfo): Boolean {
    if (isYoutubeSearchUiVisible(root)) return false
    if (findNodeContainingTextOrDesc(root, listOf("navigate up")) != null) return false
    if (!isYoutubeBottomNavVisible(root)) return false

    // Only redirect away from the algorithmic Home tab (allow Subscriptions & Library/You for study playlists!)
    val homeNode = findNodeStartingWithTextOrDesc(root, listOf("home"))
    return homeNode != null && isNodeOrParentSelected(homeNode)
  }

  private fun findYoutubeSearchButton(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    val searchBtnIds = listOf(
      "com.google.android.youtube:id/menu_search",
      "com.google.android.youtube:id/search_button"
    )
    for (id in searchBtnIds) {
      val matches = root.findAccessibilityNodeInfosByViewId(id)
      if (!matches.isNullOrEmpty()) {
        return matches.firstOrNull { it.isVisibleToUser } ?: matches.first()
      }
    }
    return findNodeStartingWithTextOrDesc(root, listOf("search"))
  }

  private fun openYoutubeSearchIntent(): Boolean {
    return try {
      val intent = Intent(Intent.ACTION_SEARCH).apply {
        setPackage("com.google.android.youtube")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      startActivity(intent)
      true
    } catch (_: Exception) {
      false
    }
  }

  // -------------------- Instagram Reels (Zero Reload Loop!) --------------------

  private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
    val reelsTab = root.findAccessibilityNodeInfosByViewId("com.instagram.android:id/clips_tab")
      ?.firstOrNull { it.isVisibleToUser }
      ?: findNodeStartingWithTextOrDesc(root, listOf("reels"))
    if (reelsTab != null && isNodeOrParentSelected(reelsTab)) {
      return true
    }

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
    if (homeTab != null && !isNodeOrParentSelected(homeTab)) {
      if (clickNodeOrClickableParent(homeTab)) {
        lastRedirectMs = now
        return true
      }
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
    return findNodeStartingWithTextOrDesc(root, listOf("home"))
  }

  // -------------------- Snapchat Spotlight --------------------

  private fun isSnapchatSpotlightActive(root: AccessibilityNodeInfo): Boolean {
    val spotlightTab = findNodeStartingWithTextOrDesc(root, listOf("spotlight"))
    if (spotlightTab != null && isNodeOrParentSelected(spotlightTab)) {
      return true
    }
    return hasVisibleLargeViewIdContaining(root, "spotlight", 0.45f)
  }

  private fun exitSnapchatSpotlightDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1300L) return false
    val chatTab = root.findAccessibilityNodeInfosByViewId("com.snapchat.android:id/ngs_chat_icon_container")
      ?.firstOrNull { it.isVisibleToUser }
      ?: findNodeStartingWithTextOrDesc(root, listOf("chat"))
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
    val searchFocused = findNodeContainingTextOrDesc(root, listOf("search reddit", "clear search"))
      ?.let { it.isFocused } == true
    if (searchFocused) return false

    val feedIds = listOf(
      "com.reddit.frontpage:id/watch_feed_recycler",
      "com.reddit.frontpage:id/popular_feed_recycler"
    )
    if (feedIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { it.isVisibleToUser } == true }) {
      return true
    }

    val feedTabs = findNodeStartingWithTextOrDesc(root, listOf("popular", "watch", "home"))
    if (feedTabs != null && isNodeOrParentSelected(feedTabs)) {
      val inSubreddit = hasVisibleTextPrefix(root, "r/")
      if (!inSubreddit) return true
    }
    return false
  }

  private fun exitRedditFeedDebounced(root: AccessibilityNodeInfo, now: Long): Boolean {
    if (now - lastRedirectMs < 1500L) return false
    val searchBtn = findNodeStartingWithTextOrDesc(root, listOf("search"))
    if (searchBtn != null && clickNodeOrClickableParent(searchBtn)) {
      lastRedirectMs = now
      return true
    }
    lastRedirectMs = now
    showOverlay("com.reddit.frontpage", isHardBlock = true, reason = "Reddit feed shielded by Kairo", rules = KairoRulesStore.loadRules(this))
    performGlobalAction(GLOBAL_ACTION_HOME)
    return true
  }

  // -------------------- X (Twitter) Home & For You Feed --------------------

  private fun isXHomeFeedActive(root: AccessibilityNodeInfo): Boolean {
    // Allow Search, Messages/DMs, Notifications, and Compose screens
    val safeTabIds = listOf(
      "com.twitter.android:id/moments",
      "com.twitter.android:id/dms",
      "com.twitter.android:id/notifications"
    )
    if (safeTabIds.any { id -> root.findAccessibilityNodeInfosByViewId(id)?.any { isNodeOrParentSelected(it) } == true }) {
      return false
    }
    val safeTabs = findNodeStartingWithTextOrDesc(root, listOf("search and explore", "messages", "direct messages", "notifications"))
    if (safeTabs != null && isNodeOrParentSelected(safeTabs)) {
      return false
    }

    // 1. Check if X Home bottom tab is selected (handles "Home Tab", "Home Tab. New items", etc.)
    val homeById = root.findAccessibilityNodeInfosByViewId("com.twitter.android:id/home")
      ?.firstOrNull { it.isVisibleToUser }
    if (homeById != null && isNodeOrParentSelected(homeById)) {
      return true
    }
    val homeByDesc = findNodeStartingWithTextOrDesc(root, listOf("home tab", "home,"))
      ?: findNodeByTextOrDesc(root, setOf("home"))
    if (homeByDesc != null && isNodeOrParentSelected(homeByDesc)) {
      return true
    }

    // 2. Check if "For you" / "Following" home timeline header is visibly displayed
    val forYouNode = findNodeContainingTextOrDesc(root, listOf("for you"))
    val followingNode = findNodeContainingTextOrDesc(root, listOf("following"))
    if (forYouNode != null && followingNode != null) {
      return true
    }
    if (forYouNode != null && isNodeOrParentSelected(forYouNode)) {
      return true
    }

    return false
  }

  private fun exitXHomeFeedDebounced(
    root: AccessibilityNodeInfo,
    pkg: String,
    now: Long,
    rules: KairoNativeRules
  ): Boolean {
    if (now - lastRedirectMs < 1400L) return false

    // Try switching cleanly to Search/Explore or Messages tab so X stays usable for intentional lookups/DMs
    val targetTab = root.findAccessibilityNodeInfosByViewId("com.twitter.android:id/dms")
      ?.firstOrNull { it.isVisibleToUser }
      ?: root.findAccessibilityNodeInfosByViewId("com.twitter.android:id/moments")
        ?.firstOrNull { it.isVisibleToUser }
      ?: findNodeStartingWithTextOrDesc(root, listOf("search and explore", "direct messages", "messages", "explore"))

    if (targetTab != null && !isNodeOrParentSelected(targetTab) && clickNodeOrClickableParent(targetTab)) {
      lastRedirectMs = now
      return true
    }

    // Fallback when bottom bar is hidden (mid-scroll): show shield + return to launcher
    lastRedirectMs = now
    if (now - lastBlockOverlayMs >= 1600L) {
      lastBlockOverlayMs = now
      showOverlay(pkg, isHardBlock = true, reason = "X Home & For You feed shielded by Kairo", rules = rules)
    }
    performGlobalAction(GLOBAL_ACTION_HOME)
    return true
  }

  // -------------------- Generic Accessibility Helpers --------------------

  private fun collectVisibleStrings(
    root: AccessibilityNodeInfo,
    maxDepth: Int = 14,
    maxNodes: Int = 200
  ): List<String> {
    val results = ArrayList<String>(64)
    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.add(root to 0)
    var visited = 0

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++
      if (node.isVisibleToUser) {
        node.text?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let { results.add(it) }
        node.contentDescription?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let { results.add(it) }
      }
      if (depth < maxDepth) {
        for (i in 0 until node.childCount) {
          val child = node.getChild(i) ?: continue
          queue.add(child to (depth + 1))
        }
      }
    }
    return results
  }

  private fun findNodeByTextOrDesc(
    node: AccessibilityNodeInfo,
    targets: Set<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 14) return null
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

  private fun findNodeStartingWithTextOrDesc(
    node: AccessibilityNodeInfo,
    prefixes: List<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 14) return null
    if (node.isVisibleToUser) {
      val text = node.text?.toString()?.trim()?.lowercase()
      val desc = node.contentDescription?.toString()?.trim()?.lowercase()
      if (
        (text != null && prefixes.any { text.startsWith(it) }) ||
        (desc != null && prefixes.any { desc.startsWith(it) })
      ) {
        return node
      }
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val match = findNodeStartingWithTextOrDesc(child, prefixes, depth + 1)
      if (match != null) return match
    }
    return null
  }

  private fun findNodeContainingTextOrDesc(
    node: AccessibilityNodeInfo,
    needles: List<String>,
    depth: Int = 0
  ): AccessibilityNodeInfo? {
    if (depth > 14) return null
    if (node.isVisibleToUser) {
      val text = node.text?.toString()?.trim()?.lowercase()
      val desc = node.contentDescription?.toString()?.trim()?.lowercase()
      if (
        (text != null && needles.any { text.contains(it) }) ||
        (desc != null && needles.any { desc.contains(it) })
      ) {
        return node
      }
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val match = findNodeContainingTextOrDesc(child, needles, depth + 1)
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

  private fun containsSensitiveKairoTamper(root: AccessibilityNodeInfo): Boolean {
    val kairoMatches = root.findAccessibilityNodeInfosByText("Kairo")
    val hasKairo = (kairoMatches != null && kairoMatches.isNotEmpty()) ||
      (root.findAccessibilityNodeInfosByText("app.kairo.focus")?.isNotEmpty() == true)
    if (!hasKairo) return false

    // Match sensitive settings/uninstall surfaces so normal Settings usage isn't falsely blocked
    val sensitiveWords = listOf(
      "uninstall",
      "force stop",
      "deactivate",
      "device admin",
      "accessibility",
      "kairo focus shield",
      "kairo strict mode",
      "clear storage",
      "clear data",
      "disable"
    )
    return findNodeContainingTextOrDesc(root, sensitiveWords) != null
  }

  private fun recordShortBlockedDebounced(now: Long) {
    // 4-second per-attempt cooldown guarantees opening a single Reel/Short only increments by +1
    if (now - lastCountedShortMs < 4000L) return
    lastCountedShortMs = now
    KairoRulesStore.incrementShortsBlocked(this)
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
      putExtra("blockSoundEnabled", rules.blockSoundEnabled)
      putExtra("blockSoundId", rules.blockSoundId)
      putExtra("blockSoundLoop", rules.blockSoundLoop)
      if (!rules.blockSoundCustomUri.isNullOrBlank()) {
        putExtra("blockSoundCustomUri", rules.blockSoundCustomUri)
      }
    }
    startService(intent)
  }
}
