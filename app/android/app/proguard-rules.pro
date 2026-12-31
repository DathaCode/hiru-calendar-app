# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# --- Hiru Calendar ---
# Readable stack traces in Play Console crash reports.
-keepattributes SourceFile,LineNumberTable

# WorkManager (pulled in by the live-update plugin) creates its Room database by
# reflection. R8 removed the constructor and the release build crashed on start.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.** { *; }

# Our own code: widgets, plugins and receivers are small, keep them whole.
-keep class lk.hirutv.calendar.** { *; }
