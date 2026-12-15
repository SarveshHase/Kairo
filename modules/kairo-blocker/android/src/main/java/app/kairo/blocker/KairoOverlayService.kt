package app.kairo.blocker

import android.animation.ValueAnimator
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Build
import android.os.CountDownTimer
import android.os.IBinder
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Calm, Regain-inspired full-screen Kairo system overlay for Hard Shielding,
 * YouTube Study Mode, Strict Lock, and Mindful Pause.
 *
 * Features:
 * - Deep twilight gradient backdrop + frosted dark glass card
 * - Animated breathing halo & custom-drawn friendly Kairo focus guardian emblem
 * - Blocked app's real icon & friendly name via PackageManager
 * - Daily distractions-blocked stat chip & calm non-judgmental micro-copy
 * - Gradient pill CTA buttons with 5-minute temporary pass handshake for Mindful Pause
 */
class KairoOverlayService : Service() {
  private var windowManager: WindowManager? = null
  private var overlayView: View? = null
  private var timer: CountDownTimer? = null
  private var guardianView: KairoGuardianView? = null
  private var mediaPlayer: MediaPlayer? = null
  private var currentTargetPkg: String? = null
  private var currentIsHardBlock: Boolean = false

  private val calmQuotes = listOf(
    "A 5-second pause beats a 45-minute scroll.",
    "Protect your attention — future you will thank you.",
    "Stay present in your Kairos.",
    "Small moments of discipline build extraordinary focus.",
    "You didn't miss anything important. Keep going."
  )

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val targetPkg = intent?.getStringExtra("targetPackage") ?: "App"
    val isHardBlock = intent?.getBooleanExtra("isHardBlock", false) ?: false
    val pauseSeconds = intent?.getIntExtra("pauseSeconds", 10) ?: 10
    val message = intent?.getStringExtra("message")
      ?: "Take a slow breath. Is opening this worth your Kairos?"
    val rules = KairoRulesStore.loadRules(this)
    val soundEnabled = intent?.getBooleanExtra("blockSoundEnabled", rules.blockSoundEnabled) ?: rules.blockSoundEnabled
    val soundId = intent?.getStringExtra("blockSoundId") ?: rules.blockSoundId
    val soundLoop = intent?.getBooleanExtra("blockSoundLoop", rules.blockSoundLoop) ?: rules.blockSoundLoop

    // CRITICAL: If the same block overlay is ALREADY displayed, do NOT tear it down or restart audio!
    // Keep the overlay & looping MediaPlayer playing continuously until the user presses "Return to Focus".
    if (overlayView != null && currentIsHardBlock == isHardBlock && currentTargetPkg == targetPkg) {
      if (isHardBlock && soundEnabled && soundId != "none" && mediaPlayer == null) {
        startBlockAlertAudio(soundId, soundLoop)
      }
      return START_NOT_STICKY
    }

    removeOverlay()
    currentTargetPkg = targetPkg
    currentIsHardBlock = isHardBlock
    showOverlay(targetPkg, isHardBlock, pauseSeconds, message)
    if (isHardBlock && soundEnabled && soundId != "none") {
      startBlockAlertAudio(soundId, soundLoop)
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

  private fun startBlockAlertAudio(soundId: String, loop: Boolean) {
    stopBlockAlertAudio()
    val rawName = mapSoundIdToRawName(soundId) ?: return
    val resId = resources.getIdentifier(rawName, "raw", packageName)
    if (resId == 0) return

    try {
      // MediaPlayer.create handles raw resources cleanly across all Android OEMs & APK compression modes
      val player = MediaPlayer.create(this, resId) ?: return
      player.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build()
      )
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

  private fun makeRoundedDrawable(
    fillHex: String,
    strokeHex: String? = null,
    radiusDp: Float = 16f
  ): GradientDrawable {
    val density = resources.displayMetrics.density
    return GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = radiusDp * density
      setColor(Color.parseColor(fillHex))
      if (strokeHex != null) {
        setStroke((1.1f * density).toInt(), Color.parseColor(strokeHex))
      }
    }
  }

  private fun makeGradientButtonDrawable(
    startHex: String,
    endHex: String,
    radiusDp: Float = 18f
  ): GradientDrawable {
    val density = resources.displayMetrics.density
    return GradientDrawable(
      GradientDrawable.Orientation.LEFT_RIGHT,
      intArrayOf(Color.parseColor(startHex), Color.parseColor(endHex))
    ).apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = radiusDp * density
    }
  }

  private fun showOverlay(
    targetPkg: String,
    isHardBlock: Boolean,
    pauseSeconds: Int,
    message: String
  ) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    val appLabel = resolveAppLabel(targetPkg)
    val appIcon = resolveAppIcon(targetPkg)
    val blockedCount = KairoRulesStore.getShortsBlockedCount(this)
    val quoteIdx = ((System.currentTimeMillis() / 60_000L) % calmQuotes.size.toLong()).toInt()
    val quote = calmQuotes[if (quoteIdx in calmQuotes.indices) quoteIdx else 0]

