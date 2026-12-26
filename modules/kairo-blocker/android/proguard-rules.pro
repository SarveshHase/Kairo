# Keep Kairo native blocker module, services, receivers, overlay, and Focus Browser WebView JS bridge
-keep class app.kairo.blocker.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
