const { app, ensureReady } = require('../backend/server');

module.exports = async (req, res) => {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('Serverless init error:', err);
    return res.status(500).json({ error: `Server init failed: ${err.message}` });
  }
};