    val isYoutubeStudyBlock =
      isHardBlock && targetPkg == "com.google.android.youtube" && message.contains("Study Mode", ignoreCase = true)
    val isStrictBlock = isHardBlock && message.contains("Strict Mode", ignoreCase = true)

    val accentStart = when {
      isStrictBlock -> "#EF4444"
      isYoutubeStudyBlock -> "#10B981"
      isHardBlock -> "#7C6CFF"
      else -> "#38BDF8"
    }
    val accentEnd = when {
      isStrictBlock -> "#DC2626"
      isYoutubeStudyBlock -> "#059669"
      isHardBlock -> "#5B4FE9"
      else -> "#6366F1"
    }
    val badgeBg = when {
      isStrictBlock -> "#2A1217"
      isYoutubeStudyBlock -> "#0E2920"
      isHardBlock -> "#1E1938"
      else -> "#102336"
    }

    // Full-screen twilight gradient backdrop
    val rootBackdrop = FrameLayout(this).apply {
      background = GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(
          Color.parseColor("#FA0E1326"),
          Color.parseColor("#FA080B14"),
          Color.parseColor("#FA05060A")
        )
      )
      setPadding(dp(22), dp(42), dp(22), dp(36))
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

    // 1. Top status pill
    val badgeText = when {
      isStrictBlock -> "●  STRICT LOCK ACTIVE"
      isYoutubeStudyBlock -> "●  YOUTUBE STUDY MODE"
      isHardBlock -> "●  KAIRO FOCUS SHIELD"
      else -> "●  MINDFUL PAUSE"
    }
    val badgePill = TextView(this).apply {
      text = badgeText
      textSize = 11.5f
      typeface = Typeface.DEFAULT_BOLD
      letterSpacing = 0.14f
      setTextColor(Color.parseColor(accentStart))
      background = makeRoundedDrawable(badgeBg, accentStart, radiusDp = 999f)
      setPadding(dp(16), dp(7), dp(16), dp(7))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(20)
      }
    }

    // 2. Animated Breathing Halo + Friendly Kairo Guardian Mascot
    val guardian = KairoGuardianView(this, Color.parseColor(accentStart), isHardBlock).apply {
      layoutParams = LinearLayout.LayoutParams(dp(156), dp(156)).apply {
        bottomMargin = dp(18)
      }
    }
    guardianView = guardian

    // 3. Frosted Dark Glass Card
    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = makeRoundedDrawable("#121726", "#252F4B", radiusDp = 28f)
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
        background = makeRoundedDrawable("#1B2236", "#2D3858", radiusDp = 12f)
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
        isStrictBlock -> "Stay Strong"
        isYoutubeStudyBlock -> "Keep Studying"
        isHardBlock -> "$appLabel is paused"
        else -> "Pause before $appLabel"
      }
      textSize = 23f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.parseColor("#F4F7FC"))
      gravity = Gravity.CENTER
    }
    appHeaderRow.addView(headline)

    val reasonText = TextView(this).apply {
      text = message
      textSize = 14.5f
      setLineSpacing(dp(3).toFloat(), 1.0f)
      setTextColor(Color.parseColor("#A8B3C7"))
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(16)
      }
    }

    // Mindful breath prompt OR daily shielded count pill
    val insightPill = TextView(this).apply {
      text = if (!isHardBlock) {
        "Breathe in slowly... hold... exhale"
      } else if (blockedCount > 0) {
        "$blockedCount distractions dodged today  •  $quote"
      } else {
        quote
      }
      textSize = 12.5f
      setTextColor(Color.parseColor("#CBD5E1"))
      gravity = Gravity.CENTER
      background = makeRoundedDrawable("#192033", "#28324F", radiusDp = 14f)
      setPadding(dp(14), dp(10), dp(14), dp(10))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(22)
      }
    }

    // Primary Action Button
    val primaryBtn = Button(this).apply {
      text = if (isYoutubeStudyBlock) "Search Study Videos on YouTube" else "Return to Focus"
      isAllCaps = false
      textSize = 15.5f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.WHITE)
      background = makeGradientButtonDrawable(accentStart, accentEnd, radiusDp = 16f)
      setPadding(dp(24), dp(15), dp(24), dp(15))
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
    card.addView(insightPill)
    card.addView(primaryBtn)

    if (isYoutubeStudyBlock) {
      val exitYtBtn = Button(this).apply {
        text = "Exit YouTube & Return Home"
        isAllCaps = false
        textSize = 14f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(Color.parseColor("#A8B3C7"))
        background = makeRoundedDrawable("#181F31", "#2B3554", radiusDp = 16f)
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
        textSize = 14f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(Color.parseColor("#8894AC"))
        background = makeRoundedDrawable("#181F31", "#2B3554", radiusDp = 16f)
        setPadding(dp(20), dp(13), dp(20), dp(13))
        text = "Take a breath... ${safeSeconds}s"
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
          continueBtn.text = "Take a breath... ${remaining}s"
          insightPill.text = if (remaining % 6 >= 3) {
            "Inhale slowly through your nose..."
          } else {
            "Exhale gently and check your intention..."
          }
        }

        override fun onFinish() {
          continueBtn.isEnabled = true
          continueBtn.setTextColor(Color.WHITE)
          continueBtn.text = "Continue to $appLabel (5m pass)"
          insightPill.text = "Mindful pause complete — choose intentionally."
        }
      }.start()
    }

    // Subtle footer branding
    val footer = TextView(this).apply {
      text = "Kairo  •  Your attention belongs to you"
      textSize = 11.5f
      setTextColor(Color.parseColor("#5C6780"))
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dp(20)
      }
    }

    contentColumn.addView(badgePill)
    contentColumn.addView(guardian)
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
    guardianView?.stopAnimation()
    guardianView = null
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
 * Custom Canvas-drawn friendly Kairo Focus Companion ("Kai") with a calm pulsing breathing halo.
 */
