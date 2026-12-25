package app.kairo.blocker

import android.animation.ValueAnimator
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.CountDownTimer
import android.os.IBinder
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Full-screen Kairo system overlay for Hard Shielding, YouTube Study Mode,
 * Strict Lock, and Mindful Pause.
 *
 * Uses Kairo Deep palette (#0B101A navy ground, #121926 slate surface, #243046 hairlines,
 * #18C4A8 signature teal, #22B8E6 cyan pause accent, #F0A030 hourglass amber, #F26464 strict red)
 * with zero violet/lavender and solid flat CTA buttons.
 */
class KairoOverlayService : Service() {
  private var windowManager: WindowManager? = null
  private var overlayView: View? = null
  private var timer: CountDownTimer? = null
  private var haloRingView: KairoBreathingRingView? = null
  private var mediaPlayer: MediaPlayer? = null
  private var currentTargetPkg: String? = null
  private var currentIsHardBlock: Boolean = false

  private val calmQuotes = listOf(
    "A 5-second pause beats a 45-minute scroll.",
    "Protect your attention — future you will thank you.",
    "Stay present in what matters right now.",
    "Small moments of restraint build real focus.",
    "You did not miss anything urgent. Keep going."
  )

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val targetPkg = intent?.getStringExtra("targetPackage") ?: "App"
    val isHardBlock = intent?.getBooleanExtra("isHardBlock", false) ?: false
    val pauseSeconds = intent?.getIntExtra("pauseSeconds", 10) ?: 10
    val message = intent?.getStringExtra("message")
      ?: "Take a slow breath. Is opening this worth your focus right now?"
    val rules = KairoRulesStore.loadRules(this)
    val soundEnabled =
      intent?.getBooleanExtra("blockSoundEnabled", rules.blockSoundEnabled) ?: rules.blockSoundEnabled
    val soundId = intent?.getStringExtra("blockSoundId") ?: rules.blockSoundId
    val soundLoop =
      intent?.getBooleanExtra("blockSoundLoop", rules.blockSoundLoop) ?: rules.blockSoundLoop
    val customSoundUri =
      intent?.getStringExtra("blockSoundCustomUri") ?: rules.blockSoundCustomUri

    // CRITICAL: If the same block overlay is ALREADY displayed, do NOT tear it down or restart audio.
    // Keep the overlay and looping MediaPlayer playing continuously until the user dismisses it.
    if (overlayView != null && currentIsHardBlock == isHardBlock && currentTargetPkg == targetPkg) {
      if (isHardBlock && soundEnabled && soundId != "none" && mediaPlayer == null) {
        startBlockAlertAudio(soundId, soundLoop, customSoundUri)
      }
      return START_NOT_STICKY
    }

    removeOverlay()
    currentTargetPkg = targetPkg
    currentIsHardBlock = isHardBlock
    showOverlay(targetPkg, isHardBlock, pauseSeconds, message, rules)
    if (isHardBlock && soundEnabled && soundId != "none") {
      startBlockAlertAudio(soundId, soundLoop, customSoundUri)
    }
    return START_NOT_STICKY
  }

  private fun mapSoundIdToRawName(soundId: String): String? {
    return when (soundId) {
      "roast" -> "kairo_sound_roast"
      "diwaliRoast" -> "kairo_sound_diwali_roast"
      "rain" -> "kairo_sound_rain"
      "brownNoise" -> "kairo_sound_brown_noise"
      "whiteNoise" -> "kairo_sound_white_noise"
      "forest" -> "kairo_sound_forest_wind"
      "binauralAlpha" -> "kairo_sound_binaural_alpha"
      else -> null
    }
  }

  private fun startBlockAlertAudio(soundId: String, loop: Boolean, customUri: String?) {
    stopBlockAlertAudio()

    try {
      val player = if (soundId == "custom" && !customUri.isNullOrBlank()) {
        MediaPlayer().apply {
          setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
              .build()
          )
          if (customUri.startsWith("content://")) {
            setDataSource(this@KairoOverlayService, Uri.parse(customUri))
          } else {
            val cleanPath = customUri.removePrefix("file://")
            setDataSource(cleanPath)
          }
          prepare()
        }
      } else {
        val rawName = mapSoundIdToRawName(soundId) ?: return
        val resId = resources.getIdentifier(rawName, "raw", packageName)
        if (resId == 0) return
        MediaPlayer.create(this, resId)?.apply {
          setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
              .build()
          )
        } ?: return
      }

      player.setVolume(1.0f, 1.0f)
      player.isLooping = loop
      // Fallback completion listener guarantees short 1-2s WAV/MP3 clips loop reliably on MIUI/OnePlus/Samsung
      player.setOnCompletionListener { mp ->
        if (loop && overlayView != null) {
          try {
            mp.seekTo(0)
            mp.start()
          } catch (_: Exception) {
          }
        }
      }
      player.start()
      mediaPlayer = player
    } catch (_: Exception) {
      stopBlockAlertAudio()
    }
  }

  private fun stopBlockAlertAudio() {
    mediaPlayer?.let { player ->
      try {
        if (player.isPlaying) player.stop()
      } catch (_: Exception) {
      }
      try {
        player.release()
      } catch (_: Exception) {
      }
    }
    mediaPlayer = null
  }

  private fun resolveAppLabel(pkg: String): String {
    return try {
      val info = packageManager.getApplicationInfo(pkg, 0)
      packageManager.getApplicationLabel(info).toString()
    } catch (_: Exception) {
      pkg
    }
  }

  private fun resolveAppIcon(pkg: String): Drawable? {
    return try {
      packageManager.getApplicationIcon(pkg)
    } catch (_: Exception) {
      null
    }
  }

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

  private fun makeRoundedColorDrawable(
    fillColor: Int,
    strokeColor: Int? = null,
    radiusDp: Float = 12f
  ): GradientDrawable {
    val density = resources.displayMetrics.density
    return GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = radiusDp * density
      setColor(fillColor)
      if (strokeColor != null) {
        setStroke((1.0f * density).toInt().coerceAtLeast(1), strokeColor)
      }
    }
  }

  private fun showOverlay(
    targetPkg: String,
    isHardBlock: Boolean,
    pauseSeconds: Int,
    message: String,
    rules: KairoNativeRules
  ) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    val appLabel = resolveAppLabel(targetPkg)
    val appIcon = resolveAppIcon(targetPkg)
    val blockedCount = KairoRulesStore.getShortsBlockedCount(this)
    val quoteIdx = ((System.currentTimeMillis() / 60_000L) % calmQuotes.size.toLong()).toInt()
    val quote = calmQuotes[if (quoteIdx in calmQuotes.indices) quoteIdx else 0]

    val isYoutubeStudyBlock =
      isHardBlock &&
        targetPkg == "com.google.android.youtube" &&
        message.contains("Study Mode", ignoreCase = true)
    val isStrictBlock = isHardBlock && message.contains("Strict Mode", ignoreCase = true)

    // Dynamically mirror the user's selected Kairo theme on the native Focus/Block screen
    val bgColor = parseColorSafe(rules.themeBg, "#12120F")
    val surfaceColor = parseColorSafe(rules.themeSurface, "#1C1C18")
    val surfaceElevatedColor = parseColorSafe(rules.themeSurfaceElevated, "#262621")
    val borderColor = parseColorSafe(rules.themeBorder, "#34342D")
    val textColor = parseColorSafe(rules.themeText, "#F5F3EE")
    val textSecondaryColor = parseColorSafe(rules.themeTextSecondary, "#AAA69C")
    val textMutedColor = parseColorSafe(rules.themeTextMuted, "#7B776E")
    val themeAccentColor = parseColorSafe(rules.themeAccent, "#F05A36")
    val themeAccentTextColor = parseColorSafe(rules.themeAccentText, "#140906")
    val themeSecondaryAccentColor = parseColorSafe(rules.themeSecondaryAccent, "#FF7D5C")
    val themeSuccessColor = parseColorSafe(rules.themeSuccess, "#34C77B")
    val themeDangerColor = parseColorSafe(rules.themeDanger, "#F25C54")

    val accentColor = when {
      isStrictBlock -> themeDangerColor
      isYoutubeStudyBlock -> themeSuccessColor
      isHardBlock -> themeAccentColor
      else -> themeSecondaryAccentColor
    }
    val primaryBtnTextColor = when {
      isStrictBlock -> Color.WHITE
      isYoutubeStudyBlock -> if (rules.themeIsDark) Color.parseColor("#041A12") else Color.WHITE
      else -> themeAccentTextColor
    }
    val badgeBgColor = withAlpha(accentColor, if (rules.themeIsDark) 0.16f else 0.12f)
    val badgeBorderColor = withAlpha(accentColor, 0.45f)

    // Opaque themed backdrop matching the active Kairo theme
    val rootBackdrop = FrameLayout(this).apply {
      setBackgroundColor(withAlpha(bgColor, 0.98f))
      setPadding(dp(20), dp(40), dp(20), dp(32))
    }

    // Centered vertical stack
    val contentColumn = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.WRAP_CONTENT,
        Gravity.CENTER
      )
    }

    // 1. Top status badge (sentence case, crisp 8dp radius)
    val badgeText = when {
      isStrictBlock -> "●  Strict lock active"
      isYoutubeStudyBlock -> "●  YouTube Study Mode"
      isHardBlock -> "●  Kairo Focus Shield"
      else -> "●  Mindful pause"
    }
    val badgePill = TextView(this).apply {
      text = badgeText
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(accentColor)
      background = makeRoundedColorDrawable(badgeBgColor, badgeBorderColor, radiusDp = 8f)
      setPadding(dp(14), dp(7), dp(14), dp(7))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(20)
      }
    }

    // 2. Real Kairo K-hourglass app mark inside a calm breathing halo ring
    val emblemContainer = FrameLayout(this).apply {
      layoutParams = LinearLayout.LayoutParams(dp(124), dp(124)).apply {
        bottomMargin = dp(20)
      }
    }
    val ringView = KairoBreathingRingView(this, accentColor).apply {
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }
    haloRingView = ringView

    val logoResId = resources.getIdentifier("kairo_overlay_logo", "drawable", packageName)
    val logoImg = ImageView(this).apply {
      if (logoResId != 0) {
        setImageResource(logoResId)
      } else {
        resolveAppIcon(packageName)?.let { setImageDrawable(it) }
      }
      scaleType = ImageView.ScaleType.CENTER_CROP
      outlineProvider = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
          outline.setRoundRect(0, 0, view.width, view.height, dp(18).toFloat())
        }
      }
      clipToOutline = true
      layoutParams = FrameLayout.LayoutParams(dp(74), dp(74), Gravity.CENTER)
    }
    emblemContainer.addView(ringView)
    emblemContainer.addView(logoImg)

    // 3. Themed card (16dp radius, 1px hairline border)
    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = makeRoundedColorDrawable(surfaceColor, borderColor, radiusDp = 16f)
      setPadding(dp(22), dp(24), dp(22), dp(22))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    }

    // App Icon + Title Row
    val appHeaderRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(10)
      }
    }

    if (appIcon != null && !isStrictBlock) {
      val iconWrap = FrameLayout(this).apply {
        background = makeRoundedColorDrawable(surfaceElevatedColor, borderColor, radiusDp = 10f)
        setPadding(dp(6), dp(6), dp(6), dp(6))
        layoutParams = LinearLayout.LayoutParams(dp(38), dp(38)).apply {
          rightMargin = dp(10)
        }
      }
      val iconImg = ImageView(this).apply {
        setImageDrawable(appIcon)
        scaleType = ImageView.ScaleType.FIT_CENTER
        layoutParams = FrameLayout.LayoutParams(
          FrameLayout.LayoutParams.MATCH_PARENT,
          FrameLayout.LayoutParams.MATCH_PARENT
        )
      }
      iconWrap.addView(iconImg)
      appHeaderRow.addView(iconWrap)
    }

    val headline = TextView(this).apply {
      text = when {
        isStrictBlock -> "Stay focused"
        isYoutubeStudyBlock -> "Keep studying"
        isHardBlock -> "$appLabel is paused"
        else -> "Pause before $appLabel"
      }
      textSize = 23f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(textColor)
      gravity = Gravity.CENTER
    }
    appHeaderRow.addView(headline)

    val reasonText = TextView(this).apply {
      text = message
      textSize = 14.5f
      setLineSpacing(dp(3).toFloat(), 1.0f)
      setTextColor(textSecondaryColor)
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(16)
      }
    }

    // Mindful breath prompt OR daily shielded count strip
    val insightStrip = TextView(this).apply {
      text = if (!isHardBlock) {
        "Inhale slowly through your nose"
      } else if (blockedCount > 0) {
        "$blockedCount distractions blocked today · $quote"
      } else {
        quote
      }
      textSize = 13f
      setLineSpacing(dp(2).toFloat(), 1.0f)
      setTextColor(textColor)
      gravity = Gravity.CENTER
      background = makeRoundedColorDrawable(surfaceElevatedColor, borderColor, radiusDp = 12f)
      setPadding(dp(14), dp(11), dp(14), dp(11))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(20)
      }
    }

    // Primary Action Button — solid flat themed accent surface (12dp radius, 50dp height)
    val primaryBtn = Button(this).apply {
      text = if (isYoutubeStudyBlock) "Search study videos on YouTube" else "Return to focus"
      isAllCaps = false
      textSize = 15.5f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(primaryBtnTextColor)
      background = makeRoundedColorDrawable(accentColor, null, radiusDp = 12f)
      minHeight = dp(50)
      setPadding(dp(20), dp(14), dp(20), dp(14))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(10)
      }
      setOnClickListener {
        removeOverlay()
        if (isYoutubeStudyBlock) {
          try {
            val ytSearch = Intent(Intent.ACTION_SEARCH).apply {
              setPackage("com.google.android.youtube")
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            startActivity(ytSearch)
          } catch (_: Exception) {
          }
        } else {
          val home = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          startActivity(home)
        }
        stopSelf()
      }
    }

    card.addView(appHeaderRow)
    card.addView(reasonText)
    card.addView(insightStrip)
    card.addView(primaryBtn)

    if (isYoutubeStudyBlock) {
      val exitYtBtn = Button(this).apply {
        text = "Exit YouTube"
        isAllCaps = false
        textSize = 14.5f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(textSecondaryColor)
        background = makeRoundedColorDrawable(surfaceElevatedColor, borderColor, radiusDp = 12f)
        minHeight = dp(48)
        setPadding(dp(20), dp(13), dp(20), dp(13))
        layoutParams = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        )
        setOnClickListener {
          removeOverlay()
          val home = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          startActivity(home)
          stopSelf()
        }
      }
      card.addView(exitYtBtn)
    }

    if (!isHardBlock) {
      val safeSeconds = maxOf(1, pauseSeconds)
      val continueBtn = Button(this).apply {
        isEnabled = false
        isAllCaps = false
        textSize = 14.5f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(textMutedColor)
        background = makeRoundedColorDrawable(surfaceElevatedColor, borderColor, radiusDp = 12f)
        minHeight = dp(48)
        setPadding(dp(20), dp(13), dp(20), dp(13))
        text = "Take a breath… ${safeSeconds}s"
        layoutParams = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        )
        setOnClickListener {
          KairoRulesStore.grantTemporaryPass(this@KairoOverlayService, targetPkg, 5 * 60 * 1000L)
          removeOverlay()
          stopSelf()
        }
      }
      card.addView(continueBtn)

      timer = object : CountDownTimer(safeSeconds * 1000L, 1000L) {
        override fun onTick(ms: Long) {
          val remaining = ((ms / 1000L) + 1).toInt()
          continueBtn.text = "Take a breath… ${remaining}s"
          insightStrip.text = if (remaining % 6 >= 3) {
            "Inhale slowly through your nose"
          } else {
            "Exhale gently and check your intention"
          }
        }

        override fun onFinish() {
          continueBtn.isEnabled = true
          continueBtn.setTextColor(textColor)
          continueBtn.text = "Continue to $appLabel (5m pass)"
          insightStrip.text = "Pause complete — choose intentionally."
        }
      }.start()
    }

    // Subtle footer branding
    val footer = TextView(this).apply {
      text = "Kairo · Your attention belongs to you"
      textSize = 13f
      setTextColor(textMutedColor)
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dp(20)
      }
    }

    contentColumn.addView(badgePill)
    contentColumn.addView(emblemContainer)
    contentColumn.addView(card)
    contentColumn.addView(footer)
    rootBackdrop.addView(contentColumn)

    val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      layoutType,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      PixelFormat.TRANSLUCENT
    )

    overlayView = rootBackdrop
    try {
      windowManager?.addView(rootBackdrop, params)
    } catch (_: Exception) {
      stopSelf()
    }
  }

  private fun removeOverlay() {
    stopBlockAlertAudio()
    currentTargetPkg = null
    currentIsHardBlock = false
    timer?.cancel()
    timer = null
    haloRingView?.stopAnimation()
    haloRingView = null
    overlayView?.let { view ->
      try {
        windowManager?.removeView(view)
      } catch (_: Exception) {
      }
    }
    overlayView = null
  }

  override fun onDestroy() {
    removeOverlay()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}

