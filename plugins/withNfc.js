// Declares NFC as an optional hardware feature so phones without NFC can still install
// D-Metro (the card scanner then shows a clear "not supported" state).
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withNfc(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] || [];
    const exists = manifest['uses-feature'].some((f) => f.$ && f.$['android:name'] === 'android.hardware.nfc');
    if (!exists) {
      manifest['uses-feature'].push({ $: { 'android:name': 'android.hardware.nfc', 'android:required': 'false' } });
    }
    return cfg;
  });
};
