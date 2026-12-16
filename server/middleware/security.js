const cors = require('cors');
const helmet = require('helmet');
function createSecurityMiddleware(config) {
  const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true); // server-to-server / same-origin requests
      if (config.corsOrigins.includes(origin)) return callback(null, true);
      const error = new Error('CORS origin not allowed'); error.statusCode = 403; error.code = 'CORS_ORIGIN_DENIED';
      return callback(error);
    }, credentials: false,
  });
  const helmetMiddleware = helmet({
    crossOriginResourcePolicy: { policy: 'same-origin' },
    strictTransportSecurity: config.isProduction ? undefined : false,
    contentSecurityPolicy: false, // Existing inline-script HTML relies on this; tighten after CSP audit.
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
  return [helmetMiddleware, corsMiddleware];
}
module.exports = { createSecurityMiddleware };