/**
 * Subtle breathing halo ring placed behind Kairo's real K-hourglass logo artwork.
 */
private class KairoBreathingRingView(
  context: Context,
  private val accentColor: Int
) : View(context) {

  private var pulse = 0f
  private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
    duration = 3600L
    repeatMode = ValueAnimator.REVERSE
    repeatCount = ValueAnimator.INFINITE
    interpolator = AccelerateDecelerateInterpolator()
    addUpdateListener {
      pulse = it.animatedValue as Float
      invalidate()
    }
  }

  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
  }
  private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    animator.start()
  }

  override fun onDetachedFromWindow() {
    animator.cancel()
    super.onDetachedFromWindow()
  }

  fun stopAnimation() {
    animator.cancel()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val cx = width / 2f
    val cy = height / 2f
    val baseR = minOf(width, height) * 0.36f

    // Soft pulsing outer glow
    fillPaint.color = accentColor
    fillPaint.alpha = (22 + (pulse * 22).toInt())
    canvas.drawCircle(cx, cy, baseR * (1.22f + pulse * 0.12f), fillPaint)

    // Crisp hairline accent ring around the logo
    ringPaint.color = accentColor
    ringPaint.alpha = (110 + (pulse * 80).toInt())
    ringPaint.strokeWidth = minOf(width, height) * 0.014f
    canvas.drawCircle(cx, cy, baseR * (1.06f + pulse * 0.04f), ringPaint)
  }
}