private class KairoGuardianView(
  context: Context,
  private val accentColor: Int,
  private val isShieldMode: Boolean
) : View(context) {

  private var pulse = 0f
  private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
    duration = 3200L
    repeatMode = ValueAnimator.REVERSE
    repeatCount = ValueAnimator.INFINITE
    interpolator = AccelerateDecelerateInterpolator()
    addUpdateListener {
      pulse = it.animatedValue as Float
      invalidate()
    }
  }

  private val haloPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.WHITE
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val blushPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.argb(65, 255, 160, 195)
    style = Paint.Style.FILL
  }
  private val sparklePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.argb(210, 255, 255, 255)
    style = Paint.Style.FILL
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
    val baseR = minOf(width, height) * 0.28f

    // 1. Soft breathing outer halos
    haloPaint.color = accentColor
    haloPaint.alpha = (28 + (pulse * 22).toInt())
    canvas.drawCircle(cx, cy, baseR * (1.55f + pulse * 0.18f), haloPaint)

    haloPaint.alpha = (46 + (pulse * 26).toInt())
    canvas.drawCircle(cx, cy, baseR * (1.26f + pulse * 0.10f), haloPaint)

    // 2. Main friendly companion orb (vertical gradient)
    val darker = Color.rgb(
      (Color.red(accentColor) * 0.62f).toInt(),
      (Color.green(accentColor) * 0.62f).toInt(),
      (Color.blue(accentColor) * 0.78f).toInt()
    )
    bodyPaint.shader = LinearGradient(
      cx, cy - baseR, cx, cy + baseR,
      accentColor, darker, Shader.TileMode.CLAMP
    )
    canvas.drawCircle(cx, cy, baseR, bodyPaint)

    // 3. Calm closed/smiling crescent eyes & warm expression
    facePaint.strokeWidth = baseR * 0.085f
    val eyeOffsetX = baseR * 0.30f
    val eyeY = cy - baseR * 0.06f
    val eyeR = baseR * 0.14f

    if (isShieldMode) {
      // Friendly calm attentive eyes (soft rounded dots + warm smile)
      sparklePaint.color = Color.WHITE
      canvas.drawCircle(cx - eyeOffsetX, eyeY, eyeR * 0.65f, sparklePaint)
      canvas.drawCircle(cx + eyeOffsetX, eyeY, eyeR * 0.65f, sparklePaint)
    } else {
      // Peaceful happy closed-eye arcs for Mindful Pause
      val leftEye = RectF(cx - eyeOffsetX - eyeR, eyeY - eyeR * 0.5f, cx - eyeOffsetX + eyeR, eyeY + eyeR * 0.9f)
      val rightEye = RectF(cx + eyeOffsetX - eyeR, eyeY - eyeR * 0.5f, cx + eyeOffsetX + eyeR, eyeY + eyeR * 0.9f)
      canvas.drawArc(leftEye, 200f, 140f, false, facePaint)
      canvas.drawArc(rightEye, 200f, 140f, false, facePaint)
    }

    // Soft cheek blushes
    canvas.drawCircle(cx - baseR * 0.44f, cy + baseR * 0.14f, baseR * 0.11f, blushPaint)
    canvas.drawCircle(cx + baseR * 0.44f, cy + baseR * 0.14f, baseR * 0.11f, blushPaint)

    // Gentle calm smile
    val smileRect = RectF(cx - baseR * 0.19f, cy + baseR * 0.04f, cx + baseR * 0.19f, cy + baseR * 0.30f)
    canvas.drawArc(smileRect, 20f, 140f, false, facePaint)

    // Tiny floating 4-point star sparkle top-right
    val sx = cx + baseR * 0.95f
    val sy = cy - baseR * (0.85f + pulse * 0.08f)
    val sr = baseR * 0.16f
    val star = Path().apply {
      moveTo(sx, sy - sr)
      quadTo(sx, sy, sx + sr, sy)
      quadTo(sx, sy, sx, sy + sr)
      quadTo(sx, sy, sx - sr, sy)
      quadTo(sx, sy, sx, sy - sr)
      close()
    }
    sparklePaint.color = Color.argb((170 + pulse * 85).toInt(), 255, 255, 255)
    canvas.drawPath(star, sparklePaint)
  }
}
