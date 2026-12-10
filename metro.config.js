// Default Expo Metro config. src/core uses explicit ".ts" import specifiers so the same files
// run unmodified under Node's test runner; Metro resolves explicit extensions natively.
const { getDefaultConfig } = require('expo/metro-config');
module.exports = getDefaultConfig(__dirname);
