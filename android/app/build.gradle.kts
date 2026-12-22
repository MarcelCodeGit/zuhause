plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Adresse und öffentlicher Schlüssel kommen aus docs/config.js – nur Werte, die ohnehin öffentlich sind
val configText = rootDir.resolve("../docs/config.js").readText()
fun configValue(key: String): String =
    Regex("""^\s*$key\s*:\s*["']([^"']*)["']""", RegexOption.MULTILINE).find(configText)?.groupValues?.get(1)?.trim().orEmpty()
val supabaseUrl = configValue("supabaseUrl").trimEnd('/')
val supabaseKey = configValue("supabaseKey")
require(supabaseUrl.startsWith("https://") && supabaseKey.isNotEmpty()) { "supabaseUrl/supabaseKey fehlen in docs/config.js" }
require(!supabaseKey.startsWith("sb_secret_")) { "In docs/config.js steht der geheime Schlüssel. Bitte sofort gegen den Publishable key tauschen." }

android {
    namespace = "de.zuhause.sync"
    compileSdk = 36
    defaultConfig {
        applicationId = "de.zuhause.sync"
        minSdk = 28
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0.$versionCode"
        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_KEY", "\"$supabaseKey\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { checkReleaseBuilds = false; abortOnError = false }
}

dependencies {
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("androidx.activity:activity:1.9.3")
    implementation("com.google.android.gms:play-services-fitness:21.2.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
}
