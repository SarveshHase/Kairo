package app.kairo.blocker

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.CountDownTimer
import android.os.IBinder
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Displays a calm, full-screen Kairo system overlay for Mindful Pause or Hard App Shielding.
 * Resolves the human-readable app label via PackageManager and only grants a 5-minute
 * Mindful Pause pass if the user waits out the countdown and explicitly taps "Continue".
 */
class KairoOverlayService : Service() {
  private var windowManager: WindowManager? = null
  private var overlayView: LinearLayout? = null
  private var timer: CountDownTimer? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val targetPkg = intent?.getStringExtra("targetPackage") ?: "App"
    val isHardBlock = intent?.getBooleanExtra("isHardBlock", false) ?: false
    val pauseSeconds = intent?.getIntExtra("pauseSeconds", 10) ?: 10
    val message = intent?.getStringExtra("message")
      ?: "Take a slow breath. Is opening this worth your Kairos?"

    removeOverlay()
    showOverlay(targetPkg, isHardBlock, pauseSeconds, message)
    return START_NOT_STICKY
  }

  private fun resolveAppLabel(pkg: String): String {
    return try {
      val info = packageManager.getApplicationInfo(pkg, 0)
      packageManager.getApplicationLabel(info).toString()
    } catch (_: Exception) {
      pkg
    }
  }

  private fun makeRoundedDrawable(fillHex: String, strokeHex: String? = null, radiusDp: Float = 14f): GradientDrawable {
    val density = resources.displayMetrics.density
    return GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = radiusDp * density
      setColor(Color.parseColor(fillHex))
      if (strokeHex != null) {
        setStroke((1.2f * density).toInt(), Color.parseColor(strokeHex))
      }
    }
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  private fun showOverlay(
    targetPkg: String,
    isHardBlock: Boolean,
    pauseSeconds: Int,
    message: String
  ) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    val appLabel = resolveAppLabel(targetPkg)

    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#FA06080D"))
      setPadding(dp(28), dp(48), dp(28), dp(48))
    }

    val badge = TextView(this).apply {
      text = if (isHardBlock) "KAIRO SHIELD ACTIVE" else "KAIRO MINDFUL PAUSE"
      textSize = 12f
      typeface = Typeface.DEFAULT_BOLD
      letterSpacing = 0.14f
      setTextColor(Color.parseColor("#7C6CFF"))
      gravity = Gravity.CENTER
    }

    val title = TextView(this).apply {
      text = if (isHardBlock) "$appLabel is shielded" else "Opening $appLabel"
      textSize = 27f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.parseColor("#F4F7FC"))
      gravity = Gravity.CENTER
      setPadding(0, dp(14), 0, dp(10))
    }

    val subtitle = TextView(this).apply {
      text = message
      textSize = 15f
      setTextColor(Color.parseColor("#A8B3C7"))
      gravity = Gravity.CENTER
      setPadding(dp(12), 0, dp(12), dp(36))
    }

    val primaryBtn = Button(this).apply {
      text = "Return to Focus"
      isAllCaps = false
      textSize = 15f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.WHITE)
      background = makeRoundedDrawable("#7C6CFF")
      setPadding(dp(24), dp(14), dp(24), dp(14))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(12)
      }
      setOnClickListener {
        val home = Intent(Intent.ACTION_MAIN).apply {
          addCategory(Intent.CATEGORY_HOME)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(home)
        removeOverlay()
        stopSelf()
      }
    }

    val isYoutubeStudyBlock =
      isHardBlock && targetPkg == "com.google.android.youtube" && message.contains("Study Mode", ignoreCase = true)

    container.addView(badge)
    container.addView(title)
    container.addView(subtitle)

    if (isYoutubeStudyBlock) {
      // Primary CTA for YouTube Study Mode: jump straight back into YouTube Search!
      val searchYtBtn = Button(this).apply {
        text = "Search Study Videos on YouTube"
        isAllCaps = false
        textSize = 15f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(Color.WHITE)
        background = makeRoundedDrawable("#7C6CFF")
        setPadding(dp(24), dp(14), dp(24), dp(14))
        layoutParams = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
          bottomMargin = dp(12)
        }
        setOnClickListener {
          removeOverlay()
          try {
            val ytSearch = Intent(Intent.ACTION_SEARCH).apply {
              setPackage("com.google.android.youtube")
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            startActivity(ytSearch)
          } catch (_: Exception) {
          }
          stopSelf()
        }
      }
      primaryBtn.text = "Exit YouTube"
      primaryBtn.background = makeRoundedDrawable("#161B26", "#232A38")
      primaryBtn.setTextColor(Color.parseColor("#A8B3C7"))
      container.addView(searchYtBtn)
      container.addView(primaryBtn)
    } else {
      container.addView(primaryBtn)
    }

    if (!isHardBlock) {
      val safeSeconds = maxOf(1, pauseSeconds)
      val continueBtn = Button(this).apply {
        isEnabled = false
        isAllCaps = false
        textSize = 14f
        setTextColor(Color.parseColor("#A8B3C7"))
        background = makeRoundedDrawable("#161B26", "#232A38")
        setPadding(dp(20), dp(14), dp(20), dp(14))
        text = "Wait ${safeSeconds}s to continue..."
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
      container.addView(continueBtn)

      timer = object : CountDownTimer(safeSeconds * 1000L, 1000L) {
        override fun onTick(ms: Long) {
          val remaining = (ms / 1000L) + 1
          continueBtn.text = "Wait ${remaining}s to continue..."
        }

        override fun onFinish() {
          continueBtn.isEnabled = true
          continueBtn.setTextColor(Color.WHITE)
          continueBtn.text = "Continue to $appLabel (5m pass)"
        }
      }.start()
    }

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

    overlayView = container
    try {
      windowManager?.addView(container, params)
    } catch (_: Exception) {
      stopSelf()
    }
  }

  private fun removeOverlay() {
    timer?.cancel()
    timer = null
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
