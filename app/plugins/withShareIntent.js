const { withAndroidManifest, withMainActivity } = require('expo/config-plugins')

function withShareIntentManifest(config) {
  return withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0]
    if (!app || !Array.isArray(app.activity)) return mod

    const mainActivity = app.activity.find(
      (a) => a.$?.['android:name'] === '.MainActivity',
    )
    if (!mainActivity) return mod

    mainActivity['intent-filter'] = mainActivity['intent-filter'] || []
    const alreadyHasSend = mainActivity['intent-filter'].some((f) =>
      f.action?.some((act) => act.$?.['android:name'] === 'android.intent.action.SEND'),
    )

    if (!alreadyHasSend) {
      mainActivity['intent-filter'].push({
        action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
        category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        data: [{ $: { 'android:mimeType': 'text/plain' } }],
      })
    }
    return mod
  })
}

function withShareIntentMainActivity(config) {
  return withMainActivity(config, (mod) => {
    let contents = mod.modResults.contents

    if (!contents.includes('import android.content.Intent')) {
      contents = contents.replace(
        'import android.os.Bundle',
        'import android.content.Intent\nimport android.net.Uri\nimport android.os.Bundle',
      )
    }

    if (!contents.includes('private fun rewriteShareIntent')) {
      contents = contents.replace(
        '    super.onCreate(null)',
        '    intent = rewriteShareIntent(intent)\n    super.onCreate(null)',
      )

      const helperMethods = `
  override fun onNewIntent(intent: Intent) {
    val normalized = rewriteShareIntent(intent)
    setIntent(normalized)
    super.onNewIntent(normalized)
  }

  private fun rewriteShareIntent(incoming: Intent?): Intent? {
    if (incoming?.action == Intent.ACTION_SEND && incoming.type == "text/plain") {
      val sharedText = incoming.getStringExtra(Intent.EXTRA_TEXT)?.trim()
      if (!sharedText.isNullOrEmpty()) {
        val deepLink = Uri.parse("pocketpulse://shield?shared=" + Uri.encode(sharedText))
        val viewIntent = Intent(Intent.ACTION_VIEW, deepLink)
        viewIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return viewIntent
      }
    }
    return incoming
  }
`
      contents = contents.replace(
        '  override fun getMainComponentName(): String = "main"',
        `${helperMethods}\n  override fun getMainComponentName(): String = "main"`,
      )
    }

    mod.modResults.contents = contents
    return mod
  })
}

module.exports = function withShareIntent(config) {
  config = withShareIntentManifest(config)
  config = withShareIntentMainActivity(config)
  return config
}
