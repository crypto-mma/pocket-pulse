// index.js
import './polyfill'
import { registerWidgetTaskHandler } from 'react-native-android-widget'
import { widgetTaskHandler } from './src/features/pocketpulse/widget/widget-task-handler'
import './src/features/pocketpulse/notifications'
import 'expo-router/entry'

registerWidgetTaskHandler(widgetTaskHandler)
