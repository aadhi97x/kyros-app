const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Expo registers its browser modules under their function and class names, and
// a minified build without them stops with "Module implementation must be a class".
config.transformer.minifierConfig = {
  ...config.transformer.minifierConfig,
  keep_fnames: true,
  keep_classnames: true,
};

module.exports = config;
