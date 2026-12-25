package app.kairo.blocker

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import java.net.URLEncoder

/**
 * Native Android distraction-free Focus Browser powered directly by android.webkit.WebView.
 *
 * Bypasses react-native-webview's RN 0.88 Bridgeless shouldOverrideUrlLoading deadlock on Android,
 * supports instant page loads, full-screen browsing + HTML5 fullscreen video, built-in search bar,
 * site presets (YouTube, Instagram, Reddit, X), live Kairo theme colors, and live Shorts/Reels/Study
 * Mode CSS + JS filtering.
 */
class KairoFocusBrowserActivity : Activity() {

  private lateinit var webView: WebView
  private lateinit var chromeContainer: LinearLayout
  private lateinit var progressBar: ProgressBar
  private lateinit var searchInput: EditText
  private lateinit var exitFsButton: TextView
  private lateinit var rootFrame: FrameLayout
  private lateinit var customVideoContainer: FrameLayout
  private lateinit var noticeBanner: TextView

  private var customVideoView: View? = null
  private var customViewCallback: WebChromeClient.CustomViewCallback? = null

  private var isFullscreen = false
  private var activeSite = "youtube"
  private var injectedScript = ""
  private var youtubeStartUrl = "https://m.youtube.com/"
  private var instagramStartUrl = "https://www.instagram.com/"
  private var redditStartUrl = "https://www.reddit.com/"
  private var xStartUrl = "https://x.com/home"

  private val siteButtons = mutableMapOf<String, TextView>()
  private var rules: KairoNativeRules = KairoNativeRules()

  private var bgColor = Color.parseColor("#12120F")
  private var surfaceColor = Color.parseColor("#1C1C18")
  private var surfaceElevatedColor = Color.parseColor("#262621")
  private var borderColor = Color.parseColor("#34342D")
  private var textColor = Color.parseColor("#F5F3EE")
  private var textSecondaryColor = Color.parseColor("#AAA69C")
  private var accentColor = Color.parseColor("#F05A36")
  private var accentTextColor = Color.parseColor("#140906")

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  private fun parseColorSafe(hex: String, fallback: String): Int {
    return try {
      Color.parseColor(hex)
    } catch (_: Exception) {
      Color.parseColor(fallback)
    }
  }

  private fun withAlpha(color: Int, alphaFraction: Float): Int {
    val a = (alphaFraction.coerceIn(0f, 1f) * 255).toInt()
    return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
  }

  private fun makeRounded(fill: Int, stroke: Int? = null, radiusDp: Float = 8f): GradientDrawable {
    val density = resources.displayMetrics.density
    return GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = radiusDp * density
      setColor(fill)
      if (stroke != null) {
        setStroke((1f * density).toInt().coerceAtLeast(1), stroke)
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    rules = KairoRulesStore.loadRules(this)
    bgColor = parseColorSafe(rules.themeBg, "#12120F")
    surfaceColor = parseColorSafe(rules.themeSurface, "#1C1C18")
    surfaceElevatedColor = parseColorSafe(rules.themeSurfaceElevated, "#262621")
    borderColor = parseColorSafe(rules.themeBorder, "#34342D")
    textColor = parseColorSafe(rules.themeText, "#F5F3EE")
    textSecondaryColor = parseColorSafe(rules.themeTextSecondary, "#AAA69C")
    accentColor = parseColorSafe(rules.themeAccent, "#F05A36")
    accentTextColor = parseColorSafe(rules.themeAccentText, "#140906")

    window.statusBarColor = bgColor
    window.navigationBarColor = bgColor

    activeSite = intent.getStringExtra("initialSite") ?: "youtube"
    injectedScript = intent.getStringExtra("injectedScript") ?: ""
    youtubeStartUrl = intent.getStringExtra("youtubeUrl") ?: "https://m.youtube.com/"
    instagramStartUrl = intent.getStringExtra("instagramUrl") ?: "https://www.instagram.com/"
    redditStartUrl = intent.getStringExtra("redditUrl") ?: "https://www.reddit.com/"
    xStartUrl = intent.getStringExtra("xUrl") ?: "https://x.com/home"

    rootFrame = FrameLayout(this).apply {
      setBackgroundColor(bgColor)
      fitsSystemWindows = true
    }

    val mainColumn = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }

    // Header chrome (hidden in full-screen mode)
    chromeContainer = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(bgColor)
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    }

