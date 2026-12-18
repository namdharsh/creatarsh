const REQUIRED_JWT_SECRETS = ['MANAGER_JWT_SECRET', 'CUSTOMER_JWT_SECRET'];

function parseCsv(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function loadConfig(env = process.env) {
  const errors = [];
  const nodeEnv = env.NODE_ENV || 'development';
  const port = Number(env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('PORT must be an integer between 1 and 65535.');
  if (!['development', 'test', 'production'].includes(nodeEnv)) errors.push('NODE_ENV must be development, test, or production.');
  const corsOrigins = parseCsv(env.CORS_ORIGINS);
  if (!corsOrigins.length && nodeEnv !== 'production') {
    corsOrigins.push('http://localhost:' + port, 'http://127.0.0.1:' + port);
  }
  for (const origin of corsOrigins) {
    try {
      const parsed = new URL(origin);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) errors.push('CORS_ORIGINS must contain exact HTTP(S) origins without paths.');
    } catch { errors.push('CORS_ORIGINS must contain valid HTTP(S) origins.'); }
  }
  if (env.MONGODB_URI && !/^mongodb(?:\+srv)?:\/\/[^\s/?]+/.test(env.MONGODB_URI)) {
    errors.push('Invalid MONGODB_URI.');
  }
  if (nodeEnv === 'production' || env.MONGODB_URI) {
    for (const name of REQUIRED_JWT_SECRETS) {
      if (!env[name] || String(env[name]).trim().length < 32) errors.push(`${name} must be set to a random value of at least 32 characters.`);
    }
    if (env.MANAGER_JWT_SECRET === env.CUSTOMER_JWT_SECRET) errors.push('Set distinct JWT secrets.');
  }
  for (const name of ['MANAGER_JWT_EXPIRES', 'CUSTOMER_JWT_EXPIRES']) {
    if (env[name] && !/^[1-9]\d{0,5}[smhd]$/.test(env[name])) errors.push(name + ' requires a positive duration in s, m, h or d.');
  }
  if (Boolean(env.MANAGER_INITIAL_USERNAME?.trim()) !== Boolean(env.MANAGER_INITIAL_PASSWORD)) {
    errors.push('Manager bootstrap requires both username and password.');
  }
  if (env.MANAGER_INITIAL_PASSWORD && env.MANAGER_INITIAL_PASSWORD.trim().length < 12) errors.push('Manager bootstrap password must be at least 12 characters.');
  const paymentKeys = [env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET];
  if (paymentKeys.some(Boolean) && (!paymentKeys.every(k => k?.trim()) || !/^rzp_test_[a-zA-Z0-9]+$/.test(env.RAZORPAY_KEY_ID) || nodeEnv === 'production')) {
    errors.push('Only a complete Razorpay test configuration outside production is allowed.');
  }
  if (nodeEnv === 'production') {
    if (corsOrigins.length !== 1 || corsOrigins[0] !== 'https://creatarsh.in') errors.push('Production requires only the canonical CORS origin.');
    if (!env.MONGODB_URI) errors.push('MONGODB_URI must be configured in production.');
  }
  if (!['0','1'].includes(env.IDENTITY_ENABLED ?? '0')) errors.push('IDENTITY_ENABLED must be 0 or 1.');
  const identityEnabled = env.IDENTITY_ENABLED === '1';
  const identityOrigin = env.IDENTITY_ORIGIN || 'http://127.0.0.1:' + port;
  if (identityEnabled) {
    if (!env.MONGODB_URI) errors.push('Identity requires a MongoDB replica set.');
    const local = ['http://127.0.0.1:' + port, 'http://localhost:' + port];
    if (!corsOrigins.includes(identityOrigin) || !(nodeEnv === 'production'
      ? identityOrigin === 'https://creatarsh.in' : local.includes(identityOrigin))) {
      errors.push('IDENTITY_ORIGIN must be an exact allowed application origin.');
    }
    if (!/^[a-zA-Z0-9._+-]+@creatarsh\.in$/.test(env.SMTP_FROM || '')) errors.push('Invalid SMTP_FROM.');
    if (nodeEnv === 'production' || env.SMTP_HOST !== '127.0.0.1') {
      if (!/^[a-z0-9.-]+$/i.test(env.SMTP_HOST || '') || !env.SMTP_USER || !env.SMTP_PASSWORD) {
        errors.push('Identity requires authenticated TLS SMTP.');
      }
    }
  }
  const storefrontEnabled=env.STOREFRONT_ENABLED==='1';
  const mediaOrigin=env.STOREFRONT_MEDIA_ORIGIN||'';
  if (!['0','1'].includes(env.STOREFRONT_ENABLED??'0') || (storefrontEnabled && !identityEnabled)) {
    errors.push('STOREFRONT_ENABLED must be 0 or 1 and requires identity when enabled.');
  }
  if (mediaOrigin) {
    try {
      const u=new URL(mediaOrigin);
      if (u.protocol!=='https:' || u.origin!==mediaOrigin || !/^[a-z0-9.-]+\.[a-z]+$/.test(u.hostname)
        || u.port || /(^|\.)creatarsh\.in$/.test(u.hostname)) throw Error();
    } catch { errors.push('Configure a single external HTTPS object storage origin.'); }
  }
  const annualEnabled=env.ANNUAL_ENABLED==='1';
  const operationsEnabled=env.OPERATIONS_ENABLED==='1';
  if(!['0','1'].includes(env.OPERATIONS_ENABLED??'0') || (operationsEnabled&&!annualEnabled)) {
    errors.push('Operations pilot requires annual test mode.');
  }
  const portalEnabled=env.PORTAL_ENABLED==='1';
  if(!['0','1'].includes(env.PORTAL_ENABLED??'0') || (portalEnabled&&!operationsEnabled)) {
    errors.push('Portal pilot requires operations.');
  }
  const annualKeys=[env.ANNUAL_KEY_ID,env.ANNUAL_KEY_SECRET,env.ANNUAL_WEBHOOK_SECRET];
  if(!['0','1'].includes(env.ANNUAL_ENABLED??'0') ||
    (annualEnabled && (!identityEnabled || nodeEnv==='production')) ||
    ((annualEnabled||annualKeys.some(Boolean)) && (nodeEnv==='production' ||
      !/^rzp_test_[a-zA-Z0-9]+$/.test(annualKeys[0]) ||
      annualKeys.slice(1).some(k=>!k || k.trim().length<16) ||
      new Set(annualKeys).size!==3 || annualKeys.some(k=>paymentKeys.includes(k))))) {
    errors.push('Annual billing requires identity and independent non-production test credentials.');
  }
  function bounded(name,fallback,min,max) {
    const value=Number(env[name]??fallback);
    if(!Number.isSafeInteger(value)||value<min||value>max) errors.push(name+' is outside its allowed range.');
    return value;
  }
  const maxInflight=bounded('MAX_INFLIGHT',80,4,500);
  const slowMs=bounded('SLOW_REQUEST_MS',1500,100,30000);
  const logRequests=bounded('LOG_REQUESTS',0,0,1)===1;
  if (errors.length) {
    const error = new Error(`Invalid environment configuration: ${errors.join(' ')}`);
    error.name = 'ConfigurationError';
    error.statusCode = 500;
    throw error;
  }
  return Object.freeze({ maxInflight,slowMs,logRequests,portalEnabled,operationsEnabled,annualEnabled,storefrontEnabled,mediaOrigin,identityEnabled, identityOrigin, legacyPreview: !identityEnabled && nodeEnv !== 'production' && env.LEGACY_PREVIEW === '1', nodeEnv, isProduction: nodeEnv === 'production', port, corsOrigins, mongoUri: env.MONGODB_URI || '' });
}

module.exports = { loadConfig, parseCsv };
