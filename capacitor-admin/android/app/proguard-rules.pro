# ---------------------------------------------------------------
# Regras de ofuscação — protegem as partes que o Capacitor precisa
# manter com o nome original para funcionar.
# ---------------------------------------------------------------

# Capacitor e seus plugins
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.PluginMethod public <methods>;
}
-keep class com.agenciarodrigues.** { *; }

# Firebase e notificações
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**

# WebView com JavaScript
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*
-keepattributes Signature

# Mantém os números de linha, para o relatório de erro ficar legível
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