    // 1. Top toolbar
    val topBar = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(12), dp(8), dp(12), dp(8))
    }

    val backBtn = makeIconButton("←") {
      if (webView.canGoBack()) webView.goBack()
    }

    val titleCol = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(10), 0, dp(8), 0)
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val titleTxt = TextView(this).apply {
      text = "Focus browser"
      textSize = 15.5f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(textColor)
      maxLines = 1
    }
    val subTxt = TextView(this).apply {
      text = buildActiveFiltersLabel()
      textSize = 12f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(accentColor)
      maxLines = 1
    }
    titleCol.addView(titleTxt)
    titleCol.addView(subTxt)

    val reloadBtn = makeIconButton("↻") { webView.reload() }
    val fsBtn = makeIconButton("⛶") { setFullscreenMode(true) }
    val closeBtn = makeIconButton("✕") { finish() }

    topBar.addView(backBtn)
    topBar.addView(titleCol)
    topBar.addView(reloadBtn)
    topBar.addView(fsBtn)
    topBar.addView(closeBtn)

    // 2. Site switcher strip
    val siteScroll = HorizontalScrollView(this).apply {
      isHorizontalScrollBarEnabled = false
      setPadding(dp(12), dp(4), dp(12), dp(8))
    }
    val siteRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    listOf(
      "youtube" to "YouTube",
      "instagram" to "Instagram",
      "reddit" to "Reddit",
      "x" to "X"
    ).forEach { (id, label) ->
      val chip = TextView(this).apply {
        text = label
        textSize = 13.5f
        typeface = Typeface.DEFAULT_BOLD
        setPadding(dp(14), dp(8), dp(14), dp(8))
        layoutParams = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.WRAP_CONTENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
          rightMargin = dp(8)
        }
        setOnClickListener { switchSite(id) }
      }
      siteButtons[id] = chip
      siteRow.addView(chip)
    }
    siteScroll.addView(siteRow)

    // 3. Built-in Search / URL bar
    val searchRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = makeRounded(surfaceColor, borderColor, radiusDp = 10f)
      setPadding(dp(12), dp(2), dp(6), dp(2))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        leftMargin = dp(12)
        rightMargin = dp(12)
        bottomMargin = dp(8)
      }
    }

    searchInput = EditText(this).apply {
      hint = "Search videos, accounts, or URL…"
      setHintTextColor(textSecondaryColor)
      setTextColor(textColor)
      textSize = 14f
      isSingleLine = true
      background = null
      imeOptions = EditorInfo.IME_ACTION_SEARCH
      setPadding(0, dp(8), dp(8), dp(8))
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
      setOnEditorActionListener { _, actionId, event ->
        if (actionId == EditorInfo.IME_ACTION_SEARCH ||
          actionId == EditorInfo.IME_ACTION_GO ||
          (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
        ) {
          submitSearch()
          true
        } else {
          false
        }
      }
    }
    val goBtn = TextView(this).apply {
      text = "Go"
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(accentTextColor)
      background = makeRounded(accentColor, null, radiusDp = 7f)
      setPadding(dp(12), dp(6), dp(12), dp(6))
      setOnClickListener { submitSearch() }
    }
    searchRow.addView(searchInput)
    searchRow.addView(goBtn)

    val divider = View(this).apply {
      setBackgroundColor(borderColor)
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1))
    }

    chromeContainer.addView(topBar)
    chromeContainer.addView(siteScroll)
    chromeContainer.addView(searchRow)
    chromeContainer.addView(divider)

    // Shield notice toast bar
    noticeBanner = TextView(this).apply {
      visibility = View.GONE
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(accentColor)
      setBackgroundColor(withAlpha(accentColor, 0.16f))
      setPadding(dp(14), dp(8), dp(14), dp(8))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    }

    // Thin horizontal loading progress bar
    progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
      max = 100
      progress = 0
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(3)
      )
    }

    // Real native Android WebView
    webView = WebView(this).apply {
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        0,
        1f
      )
      setBackgroundColor(bgColor)
    }
    configureWebView(webView)

    mainColumn.addView(chromeContainer)
    mainColumn.addView(noticeBanner)
    mainColumn.addView(progressBar)
    mainColumn.addView(webView)

    // Floating Exit Fullscreen pill
    exitFsButton = TextView(this).apply {
      text = "✕  Exit full screen"
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.parseColor("#F5F3EE"))
      background = makeRounded(Color.argb(220, 18, 18, 15), borderColor, radiusDp = 12f)
      setPadding(dp(14), dp(9), dp(14), dp(9))
      visibility = View.GONE
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.WRAP_CONTENT,
        FrameLayout.LayoutParams.WRAP_CONTENT,
        Gravity.TOP or Gravity.END
      ).apply {
        topMargin = dp(16)
        rightMargin = dp(16)
      }
      setOnClickListener { setFullscreenMode(false) }
    }

    // Fullscreen HTML5 video container
    customVideoContainer = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
      visibility = View.GONE
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }

    rootFrame.addView(mainColumn)
    rootFrame.addView(exitFsButton)
    rootFrame.addView(customVideoContainer)
    setContentView(rootFrame)

    updateSiteChips()
    webView.loadUrl(startUrlForSite(activeSite))
  }

  private fun makeIconButton(symbol: String, onClick: () -> Unit): TextView {
    return TextView(this).apply {
      text = symbol
      textSize = 16f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setTextColor(textColor)
      background = makeRounded(surfaceColor, borderColor, radiusDp = 8f)
      layoutParams = LinearLayout.LayoutParams(dp(40), dp(40)).apply {
        leftMargin = dp(4)
      }
      setOnClickListener { onClick() }
    }
  }

  private fun buildActiveFiltersLabel(): String {
    val parts = mutableListOf<String>()
    if (rules.blockYoutubeShorts || rules.youtubeStudyModeEnabled) parts.add("Shorts off")
    if (rules.blockInstagramReels) parts.add("Reels off")
    if (rules.youtubeStudyModeEnabled) parts.add("Study mode")
    return if (parts.isNotEmpty()) parts.joinToString(" · ") else "Shield ready"
  }

  private fun startUrlForSite(siteId: String): String {
    return when (siteId) {
      "instagram" -> instagramStartUrl
      "reddit" -> redditStartUrl
      "x" -> xStartUrl
      else -> youtubeStartUrl
    }
  }

  private fun switchSite(siteId: String) {
    activeSite = siteId
    searchInput.setText("")
    updateSiteChips()
    webView.loadUrl(startUrlForSite(siteId))
  }

  private fun updateSiteChips() {
    for ((id, chip) in siteButtons) {
      val selected = id == activeSite
      chip.setTextColor(if (selected) accentColor else textSecondaryColor)
      chip.background = makeRounded(
        fill = if (selected) withAlpha(accentColor, 0.16f) else surfaceElevatedColor,
        stroke = if (selected) accentColor else borderColor,
        radiusDp = 8f
      )
    }
  }

  private fun submitSearch() {
    val q = searchInput.text.toString().trim()
    if (q.isEmpty()) return
    val encoded = URLEncoder.encode(q, "UTF-8")
    val url = if (q.startsWith("http://", true) || q.startsWith("https://", true)) {
      q
    } else {
      when (activeSite) {
        "instagram" -> "https://www.instagram.com/${q.removePrefix("@")}/"
        "reddit" -> if (q.lowercase().startsWith("r/")) "https://www.reddit.com/$q/" else "https://www.reddit.com/search/?q=$encoded"
        "x" -> "https://x.com/search?q=$encoded"
        else -> "https://m.youtube.com/results?search_query=$encoded"
      }
    }
    webView.loadUrl(url)
  }

  private fun showNotice(msg: String) {
    runOnUiThread {
      noticeBanner.text = msg
      noticeBanner.visibility = View.VISIBLE
      noticeBanner.removeCallbacks(hideNoticeRunnable)
      noticeBanner.postDelayed(hideNoticeRunnable, 3000L)
    }
  }

  private val hideNoticeRunnable = Runnable {
    noticeBanner.visibility = View.GONE
  }

  private fun setFullscreenMode(enabled: Boolean) {
    isFullscreen = enabled
    chromeContainer.visibility = if (enabled) View.GONE else View.VISIBLE
    exitFsButton.visibility = if (enabled) View.VISIBLE else View.GONE
    rootFrame.fitsSystemWindows = !enabled

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val controller = window.insetsController
      if (enabled) {
        controller?.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
        controller?.systemBarsBehavior =
          WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      } else {
        controller?.show(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
      }
    } else {
      @Suppress("DEPRECATION")
      window.decorView.systemUiVisibility = if (enabled) {
        View.SYSTEM_UI_FLAG_FULLSCREEN or
          View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
          View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
      } else {
        View.SYSTEM_UI_FLAG_VISIBLE
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun configureWebView(wv: WebView) {
    val settings = wv.settings
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    settings.databaseEnabled = true
    settings.mediaPlaybackRequiresUserGesture = false
    settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
    settings.useWideViewPort = true
    settings.loadWithOverviewMode = true
    settings.setSupportZoom(true)
    settings.builtInZoomControls = true
    settings.displayZoomControls = false
    // Strip "; wv" token so Google/YouTube/Instagram treat this like standard mobile Chrome
    settings.userAgentString = settings.userAgentString.replace("; wv)", ")")

    val cookieManager = CookieManager.getInstance()
    cookieManager.setAcceptCookie(true)
    cookieManager.setAcceptThirdPartyCookies(wv, true)

    wv.addJavascriptInterface(KairoJsBridge(), "ReactNativeWebView")

    wv.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val uri = request?.url ?: return false
        val scheme = uri.scheme?.lowercase() ?: ""
        if (scheme != "http" && scheme != "https") {
          // Block intent:// / vnd.youtube:// redirects that try to bounce out to native apps
          return true
        }
        val host = uri.host?.lowercase() ?: ""
        val path = uri.path?.lowercase() ?: ""

        if (host.contains("youtube.com") && (rules.blockYoutubeShorts || rules.youtubeStudyModeEnabled) && path.startsWith("/shorts")) {
          KairoRulesStore.incrementShortsBlocked(this@KairoFocusBrowserActivity)
          showNotice("Shielded: YouTube Shorts")
          view?.loadUrl(youtubeStartUrl)
          return true
        }
        if (host.contains("instagram.com") && rules.blockInstagramReels && (path.startsWith("/reels") || path.startsWith("/reel/") || path.startsWith("/explore"))) {
          KairoRulesStore.incrementShortsBlocked(this@KairoFocusBrowserActivity)
          showNotice("Shielded: Instagram Reels")
          view?.loadUrl("https://www.instagram.com/")
          return true
        }
        if (host.contains("reddit.com") && rules.blockRedditFeed && (path.startsWith("/r/popular") || path.startsWith("/r/all"))) {
          KairoRulesStore.incrementShortsBlocked(this@KairoFocusBrowserActivity)
          showNotice("Shielded: Reddit Feed")
          view?.loadUrl(redditStartUrl)
          return true
        }
        return false
      }

      override fun onPageCommitVisible(view: WebView?, url: String?) {
        super.onPageCommitVisible(view, url)
        if (injectedScript.isNotBlank()) {
          view?.evaluateJavascript(injectedScript, null)
        }
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        progressBar.visibility = View.GONE
        if (injectedScript.isNotBlank()) {
          view?.evaluateJavascript(injectedScript, null)
        }
      }

      override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?
      ) {
        super.onReceivedError(view, request, error)
        if (request?.isForMainFrame == true) {
          progressBar.visibility = View.GONE
          val desc = error?.description?.toString()?.takeIf { it.isNotBlank() }
            ?: "Check your internet connection"
          showNotice("Load error: $desc")
        }
      }
    }

    wv.webChromeClient = object : WebChromeClient() {
      override fun onProgressChanged(view: WebView?, newProgress: Int) {
        if (newProgress >= 95) {
          progressBar.visibility = View.GONE
        } else {
          progressBar.visibility = View.VISIBLE
          progressBar.progress = newProgress
        }
      }

      override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
        if (customVideoView != null) {
          callback?.onCustomViewHidden()
          return
        }
        customVideoView = view
        customViewCallback = callback
        customVideoContainer.removeAllViews()
        customVideoContainer.addView(
          view,
          FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
          )
        )
        customVideoContainer.visibility = View.VISIBLE
        setFullscreenMode(true)
      }

      override fun onHideCustomView() {
        hideCustomVideo()
      }
    }
  }

  private fun hideCustomVideo() {
    customVideoContainer.removeAllViews()
    customVideoContainer.visibility = View.GONE
    customVideoView = null
    customViewCallback?.onCustomViewHidden()
    customViewCallback = null
    setFullscreenMode(false)
  }

  private inner class KairoJsBridge {
    @JavascriptInterface
    fun postMessage(raw: String) {
      try {
        val obj = org.json.JSONObject(raw)
        if (obj.optString("type") == "kairo_blocked") {
          KairoRulesStore.incrementShortsBlocked(this@KairoFocusBrowserActivity)
          val reason = obj.optString("reason", "Distraction")
          showNotice("Shielded: $reason")
        }
      } catch (_: Exception) {
      }
    }
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {
    if (customVideoView != null) {
      hideCustomVideo()
      return
    }
    if (isFullscreen) {
      setFullscreenMode(false)
      return
    }
    if (webView.canGoBack()) {
      webView.goBack()
      return
    }
    super.onBackPressed()
  }

  override fun onDestroy() {
    try {
      webView.stopLoading()
      webView.destroy()
    } catch (_: Exception) {
    }
    super.onDestroy()
  }
}
