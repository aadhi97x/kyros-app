/** app.json, plus the folder the web build is served from. Only that build has one. */
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, ...(process.env.KYROS_BASE_URL ? { baseUrl: process.env.KYROS_BASE_URL } : {}) },
});
