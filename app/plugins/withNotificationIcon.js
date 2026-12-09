const { withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

// Monochrome status-bar icon for Notifee alerts (Android ignores colour in small icons,
// so a launcher mipmap renders as a blank circle).
const PULSE_VECTOR = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF"
      android:pathData="M2,13h4.2l2.3,-6.2l3.6,11l2.7,-8.1l1.6,3.3H22v-2h-4.4l-2.9,-5.9l-2.6,7.9l-3.6,-11l-3.7,9H2z"/>
</vector>
`

module.exports = function withNotificationIcon(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const dir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'drawable')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'ic_stat_pocketpulse.xml'), PULSE_VECTOR)
      return mod
    },
  ])
}
