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
    contentSecurityPolicy: {useDefaults:false,directives:{
      defaultSrc:["'none'"],scriptSrc:config.legacyPreview?["'self'","'unsafe-inline'"]:["'self'"],
      styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com'],
      fontSrc:["'self'",'https://fonts.gstatic.com'],imgSrc:["'self'",'data:','blob:','https:'],
      connectSrc:["'self'"],frameSrc:["'self'",'blob:'],manifestSrc:["'self'"],workerSrc:["'self'"],
      baseUri:["'none'"],frameAncestors:["'none'"],objectSrc:["'none'"],formAction:["'self'"]
    }},
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
  return [helmetMiddleware, (req,res,next)=>{
    res.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    if(/^\/(api|ready|health)(\/|$)/i.test(req.path)) res.set('Cache-Control','no-store');
    next();
  },corsMiddleware];
}
module.exports = { createSecurityMiddleware };
