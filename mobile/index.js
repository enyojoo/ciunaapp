// Custom entry: installs the dev warning filter before anything else loads, then starts Expo Router as usual.
import "./lib/dev-warning-filter"
import "./lib/i18n"
import "expo-router/entry"
