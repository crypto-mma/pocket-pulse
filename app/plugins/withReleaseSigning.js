const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

function withKeepProguardRules(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const proguardPath = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro')
      if (fs.existsSync(proguardPath)) {
        let rules = fs.readFileSync(proguardPath, 'utf8')
        if (!rules.includes('PocketPulse Release Keep Rules')) {
          rules += `
# PocketPulse Release Keep Rules
-keep class com.reactnativecommunity.asyncstorage.** { *; }
-keep class com.solana.** { *; }
-keep class com.reactnativeandroidwidget.** { *; }
-keep class app.notifee.** { *; }
-keep class com.pocketpulse.solana.** { *; }
`
          fs.writeFileSync(proguardPath, rules)
        }
      }
      return mod
    },
  ])
}

module.exports = function withReleaseSigning(config) {
  config = withKeepProguardRules(config)
  return withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents
    if (contents.includes('POCKETPULSE_KEYSTORE_PATH')) {
      return mod
    }

    const releaseSigningBlock = `        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            def ksPath = System.getenv('POCKETPULSE_KEYSTORE_PATH') ?: findProperty('POCKETPULSE_KEYSTORE_PATH')
            if (ksPath) {
                storeFile file(ksPath)
                storePassword System.getenv('POCKETPULSE_KEYSTORE_PASSWORD') ?: findProperty('POCKETPULSE_KEYSTORE_PASSWORD')
                keyAlias System.getenv('POCKETPULSE_KEY_ALIAS') ?: findProperty('POCKETPULSE_KEY_ALIAS')
                keyPassword System.getenv('POCKETPULSE_KEY_PASSWORD') ?: findProperty('POCKETPULSE_KEY_PASSWORD')
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`

    contents = contents.replace(
      `        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }`,
      releaseSigningBlock,
    )

    contents = contents.replace(
      '            signingConfig signingConfigs.debug\n            def enableShrinkResources',
      '            signingConfig signingConfigs.release\n            def enableShrinkResources',
    )

    mod.modResults.contents = contents
    return mod
  })
}
