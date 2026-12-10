package app.kairo.blocker

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.os.CountDownTimer
import android.os.IBinder
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Displays a calm, full-screen system overlay for Mindful Pause or Hard App Shielding.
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

  private fun showOverlay(
    targetPkg: String,
    isHardBlock: Boolean,
    pauseSeconds: Int,
    message: String
  ) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#F5090B10"))
      setPadding(64, 64, 64, 64)
    }

    val badge = TextView(this).apply {
      text = if (isHardBlock) "KAIRO SHIELD ACTIVE" else "KAIRO MINDFUL PAUSE"
      textSize = 12f
      setTextColor(Color.parseColor("#7C6CFF"))
      gravity = Gravity.CENTER
    }

    val title = TextView(this).apply {
      text = if (isHardBlock) "Stay Focused" else "Pause Before Opening"
      textSize = 26f
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER
      setPadding(0, 24, 0, 16)
    }

    val subtitle = TextView(this).apply {
      text = if (isHardBlock) "$targetPkg is currently blocked by your Kairo rules." else message
      textSize = 15f
      setTextColor(Color.parseColor("#A8B3C7"))
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, 40)
    }

    val closeBtn = Button(this).apply {
      text = "Return to Focus"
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

    container.addView(badge)
    container.addView(title)
    container.addView(subtitle)
    container.addView(closeBtn)

    if (!isHardBlock) {
      val continueBtn = Button(this).apply {
        isEnabled = false
        text = "Wait ${pauseSeconds}s..."
        setOnClickListener {
          removeOverlay()
          stopSelf()
        }
      }
      container.addView(continueBtn)

      timer = object : CountDownTimer(pauseSeconds * 1000L, 1000L) {
        override fun onTick(ms: Long) {
          continueBtn.text = "Wait ${(ms / 1000L) + 1}s to continue..."
        }
        override fun onFinish() {
          continueBtn.isEnabled = true
          continueBtn.text = "Continue anyway"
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
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    )

    overlayView = container
    windowManager?.addView(container, params)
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
