const config = require('./config/startup').startup();
const express = require('express');
const path = require('path');
const { createSecurityMiddleware } = require('./middleware/security');
const { createRateLimiter } = require('./middleware/rateLimit');
const { healthRoutes } = require('./middleware/health');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {logger,requestLogger}=require('./lib/logger');
const handled = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);

const app = express();
const PORT = config.port;
const ROOT = path.join(__dirname, '..');
const CUSTOMER_DIR = path.join(ROOT, 'customer');
const MANAGER_DIR = path.join(ROOT, 'manager');
const JWT_SECRET = process.env.MANAGER_JWT_SECRET;
const CUSTOMER_JWT_SECRET = process.env.CUSTOMER_JWT_SECRET;
app.locals.monitor=require('./middleware/monitor').monitor(config);
app.use(requestLogger);
app.disable('x-powered-by');
if (config.isProduction) app.set('trust proxy', 1);
app.use(...createSecurityMiddleware(config));
app.use(app.locals.monitor.handle);
app.use('/api',(req,res,next)=>{
  if(req.get('Content-Encoding')&&req.get('Content-Encoding')!=='identity')
    return res.status(415).json({error:{code:'ENCODING_UNSUPPORTED'}});
  next();
});
app.use(['/api/customer','/api/manager','/api/public','/api/webhooks'],createRateLimiter({max:300}));
app.use('/api/public/leads',createRateLimiter({max:20}));
app.use('/api/customer/profile/export',createRateLimiter({max:6}));
const limitAuth = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
let identityReady = () => true;
const legacyIdentity = config.identityEnabled ? require('./identity/legacy') : null;
if (config.identityEnabled) {
  identityReady = require('./identity/routes').install(app,config,mongoose.connection,CUSTOMER_DIR);
  // Preserve existing navigation and add an account link only during rollout.
  const home = require('node:fs').readFileSync(path.join(CUSTOMER_DIR,'index.html'),'utf8')
    .replace('<button class="menu-toggle"', '<a class="nav-contact" href="/workspace">Workspace</a><button class="menu-toggle"');
  if (!config.storefrontEnabled) app.get('/',(req,res)=>res.type('html').send(home));
  app.post('/api/customer/register', (req,res)=>res.status(410).json({message:'Register through /workspace.'}));
}
app.use(express.json({limit:'192kb',inflate:false}));
app.use(express.urlencoded({extended:false,limit:'32kb',parameterLimit:100,inflate:false}));
app.use('/api',(req,res,next)=>{
  const content=!/^\/(?:manager|customer)\/(?:login|change-password|register)\/?$/i.test(req.path);
  function valid(v,depth=0) {
    if(depth>8) return false;
    if(!v||typeof v!=='object') return !content||typeof v!=='string'||!/(?:<\s*[/!a-z]|(?:javascript|vbscript|data)\s*:)/i.test(v.replace(/[\x00-\x1f]/g,''));
    return Object.entries(v).every(([key,value])=>!/[.$]|^(__proto__|constructor|prototype)$/.test(key)&&valid(value,depth+1));
  }
  if(Array.isArray(req.body)||!valid(req.body)) return res.status(400).json({message:'Invalid content.'});
  next();
});

// The uploaded storefront can only be previewed locally, by explicit opt-in.
if (config.legacyPreview) {
  app.use('/customer', express.static(CUSTOMER_DIR, { extensions: ['html'] }));
  app.get('/manifest.webmanifest', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'manifest.webmanifest')));
  app.get('/sw.js', (req, res) => { res.set('Content-Type','application/javascript'); res.sendFile(path.join(CUSTOMER_DIR, 'sw.js')); });
  app.use('/tools/resume', express.static(path.join(CUSTOMER_DIR, 'tools', 'resume'), { extensions: ['html'] }));
  app.get('/login', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'login.html')));
  app.get('/register', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'register.html')));
  app.get('/account', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'account.html')));
  app.get('/services', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'services.html')));
  app.get('/service', (req, res) => res.redirect('/services'));
  app.get(['/service/:slug', '/services/:slug'], (req, res) => res.redirect('/services'));
  app.get('/tools/tools.css', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'tools/tools.css')));
  app.get('/tools/tools.js', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'tools/tools.js')));
  app.get('/tools', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'tools', 'index.html')));
  app.get('/tools/resume', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'tools', 'resume', 'index.html')));
  app.get('/work', (req, res) => res.redirect('/#why'));
  app.get('/portfolio', (req, res) => res.redirect('/services'));
  app.get('/portfolio/:slug', (req, res) => res.redirect('/services'));
  app.get('/about', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'about.html')));
  app.get('/contact', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'contact.html')));
  app.get('/support', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'support.html')));
  app.get('/grievance', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'grievance.html')));
  app.get('/faq', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'faq.html')));
  app.get('/buy', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'buy.html')));
  app.get('/packages', (req,res)=>res.redirect('/buy'));
  app.get('/packages/:code', (req,res)=>res.redirect('/buy?package='+encodeURIComponent(req.params.code)));
  app.get('/start-project', (req,res)=>res.redirect('/buy'));
  app.get('/legal/terms', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/terms.html')));
  app.get('/legal/privacy', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/privacy.html')));
  app.get('/legal/refunds', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/refunds.html')));
  app.get('/legal/cookies', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/cookies.html')));
  app.get('/legal/ai', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/ai.html')));
  app.get('/legal/service-agreement', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/service-agreement.html')));
  app.get('/legal/ip', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/ip.html')));
  app.get('/legal/acceptable-use', (req,res)=>res.sendFile(path.join(CUSTOMER_DIR,'legal/acceptable-use.html')));
}

// Serve the current corporate website and keep the existing Manager/API infrastructure.
app.use('/assets', express.static(path.join(CUSTOMER_DIR, 'assets')));
app.use('/css', express.static(path.join(CUSTOMER_DIR, 'css')));
app.use('/js', express.static(path.join(CUSTOMER_DIR, 'js')));
app.get('/robots.txt', (req, res) => res.sendFile(path.join(ROOT, 'robots.txt')));
app.get('/sitemap.xml', (req, res) => res.sendFile(path.join(ROOT, 'sitemap.xml')));
app.get('/', (req, res) => res.sendFile(path.join(CUSTOMER_DIR, 'index.html')));

// The public site is currently a corporate overview only. Legacy customer
// storefront/account/service URLs return visitors to the current homepage.
// Existing API endpoints and the private Manager remain available for future phases.
app.get([
  '/customer', '/login', '/register', '/account', '/services', '/service',
  '/service/:slug', '/services/:slug', '/tools', '/tools/:slug',
  '/work', '/portfolio', '/portfolio/:slug', '/about', '/contact',
  '/support', '/grievance', '/faq', '/buy', '/packages', '/packages/:code',
  '/start-project', '/legal/terms', '/legal/privacy', '/legal/refunds',
  '/legal/cookies', '/legal/ai', '/legal/service-agreement',
  '/legal/ip', '/legal/acceptable-use'
], (req, res) => res.redirect(302, '/#' + (req.path === '/contact' ? 'contact' : 'ecosystem')));

app.use('/manager', express.static(MANAGER_DIR, { extensions: ['html'] }));

// ---------- Models ----------
const serviceSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true }, slug: { type: String, index: true }, description: String, category: String, icon: { type: String, default: '✦' },
  features: [String], deliverables: [String], designTypes: [String],
  isDigitalTool: { type: Boolean, default: false }, toolUrl: { type: String, default: '' }, toolButtonText: { type: String, default: 'Try now' }, toolBadge: { type: String, default: 'AVAILABLE NOW' }, toolAudience: { type: String, default: '' },
  packages: [{ name: String, price: String, description: String, features: [String], popular: { type: Boolean, default: false } }],
  offers: [String], startingPrice: { type: Number, default: 0 }, timeline: String,
  active: { type: Boolean, default: true }, order: { type: Number, default: 0 }
}, { timestamps: true });
const portfolioSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true }, description: String, category: String, client: String,
  technologies: [String], projectUrl: String, githubUrl: String, featured: { type: Boolean, default: false },
  active: { type: Boolean, default: true }, order: { type: Number, default: 0 }, media: [String], results: [String]
}, { timestamps: true });
const testimonialSchema = new mongoose.Schema({ name: String, company: String, role: String, quote: String, rating: { type: Number, default: 5 }, avatar: String, approved: { type: Boolean, default: false }, order: { type: Number, default: 0 } }, { timestamps: true });
const faqSchema = new mongoose.Schema({ question: String, answer: String, active: { type: Boolean, default: true }, order: { type: Number, default: 0 } }, { timestamps: true });
const bannerSchema = new mongoose.Schema({ eyebrow: String, title: String, text: String, ctaText: String, ctaUrl: String, image: String, active: { type: Boolean, default: true }, order: { type: Number, default: 0 } }, { timestamps: true });
const siteSchema = new mongoose.Schema({ key: { type: String, unique: true, default: 'main' }, heroTitle: String, heroText: String, heroEyebrow: String, heroCtaLabel: String, heroCtaUrl: String, productsTitle: String, productsText: String, valueIntro: String, ecosystemTitle: String, ecosystemText: String, capabilitiesTitle: String, capabilitiesText: String, roadmapTitle: String, roadmapText: String, principlesTitle: String, contactTitle: String, contactText: String, pricingTitle: String, pricingText: String, footerText: String, email: String, whatsapp: String, phone: String, instagram: String, linkedin: String, youtube: String, github: String, announcement: String, aboutText: String, logoUrl: String, divisions: [mongoose.Schema.Types.Mixed], products: [mongoose.Schema.Types.Mixed], capabilities: [mongoose.Schema.Types.Mixed], principles: [mongoose.Schema.Types.Mixed], theme: { type: mongoose.Schema.Types.Mixed, default: {} }, sectionVisibility: { type: mongoose.Schema.Types.Mixed, default: {} }, seo: { type: mongoose.Schema.Types.Mixed, default: {} }, navigation: [mongoose.Schema.Types.Mixed] }, { timestamps: true });
const managerEventSchema = new mongoose.Schema({
  actor: {type:mongoose.Schema.Types.ObjectId,required:true}, method:String, route:String,
  requestId:String, createdAt:{type:Date,default:Date.now}
},{strict:'throw'});
managerEventSchema.index({actor:1,createdAt:-1});
const ManagerEvent=mongoose.model('ManagerEvent',managerEventSchema);
const managerSchema = new mongoose.Schema({ username: { type: String, unique: true, lowercase: true, trim: true }, sessionVersion:{type:Number,default:0}, passwordHash: String, role: { type: String, default: 'manager' }, active: { type: Boolean, default: true }, lastLoginAt: Date }, { timestamps: true });
const contractTemplateSchema = new mongoose.Schema({ code:{type:String,unique:true,index:true}, name:{type:String,required:true}, category:String, priceLabel:String, description:String, scope:String, milestones:String, timeline:String, deliverables:[String], ip:String, support:String, acceptance:String, termination:String, active:{type:Boolean,default:true} },{timestamps:true});
const contractSchema = new mongoose.Schema({ contractId:{type:String,unique:true,index:true}, template:{type:mongoose.Schema.Types.ObjectId,ref:'ContractTemplate'}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, project:{type:mongoose.Schema.Types.ObjectId,ref:'Project'}, title:String, customerDetails:{name:String,email:String,phone:String,company:String,address:String}, scope:String, price:Number, priceLabel:String, milestones:String, timeline:String, deliverables:[String], ip:String, support:String, acceptance:String, termination:String, status:{type:String,enum:['DRAFT','SENT','ACCEPTED','REJECTED','TERMINATED'],default:'DRAFT'}, acceptedAt:Date, acceptedIp:String },{timestamps:true});
const customerSchema = new mongoose.Schema({ name: { type: String, required: true, trim: true }, email: { type: String, required: true, unique: true, lowercase: true, trim: true }, phone: String, company: String, passwordHash: { type: String, required: true }, active: { type: Boolean, default: true }, lastLoginAt: Date }, { timestamps: true });
const leadSchema = new mongoose.Schema({ enquiryId: { type: String, unique: true, index: true }, name: String, company: String, email: String, whatsapp: String, projectType: String, budget: String, deadline: String, referenceUrl: String, requirements: String, status: { type: String, default: 'NEW' }, workflowStage: { type: String, enum: ['NEW LEAD','QUALIFIED','QUOTE','PROPOSAL','ACCEPTED','CONTRACT','PAYMENT','PROJECT','DELIVERY','APPROVAL','COMPLETED','MAINTENANCE'], default: 'NEW LEAD' }, notes: String, customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' } }, { timestamps: true });
const projectSchema = new mongoose.Schema({ projectId: { type: String, unique: true, index: true }, customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }, lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' }, name: String, description: String, status: { type: String, default: 'PLANNING' }, progress: { type: Number, default: 0, min: 0, max: 100 }, value: { type: Number, default: 0 }, startDate: Date, dueDate: Date, notes: String }, { timestamps: true });
const quoteSchema = new mongoose.Schema({ quoteId: { type: String, unique: true, index: true }, customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }, project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' }, items: [{ name: String, quantity: { type: Number, default: 1 }, price: { type: Number, default: 0 } }], discount: { type: Number, default: 0 }, gst: { type: Number, default: 18 }, subtotal: Number, total: Number, status: { type: String, default: 'DRAFT' }, validUntil: Date, notes: String }, { timestamps: true });
const invoiceSchema = new mongoose.Schema({ invoiceId: { type: String, unique: true, index: true }, invoiceDate: { type: Date, default: Date.now }, customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }, project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' }, businessDetails: { legalName: String, tradeName: String, gstin: String, address: String, email: String, phone: String }, customerBilling: { name: String, company: String, email: String, phone: String, address: String, gstin: String }, items: [{ name: String, description: String, quantity: { type: Number, default: 1 }, rate: { type: Number, default: 0 }, price: { type: Number, default: 0 }, taxRate: { type: Number, default: 0 } }], subtotal: Number, discount: { type: Number, default: 0 }, gst: { type: Number, default: 18 }, taxAmount: { type: Number, default: 0 }, total: Number, status: { type: String, enum: ['DRAFT','UNPAID','PARTIALLY_PAID','PAID','OVERDUE','CANCELLED','REFUNDED'], default: 'UNPAID' }, paymentMethod: String, transactionReference: String, dueDate: Date, paymentTerms: String, notes: String }, { timestamps: true });
const servicePackageSchema = new mongoose.Schema({ code: { type: String, unique: true, index: true }, name: { type: String, required: true }, price: { type: Number, required: true }, bookingAmount: { type: Number, default: 499 }, description: String, features: [String], category: String, active: { type: Boolean, default: true }, order: { type: Number, default: 0 }, billingType: { type: String, default: 'ONE_TIME' }, startingAt: { type: Boolean, default: false } }, { timestamps: true });
const paymentSchema = new mongoose.Schema({ transactionId: { type: String, index: true }, customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }, project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' }, invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' }, amount: { type: Number, required: true }, gateway: String, status: { type: String, default: 'SUCCESS' }, paidAt: Date, note: String }, { timestamps: true });
const notificationSchema = new mongoose.Schema({ recipientType: { type: String, enum: ['customer', 'manager'] }, recipient: mongoose.Schema.Types.ObjectId, title: String, message: String, read: { type: Boolean, default: false }, link: String }, { timestamps: true });
const ticketSchema = new mongoose.Schema({ ticketId:{type:String,unique:true,index:true}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, subject:{type:String,required:true,trim:true}, category:{type:String,default:'GENERAL'}, priority:{type:String,default:'NORMAL'}, message:{type:String,required:true}, status:{type:String,default:'OPEN'}, messages:[{senderType:String,sender:mongoose.Schema.Types.ObjectId,message:String,createdAt:{type:Date,default:Date.now}}] },{timestamps:true});
const consentSchema = new mongoose.Schema({ customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, type:String, version:String, granted:Boolean, source:String, grantedAt:Date, withdrawnAt:Date, ip:String },{timestamps:true});
const privacyRequestSchema = new mongoose.Schema({ requestId:{type:String,unique:true,index:true}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, type:String, details:String, status:{type:String,default:'SUBMITTED'}, response:String, resolvedAt:Date },{timestamps:true});
const orderSchema = new mongoose.Schema({ orderId:{type:String,unique:true,index:true}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, productType:String, productCode:String, productName:String, packagePrice:Number, bookingAmount:Number, amount:{type:Number,required:true}, status:{type:String,default:'PENDING_PAYMENT'}, business:{type:String}, requirements:String, acceptedTermsVersion:String, privacyNoticeVersion:String, notes:String, razorpayOrderId:String, razorpayPaymentId:String, razorpaySignature:{type:String,select:false} },{timestamps:true});
const approvalSchema = new mongoose.Schema({ project:{type:mongoose.Schema.Types.ObjectId,ref:'Project'}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, type:String, title:String, version:String, status:{type:String,default:'PENDING'}, comment:String, actedAt:Date },{timestamps:true});
const documentSchema = new mongoose.Schema({ documentId:{type:String,unique:true,index:true}, customer:{type:mongoose.Schema.Types.ObjectId,ref:'Customer'}, project:{type:mongoose.Schema.Types.ObjectId,ref:'Project'}, name:String, type:String, url:String, version:String, visibility:{type:String,default:'CUSTOMER'}, createdBy:String },{timestamps:true});
const counterSchema = new mongoose.Schema({ key:{type:String,unique:true}, value:{type:Number,default:0} });

const Service = mongoose.model('Service', serviceSchema); const Portfolio = mongoose.model('Portfolio', portfolioSchema);
const Testimonial = mongoose.model('Testimonial', testimonialSchema); const FAQ = mongoose.model('FAQ', faqSchema); const Banner = mongoose.model('Banner', bannerSchema);
const Site = mongoose.model('Site', siteSchema); const ServicePackage = mongoose.model('ServicePackage', servicePackageSchema); const Manager = mongoose.model('Manager', managerSchema); const Customer = mongoose.model('Customer', customerSchema);
const Counter = mongoose.model('Counter', counterSchema); const Lead = mongoose.model('Lead', leadSchema); const ContractTemplate = mongoose.model('ContractTemplate', contractTemplateSchema); const Contract = mongoose.model('Contract', contractSchema); const Project = mongoose.model('Project', projectSchema); const Quote = mongoose.model('Quote', quoteSchema); const Invoice = mongoose.model('Invoice', invoiceSchema); const Payment = mongoose.model('Payment', paymentSchema); const Notification = mongoose.model('Notification', notificationSchema); const Ticket = mongoose.model('Ticket', ticketSchema); const Consent = mongoose.model('Consent', consentSchema); const PrivacyRequest = mongoose.model('PrivacyRequest', privacyRequestSchema); const Order = mongoose.model('Order', orderSchema); const Approval = mongoose.model('Approval', approvalSchema); const Document = mongoose.model('Document', documentSchema);

let dbReady = false;
mongoose.connection.on('connected', () => { dbReady=true; logger.info('database_connected'); });
mongoose.connection.on('disconnected', () => { dbReady=false; app.locals.monitor.alert('database_disconnected',{area:'health'}); });
mongoose.connection.on('error',()=>app.locals.monitor.alert('database_error',{area:'health'}));
mongoose.connection.on('connected', async () => {
  if(config.isProduction) return;
  try {
    await Service.updateOne(
      { slug: 'resume-studio' },
      { $setOnInsert: {
        title: 'Creatarsh Resume Studio',
        slug: 'resume-studio',
        category: 'Career',
        description: 'Create a polished, professional resume with 100 template combinations, a live A4 preview, guided sections and PDF export.',
        icon: 'CV',
        features: ['100 resume template combinations', 'Live A4 preview', 'Resume quality checklist', 'PDF export', 'Local autosave and backup'],
        active: true,
        isDigitalTool: true,
        toolUrl: '/tools/resume/',
        toolButtonText: 'Try now',
        toolBadge: 'POPULAR',
        toolAudience: 'Students, graduates and professionals',
        order: 1
      } },
      { upsert: true }
    );
  } catch (error) {
    logger.error('tool_seed_failed');
  }
});
if (config.mongoUri) {
  mongoose.connect(config.mongoUri,{maxPoolSize:25,waitQueueTimeoutMS:3000,serverSelectionTimeoutMS:5000}).catch(err => app.locals.monitor.alert('database_error',{area:'health'}));
} else if (require.main === module) console.warn('MONGODB_URI is not configured. Database features will be unavailable.');

// ---------- Utilities ----------
function cleanArray(v) { return Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean) : []; }
function cleanToolPath(value) {
  const p = String(value || '').trim();
  if (!p) return '';
  if (!p.startsWith('/tools/') || p.startsWith('//') || p.includes('\\') || p.split('/').includes('..') || /[\r\n]/.test(p)) return null;
  return p;
}
function slugify(v) { return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
function cleanPackages(v) { return Array.isArray(v) ? v.map(x => ({ name:String(x?.name||'').trim(), price:String(x?.price||'').trim(), description:String(x?.description||'').trim(), features:cleanArray(x?.features), popular:!!x?.popular })).filter(x=>x.name) : []; }
function id(prefix) { return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`; }
async function ticketId(){const c=await Counter.findOneAndUpdate({key:'support-ticket'},{$inc:{value:1}},{upsert:true,returnDocument:'after',setDefaultsOnInsert:true});return `CR-TKT-${String(c.value).padStart(4,'0')}`;}
function tokenFrom(req) { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7).trim() : null; }
function signManager(m) { return jwt.sign({ sub: String(m._id), username: m.username, role: m.role || 'manager', type: 'manager', version:m.sessionVersion||0 }, JWT_SECRET, { expiresIn: process.env.MANAGER_JWT_EXPIRES || '12h' }); }
function signCustomer(c) { return jwt.sign({ sub: String(c._id), email: c.email, type: 'customer' }, CUSTOMER_JWT_SECRET, { expiresIn: process.env.CUSTOMER_JWT_EXPIRES || '7d' }); }
function verifyToken(req, type) { const token = tokenFrom(req); if (!token) throw new Error('NO_TOKEN'); const secret = type === 'manager' ? JWT_SECRET : CUSTOMER_JWT_SECRET; const payload = jwt.verify(token, secret,{algorithms:['HS256']}); if (payload.type !== type) throw new Error('WRONG_TYPE'); return payload; }
async function requireManager(req, res, next) {
  try {
    req.auth = verifyToken(req, 'manager');
    if (!dbReady) return res.status(503).json({ message: 'Account verification unavailable.' });
    const manager = await Manager.findById(req.auth.sub).where({ active: true }).select('active username role sessionVersion').lean();
    if (!manager || manager.active === false) throw new Error('MANAGER_DISABLED');
    if(req.auth.version!==(manager.sessionVersion||0)||req.auth.role!==manager.role) throw Error();
    req.auth.role = manager.role;
    req.auth.username = manager.username;
    if(!['manager','admin','superadmin'].includes(manager.role)) throw Error();
    if(!['GET','HEAD'].includes(req.method)&&!req.path.endsWith('/change-password')&&
      !(req.auth.iat*1000>Date.now()-900000)) return res.status(403).json({message:'Please sign in again before making changes.'});
    // Record authorized attempts without business payloads, URL IDs or query strings.
    if(!['GET','HEAD'].includes(req.method)&&!req.route.stack.some(layer=>layer.name==='requireAdmin')) {
      try {
        await ManagerEvent.create({actor:manager._id,method:req.method,route:req.route.path,requestId:req.requestId});
      } catch {return res.status(503).json({message:'Audit unavailable.'});}
    }
  } catch {
    return res.status(401).json({ message: 'Manager session expired. Please sign in again.', code: 'AUTH_REQUIRED' });
  }
  next();
}
function requireAdmin(req,res,next) {
  requireManager(req,res,()=>authorizeAdmin(req,res,next).catch(next));
}
async function authorizeAdmin(req,res,next) {
  if(!['admin','superadmin'].includes(req.auth.role)||!(req.auth.iat*1000>Date.now()-900000))
    return res.status(403).json({message:'Recent administrator sign-in required.'});
  if(config.identityEnabled) {
    const {authenticate,cookies}=require('./identity/sessions');
    const {atomic,audit}=require('./identity/models');
    try {
      cookies(config).protect(req,res,()=>{});
      await atomic(async tx=>{
        const {user,session}=await authenticate(req,tx);
        if(user.platformRole!=='admin'||String(user.managerId)!==req.auth.sub||!(session.elevatedUntil>Date.now())) throw Error();
        await audit(tx,'LEGACY_ADMIN_ACCESS',user._id,{area:'platform',targetId:req.auth.sub});
      });
    } catch {return res.status(403).json({message:'Linked platform verification required.'});}
  } else return res.status(403).json({message:'Platform verification required.'});
  await ManagerEvent.create({actor:req.auth.sub,method:req.method,route:req.route.path,requestId:req.requestId});
  const {customer,project}=req.body||{};
  if(customer||project) {
    if(!mongoose.isObjectIdOrHexString(customer)||!await Customer.exists({_id:customer,active:true})||
      (project&&(!mongoose.isObjectIdOrHexString(project)||!await Project.exists({_id:project,customer}))))
      return res.status(400).json({message:'Invalid customer or project.'});
  }
  next();
}
async function requireCustomer(req, res, next) {
  try {
    const mapped = legacyIdentity && req.get('X-Creatarsh-Identity') === 'personal';
    if (!mapped) req.auth = verifyToken(req, 'customer');
    if (!dbReady || !identityReady()) return res.status(503).json({ message: 'Account verification unavailable.' });
    if (mapped) {
      req.auth = await legacyIdentity.mappedCustomer(req, config);
      return next();
    }
    if (legacyIdentity && await legacyIdentity.retired(req.auth.sub)) throw new Error('ACCOUNT_MOVED');
    const c = await Customer.findById(req.auth.sub).where({ active: true }).select('_id active').lean();
    if (!c || c.active === false) throw new Error('CUSTOMER_DISABLED');
  } catch {
    return res.status(401).json({ message: 'Customer session expired. Please sign in again.', code: 'AUTH_REQUIRED' });
  }
  next();
}
function finiteNumber(v, fallback = 0) { const n = Number(v); return Number.isFinite(n) ? n : fallback; }
function validItems(items) { return Array.isArray(items) && items.length > 0 && items.every(x => String(x?.name || '').trim() && finiteNumber(x.quantity, 1) > 0 && finiteNumber(x.price, 0) >= 0); }
function calc(items = [], discount = 0, gst = 18) { const subtotal = items.reduce((s, x) => s + finiteNumber(x.quantity, 1) * finiteNumber(x.price, 0), 0); const safeDiscount = Math.min(Math.max(0, finiteNumber(discount, 0)), subtotal); const safeGst = Math.min(Math.max(0, finiteNumber(gst, 18)), 100); const afterDiscount = Math.max(0, subtotal - safeDiscount); return { subtotal: Math.round(subtotal * 100) / 100, total: Math.round(afterDiscount * (1 + safeGst / 100) * 100) / 100 }; }
async function seed() {
  if (!dbReady) return;
  if (process.env.MANAGER_INITIAL_USERNAME && process.env.MANAGER_INITIAL_PASSWORD) {
    const username = process.env.MANAGER_INITIAL_USERNAME.toLowerCase();
    const existing = await Manager.findOne({ username });
    if (!existing) await Manager.create({ username, passwordHash: await bcrypt.hash(process.env.MANAGER_INITIAL_PASSWORD, 12), role: 'manager' });
  }
  if (!await Site.findOne({ key: 'main' })) await Site.create({ key: 'main', heroTitle: 'One vision.\nMany possibilities.', heroText: 'Creatarsh is building a connected ecosystem of digital tools, platforms, business software, AI products, commerce experiences and creative technology.', heroEyebrow: 'INDEPENDENT TECHNOLOGY COMPANY', aboutText: 'Creatarsh is a parent technology brand bringing focused digital products and experiences under one roof.', footerText: 'BUILD. DESIGN. LAUNCH.', logoUrl: '/assets/creatarsh-logo.png', divisions: [{name:'Tools',slug:'tools',url:'/#contact',icon:'✳',description:'Focused online utilities that help people create, convert and get everyday work done.'},{name:'Platforms',slug:'platforms',url:'/#contact',icon:'⌘',description:'Digital destinations that connect people, businesses, creators and services.'},{name:'Softwares',slug:'softwares',url:'/#contact',icon:'▦',description:'Practical business systems that bring operations, information and teams together.'},{name:'AI',slug:'ai',url:'/#contact',icon:'◈',description:'Intelligent products and workflows exploring useful applications of artificial intelligence.'},{name:'Commerce',slug:'commerce',url:'/#contact',icon:'↗',description:'Online commerce experiences, digital stores and tools for modern businesses.'},{name:'Studio',slug:'studio',url:'/#contact',icon:'✺',description:'Creative technology, design experiences and digital media capabilities.'}], products:[{name:'RHN Tools',category:'COMMERCE',description:'An online commerce experience for hardware tools and sewing machine parts.',status:'Existing product',url:'/#products'},{name:'SHOMIC',category:'AI / CREATIVE',description:'A music creation platform exploring tools for making, shaping and sharing music.',status:'In development',url:'/#products'},{name:'Business Systems',category:'SOFTWARES',description:'A product family for inventory, customer relationships and business operations.',status:'Planned',url:''},{name:'Everyday Digital Tools',category:'TOOLS',description:'Useful browser-based utilities for documents, creators and productivity.',status:'Planned',url:''}], capabilities:[{title:'Tools that make work lighter.',tag:'MAKE',description:'Small, focused utilities for everyday tasks, creators and curious minds.',icon:'✳',tone:'violet'},{title:'Platforms that bring people together.',tag:'CONNECT',description:'Digital spaces designed around discovery, access and useful connections.',icon:'◎',tone:'orange'},{title:'Systems that help businesses move.',tag:'OPERATE',description:'Clearer workflows, connected information and practical business software.',icon:'▦',tone:'blue'},{title:'Creative technology with a pulse.',tag:'IMAGINE',description:'New ways to create, shape and experience digital media and music.',icon:'✺',tone:'pink'}], principles:[{title:'Useful first',description:'Start with real needs and make technology easier to use.'},{title:'Connected at the core',description:'Build shared foundations that help products work better together.'},{title:'Independent by design',description:'Give every product room to develop its own identity and experience.'},{title:'Always evolving',description:'Learn, improve and expand one meaningful product at a time.'}], theme:{accent:'#a7e66b',secondary:'#8b75ee',surface:'#ffffffb8',background:'#f5f7f3',text:'#17251d',glassBlur:18}, sectionVisibility:{intro:true,ecosystem:true,capabilities:true,roadmap:true,products:true,principles:true,contact:true}, seo:{title:'Creatarsh — Build. Design. Launch.',description:'A connected technology ecosystem across digital tools, platforms, business software, AI, commerce and creative technology.'}, navigation:[{label:'Ecosystem',url:'#ecosystem'},{label:'Explore',url:'#capabilities'},{label:'Products',url:'#products'},{label:'About',url:'#about'},{label:'Get in touch',url:'#contact'}] });
  if (!await Service.countDocuments()) await Service.insertMany([
    { title: 'Web Development', description: 'Fast, scalable websites and web applications.', icon: '</>', features: ['Responsive UI', 'Modern architecture', 'Deployment'], startingPrice: 15000, timeline: '1–4 weeks', order: 1 },
    { title: 'App Development', description: 'Cross-platform mobile apps built around your workflow.', icon: '▣', features: ['Android & iOS', 'API integration', 'App launch'], startingPrice: 25000, timeline: '3–8 weeks', order: 2 },
    { title: 'UI/UX Design', description: 'Clear, conversion-focused interfaces with a premium visual system.', icon: '✦', features: ['Wireframes', 'UI system', 'Prototype'], startingPrice: 8000, timeline: '1–2 weeks', order: 3 },
    { title: 'Branding & Design', description: 'Identity, social creatives and digital brand assets.', icon: '◇', features: ['Logo system', 'Brand kit', 'Social assets'], startingPrice: 5000, timeline: '3–10 days', order: 4 },
    { title: 'E-commerce', description: 'Complete stores with payments, inventory and admin systems.', icon: '□', features: ['Storefront', 'Payments', 'Manager panel'], startingPrice: 30000, timeline: '3–8 weeks', order: 5 },
    { title: 'Custom Systems', description: 'Business software tailored to the way your team works.', icon: '⌘', features: ['Custom workflow', 'Dashboard', 'Integrations'], startingPrice: 40000, timeline: '4–12 weeks', order: 6 }
  ]);
  if (!await ServicePackage.countDocuments()) await ServicePackage.insertMany([
    {code:'PRESENCE_499',name:'Online Presence Starter',price:499,bookingAmount:499,description:'A clean one-page business website.',features:['Responsive website','Business information','WhatsApp & Maps','Basic SEO','SSL/deployment','1 revision'],category:'Website',order:1},
    {code:'BUSINESS_1499',name:'Business Website',price:1499,bookingAmount:499,description:'A practical multi-page business website.',features:['Up to 5 pages','Contact form','Social links','Basic SEO','3 revisions'],category:'Website',order:2},
    {code:'PRO_2999',name:'Professional Website',price:2999,bookingAmount:999,description:'Premium custom website for growing businesses.',features:['Up to 8 pages','Premium responsive design','Gallery/testimonials','SEO','5 revisions'],category:'Website',order:3},
    {code:'DIGITAL_7999',name:'Business Digital Setup',price:7999,bookingAmount:1999,description:'Website plus essential digital setup.',features:['Professional website','Domain/hosting setup','WhatsApp','Google Business assistance','Analytics','30-day support'],category:'Digital Setup',order:4},
    {code:'GROWTH_14999',name:'Business Growth',price:14999,bookingAmount:2999,description:'Conversion-focused digital presence.',features:['Premium website','Advanced SEO','Lead workflow','WhatsApp automation','Analytics','60-day support'],category:'Growth',order:5},
    {code:'SOFTWARE_49999',name:'Custom Business Software',price:49999,bookingAmount:5000,description:'Custom business software starting at this price.',features:['Custom workflows','Dashboard','Database/API','Deployment planning'],category:'Software',order:6,startingAt:true},
    {code:'ERP_75000',name:'School ERP',price:75000,bookingAmount:7500,description:'School management platform starting package.',features:['Core ERP','Admin/teacher/parent/student workflows','Reports','Deployment planning'],category:'ERP',order:7,startingAt:true},
    {code:'CARE_499',name:'Monthly Care Plan · ₹499',price:499,bookingAmount:499,description:'Essential monthly website care.',features:['Minor content updates','Basic monitoring','Routine maintenance'],category:'Monthly Care',order:8,billingType:'MONTHLY'},
    {code:'CARE_999',name:'Monthly Care Plan · ₹999',price:999,description:'Standard monthly website care.',features:['Content updates','Monitoring','Routine maintenance','Basic support'],category:'Monthly Care',order:9,billingType:'MONTHLY'},
    {code:'CARE_1999',name:'Monthly Care Plan · ₹1,999',price:1999,bookingAmount:1999,description:'Priority monthly website care.',features:['Priority updates','Monitoring','Maintenance','Support','Minor improvements'],category:'Monthly Care',order:10,billingType:'MONTHLY'}
  ]);  if (!await ContractTemplate.countDocuments()) await ContractTemplate.insertMany([
    {code:'SMALL_WEBSITE',name:'Small Website Agreement',category:'Website',priceLabel:'₹499 / ₹1,499 / ₹2,999',description:'Standard agreement for starter, business and professional website packages.',scope:'Website design and development based on the selected package and approved requirements.',milestones:'Requirements & content; design/build; review & revisions; launch.',timeline:'Confirmed after requirements, content and access are received.',deliverables:['Website build','Responsive pages','Configured forms/integrations included in scope','Deployment handover'],ip:'Final paid deliverables are licensed/transferred as stated in the accepted proposal; Creatarsh pre-existing tools and third-party assets remain subject to their rights.',support:'Support follows the selected package and any active care plan.',acceptance:'Customer confirms acceptance in writing or through the customer portal after review.',termination:'Either party may terminate for material breach after reasonable notice; completed work and approved costs remain payable.'},
    {code:'BUSINESS_GROWTH',name:'Business Growth Agreement',category:'Growth',priceLabel:'₹7,999 / ₹14,999',description:'Agreement for Business Digital Setup and Business Growth packages.',scope:'Digital setup, website, analytics, lead workflow and other items listed in the accepted proposal.',milestones:'Discovery; implementation; review; launch; support handover.',timeline:'Set in the accepted proposal based on scope and dependencies.',deliverables:['Website/digital setup','Configured integrations in scope','Analytics/lead workflow where included','Handover and support'],ip:'Final paid custom deliverables are licensed/transferred as specified; third-party and pre-existing materials remain subject to their licenses.',support:'Package support period plus optional monthly care plan.',acceptance:'Acceptance follows customer review or production use with no material defect reported within the agreed review period.',termination:'Termination follows notice/cure where practical; completed work and non-refundable third-party costs remain payable.'},
    {code:'CUSTOM_SOFTWARE',name:'Custom Software Agreement',category:'Software',priceLabel:'₹50,000+',description:'Custom software development agreement for business systems and applications.',scope:'Detailed requirements, modules, integrations and exclusions are defined in the accepted proposal/specification.',milestones:'Discovery/specification; UI/architecture; development; testing; UAT; deployment; handover.',timeline:'Milestone dates are agreed after scope confirmation and may change for client dependencies or approved change requests.',deliverables:['Source/build or agreed deployment','Database/API components in scope','Documentation/handover','Testing and deployment support'],ip:'Ownership/licensing of custom work transfers only after agreed payments; Creatarsh retains rights in pre-existing libraries, generic components and know-how; third-party components remain under their licenses.',support:'Warranty/bug-fix period and ongoing support are defined in the proposal or maintenance plan.',acceptance:'Milestones are accepted after UAT or written approval; changes outside scope use change control.',termination:'Termination is governed by milestone status, payment for completed work, approved expenses and handling of confidential materials.'}
  ]);

}
if (!config.isProduction) mongoose.connection.once('connected',()=>seed().catch(()=>logger.error('seed_failed')));

// ---------- Public API ----------
healthRoutes(app,{isDatabaseReady:()=>dbReady&&identityReady()&&mongoose.connection.readyState===1,
  probe:()=>mongoose.connection.db.command({ping:1},{timeoutMS:1200})});
app.get('/api/health', (req, res) => res.json({ ok: true, database: dbReady, service: 'creatarsh-api' }));
app.get('/api/public/tools', handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Digital tools are temporarily unavailable because the database is not connected.' });
  try {
    const items = await Service.find({ active: true, isDigitalTool: true }).sort({ order: 1, createdAt: -1 }).lean();
    const tools = items.map(item => {
      const rawUrl = String(item.toolUrl || '').trim();
      const safeUrl = rawUrl.startsWith('/tools/') && !rawUrl.startsWith('//') && !rawUrl.includes('\\') && !rawUrl.split('/').includes('..') ? rawUrl : '';
      return {
        id: String(item._id), title: item.title, slug: item.slug || slugify(item.title),
        category: item.category || 'Digital Tools', description: item.description || '',
        icon: item.icon || '✦', badge: item.toolBadge || 'AVAILABLE NOW',
        buttonText: item.toolButtonText || 'Try now', audience: item.toolAudience || '',
        url: safeUrl, order: Number(item.order || 0)
      };
    }).filter(item => item.url);
    res.set('Cache-Control', 'no-store');
    res.json({ tools, count: tools.length });
  } catch (e) {
    res.status(503).json({ message: 'Digital tools are temporarily unavailable.' });
  }
}));

app.get('/api/public/payment-config',(req,res)=>res.json({provider:'razorpay',enabled:false,keyId:null,currency:'INR'}));

app.get('/api/public/pricing', handled(async (req,res) => { if (!dbReady) return res.status(503).json({message:'Pricing is temporarily unavailable because the database is not connected.'}); try { const packages=await ServicePackage.find({active:true}).sort({order:1}); res.json({version:'2026-10',currency:'INR',packages}); } catch(e){ res.status(503).json({message:'Pricing is temporarily unavailable.'}); } }));

app.post('/api/public/orders', handled(async (req,res) => res.status(410).json({message:'Please sign in and use the package booking flow.'})));
app.post('/api/customer/bookings', requireCustomer, handled(async (req,res) => {
  if (!dbReady) return res.status(503).json({message:'Booking is temporarily unavailable because the database is not connected.'});
  const b=req.body||{};
  if (!b.productCode || !b.terms || !b.privacy || !String(b.requirements||'').trim()) return res.status(400).json({message:'Package, requirements, Terms acceptance and Privacy acknowledgement are required.'});
  const product=await ServicePackage.findOne({code:String(b.productCode),active:true});
  if(!product) return res.status(400).json({message:'Invalid or unavailable package.'});
  try {
    const c=await Customer.findById(req.auth.sub);
    if(!c || !c.active) return res.status(401).json({message:'Customer account is unavailable.'});
    const requirements=String(b.requirements).trim();
    const business=String(b.company||c.company||'').trim();
    const o=await Order.create({
      orderId:id('ORD'), customer:c._id, productType:'SERVICE', productCode:product.code,
      productName:product.name, packagePrice:Math.max(0,Number(product.price||0)), bookingAmount:0,
      amount:0, status:'BOOKED', business, requirements,
      acceptedTermsVersion:b.termsVersion||'2026-10', privacyNoticeVersion:b.privacyVersion||'2026-10',
      notes:'Booking enquiry only. No online payment was collected.'
    });
    await Consent.create({customer:c._id,type:'TERMS',version:b.termsVersion||'2026-10',granted:true,source:'package-booking',grantedAt:new Date(),ip:req.ip});
    await Consent.create({customer:c._id,type:'PRIVACY_NOTICE',version:b.privacyVersion||'2026-10',granted:true,source:'package-booking',grantedAt:new Date(),ip:req.ip});
    if(b.marketingConsent===true||b.marketingConsent==='true'||b.marketingConsent==='on') await Consent.create({customer:c._id,type:'MARKETING',version:'2026-10',granted:true,source:'package-booking',grantedAt:new Date(),ip:req.ip});
    const lead=await Lead.create({
      enquiryId:id('ENQ'), name:c.name||'', company:business, email:c.email||'', whatsapp:String(b.phone||c.phone||''),
      projectType:product.name, budget:`₹${Number(product.price||0).toLocaleString('en-IN')} package`,
      requirements, customer:c._id, status:'NEW', workflowStage:'NEW LEAD',
      notes:`Booking enquiry ${o.orderId}. No online payment collected.`
    });
    await Notification.create({recipientType:'customer',recipient:c._id,title:'Booking enquiry received',message:`Your ${product.name} enquiry ${lead.enquiryId} has been received. Creatarsh will contact you to discuss scope, quotation, timeline and next steps.`,link:'/account'});
    res.status(201).json({ok:true,orderId:o.orderId,order:o,package:{code:product.code,name:product.name,price:Number(product.price||0)},enquiry:lead});
  } catch(e) { logger.error('booking_failed',{requestId:req.requestId}); res.status(400).json({message:'Could not create booking enquiry.'}); }
}));

app.get('/api/public/portfolio/:slug', handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Website content is temporarily unavailable because the database is not connected.' });
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    const items = await Portfolio.find({ active: true }).sort({ order: 1, createdAt: -1 });
    const match = items.find(x => String(x.title || '').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') === slug || String(x._id) === slug);
    if (!match) return res.status(404).json({ message: 'Portfolio project not found.' });
    res.json({ project: match, related: items.filter(x => String(x._id) !== String(match._id)).slice(0, 3) });
  } catch (e) { res.status(503).json({ message: 'Website content is temporarily unavailable.' }); }
}));

app.get('/api/public/content', handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Website content is temporarily unavailable.' });
  try {
    const [services, portfolio, testimonials, faqs, banners, site] = await Promise.all([
      Service.find({ active: true }).sort({ order: 1, createdAt: -1 }), Portfolio.find({ active: true }).sort({ order: 1, createdAt: -1 }),
      Testimonial.find({ approved: true }).sort({ order: 1 }), FAQ.find({ active: true }).sort({ order: 1 }), Banner.find({ active: true }).sort({ order: 1 }), Site.findOne({ key: 'main' })
    ]);
    res.json({ services, portfolio, testimonials, faqs, banners, site });
  } catch (e) { res.status(503).json({ message: 'Website content is temporarily unavailable.' }); }
}));
app.post('/api/public/leads', handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Project enquiry is temporarily unavailable. Please try again shortly.' });
  try {
    const b = req.body || {}; if (['name','email','requirements'].some(k=>typeof b[k]!=='string'||!b[k].trim())||b.name.length>80||b.email.length>254||b.requirements.length>4000||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return res.status(400).json({ message: 'Name, email and project requirements are required.' });
    let customer = null;
    try {
      const p = verifyToken(req, 'customer');
      if ((!legacyIdentity || (identityReady() && !await legacyIdentity.retired(p.sub))) &&
          await Customer.exists({_id:p.sub,active:true,email:b.email.trim().toLowerCase()})) customer = p.sub;
    } catch (_) {}
    const lead = await Lead.create({ enquiryId: id('CR'), name: String(b.name).trim(), company: b.company, email: String(b.email).trim().toLowerCase(), whatsapp: b.whatsapp, projectType: b.projectType, budget: b.budget, deadline: b.deadline, referenceUrl: b.referenceUrl, requirements: b.requirements, customer });
    res.status(201).json({ message: 'Project brief received.', enquiryId: lead.enquiryId });
  } catch (e) { res.status(400).json({ message: 'Could not create enquiry.' }); }
}));

// ---------- Auth ----------
app.post('/api/manager/login', limitAuth, handled(async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!username || !password || username.length>100 || Buffer.byteLength(password)>72) return res.status(400).json({ message: 'Username and password are required.' });
  try {
    if (!dbReady) return res.status(503).json({ message: 'Database is not connected. Please configure MONGODB_URI.' });
    let manager = await Manager.findOne({ username, active: true });
    if (!manager || !(await bcrypt.compare(password, manager.passwordHash))) return res.status(401).json({ message: 'Invalid manager credentials.' });
    manager.lastLoginAt = new Date();
    await manager.save();
    res.json({ token: signManager(manager), manager: { username: manager.username, role: manager.role } });
  } catch (e) { logger.error('manager_login_failed',{requestId:req.requestId}); res.status(500).json({ message: 'Manager login failed.' }); }
}));
app.get('/api/manager/me', requireManager, handled(async (req, res) => res.json({ manager: { username: req.auth.username, role: req.auth.role } })));
app.post('/api/manager/change-password', requireManager, handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Database is not connected.' });
  const current = String(req.body.currentPassword || ''), next = String(req.body.newPassword || ''); if (next.trim().length < 12 || Buffer.byteLength(next)>72 || Buffer.byteLength(current)>72) return res.status(400).json({ message: 'New password must be 12 to 72 bytes.' });
  const m = await Manager.findById(req.auth.sub); if (!m || !(await bcrypt.compare(current, m.passwordHash))) return res.status(401).json({ message: 'Current password is incorrect.' }); const updated=await Manager.updateOne({_id:m._id,active:true,passwordHash:m.passwordHash},{$set:{passwordHash:await bcrypt.hash(next,12)},$inc:{sessionVersion:1}});
  if(updated.modifiedCount!==1) return res.status(409).json({message:'Sign in again.'});
  res.json({ message: 'Password updated.' });
}));
app.post('/api/customer/register', limitAuth, handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Customer registration is temporarily unavailable.' });
  const name = String(req.body.name || '').trim(), email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
  if (!name || name.length>100 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.trim().length < 12 || Buffer.byteLength(password)>72) return res.status(400).json({ message: 'Name, valid email and a password of at least 12 characters are required.' });
  try { if (await Customer.findOne({ email })) return res.status(409).json({ message: 'An account with this email already exists.' }); const c = await Customer.create({ name, email, phone: req.body.phone, company: req.body.company, passwordHash: await bcrypt.hash(password, 12), lastLoginAt: new Date() }); const authToken=signCustomer(c); res.status(201).json({ token: authToken, accessToken: authToken, customer: { id: c._id, name: c.name, email: c.email, phone: c.phone, company: c.company }, user: { id: c._id, name: c.name, email: c.email, phone: c.phone, company: c.company } }); } catch (e) { res.status(400).json({ message: 'Could not create customer account.' }); }
}));
app.post('/api/customer/login', limitAuth, handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Customer login is temporarily unavailable. Please try again shortly.' });
  const email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
  if(!email||email.length>254||!password||Buffer.byteLength(password)>72) return res.status(401).json({message:'Invalid email or password.'});
  try { const c = await Customer.findOne({ email, active: true }); if (!c || (legacyIdentity && (!identityReady() || await legacyIdentity.retired(c._id))) || !(await bcrypt.compare(password, c.passwordHash))) return res.status(401).json({ message: 'Invalid email or password.' }); c.lastLoginAt = new Date(); await c.save(); const authToken=signCustomer(c); res.json({ token: authToken, accessToken: authToken, customer: { id: c._id, name: c.name, email: c.email, phone: c.phone, company: c.company }, user: { id: c._id, name: c.name, email: c.email, phone: c.phone, company: c.company } }); } catch (e) { res.status(500).json({ message: 'Customer login failed.' }); }
}));
app.get('/api/customer/me', requireCustomer, handled(async (req, res) => { const c = await Customer.findById(req.auth.sub).select('-passwordHash'); if (!c) return res.status(404).json({ message: 'Customer not found.' }); res.json({ customer: c }); }));
app.put('/api/customer/me', requireCustomer, handled(async (req, res) => { const c = await Customer.findByIdAndUpdate(req.auth.sub, { $set: { name: req.body.name, phone: req.body.phone, company: req.body.company } }, { returnDocument:'after' }).select('-passwordHash'); res.json({ customer: c }); }));

// ---------- Customer portal ----------
app.get('/api/customer/projects', requireCustomer, handled(async (req, res) => res.json(await Project.find({ customer: req.auth.sub }).sort({ createdAt: -1 }))));
app.get('/api/customer/quotes', requireCustomer, handled(async (req, res) => res.json(await Quote.find({ customer: req.auth.sub }).populate({path:'project',select:'name',match:{customer:req.auth.sub}}).sort({ createdAt: -1 }))));
app.get('/api/customer/invoices', requireCustomer, handled(async (req, res) => res.json(await Invoice.find({ customer: req.auth.sub }).populate({path:'project',select:'name',match:{customer:req.auth.sub}}).sort({ createdAt: -1 }))));
app.get('/api/customer/payments', requireCustomer, handled(async (req, res) => res.json(await Payment.find({ customer: req.auth.sub }).populate({path:'project',select:'name',match:{customer:req.auth.sub}}).sort({ createdAt: -1 }))));
app.get('/api/customer/notifications', requireCustomer, handled(async (req, res) => res.json(await Notification.find({ recipientType: 'customer', recipient: req.auth.sub }).sort({ createdAt: -1 }).limit(30))));
app.post('/api/customer/notifications/:id/read', requireCustomer, handled(async (req, res) => { await Notification.updateOne({ _id: req.params.id, recipientType: 'customer', recipient: req.auth.sub }, { read: true }); res.json({ ok: true }); }));

// ---------- Customer contracts & verified payments ----------
app.get('/api/customer/contracts',requireCustomer,handled(async(req,res)=>res.json(await Contract.find({customer:req.auth.sub}).populate({path:'project',select:'name projectId',match:{customer:req.auth.sub}}).sort({createdAt:-1}))));
app.post('/api/customer/contracts/:id/accept',requireCustomer,handled(async(req,res)=>{const c=await Contract.findOne({_id:req.params.id,customer:req.auth.sub});if(!c)return res.status(404).json({message:'Contract not found.'});if(c.status!=='SENT')return res.status(400).json({message:'This contract is not awaiting acceptance.'});c.status='ACCEPTED';c.acceptedAt=new Date();c.acceptedIp=req.ip;c.save();await Notification.create({recipientType:'customer',recipient:c.customer,title:'Contract accepted',message:`${c.title} has been accepted.`,link:'/account'});res.json(c);}));
const disabledPayment=(req,res)=>res.status(503).json({message:'Legacy payments are disabled.'});
app.post('/api/customer/payments/razorpay/order',requireCustomer,disabledPayment);
app.post('/api/customer/payments/razorpay/verify',requireCustomer,disabledPayment);
app.post('/api/webhooks/razorpay',disabledPayment);
app.post('/api/customer/tickets',requireCustomer,handled(async(req,res)=>{if(!dbReady)return res.status(503).json({message:'Support is temporarily unavailable.'}); if(!req.body.subject||!req.body.message)return res.status(400).json({message:'Subject and message are required.'}); if(!['WEBSITE','SOFTWARE','PAYMENT','DOMAIN','HOSTING','BUG','BILLING','OTHER'].includes(String(req.body.category||'OTHER').toUpperCase()))return res.status(400).json({message:'Invalid support category.'}); const t=await Ticket.create({ticketId:await ticketId(),customer:req.auth.sub,subject:String(req.body.subject).trim(),category:req.body.category||'GENERAL',priority:req.body.priority||'NORMAL',message:String(req.body.message).trim(),messages:[{senderType:'customer',sender:req.auth.sub,message:String(req.body.message).trim()}]}); return res.status(201).json(t);}));
app.post('/api/customer/tickets/:id/messages',requireCustomer,handled(async(req,res)=>{const t=await Ticket.findOne({_id:req.params.id,customer:req.auth.sub});if(!t)return res.status(404).json({message:'Ticket not found.'});if(t.messages.length>=100)return res.status(429).json({message:'Message limit reached.'});if(!req.body.message)return res.status(400).json({message:'Message is required.'});t.messages.push({senderType:'customer',sender:req.auth.sub,message:String(req.body.message).trim()});t.status='OPEN';await t.save();res.json(t);}));
app.get('/api/customer/approvals',requireCustomer,handled(async(req,res)=>res.json(await Approval.find({customer:req.auth.sub}).populate({path:'project',select:'name projectId',match:{customer:req.auth.sub}}).sort({createdAt:-1}))));
app.post('/api/customer/approvals/:id/respond',requireCustomer,handled(async(req,res)=>{const status=req.body.status==='APPROVED'?'APPROVED':'CHANGES_REQUESTED';const a=await Approval.findOneAndUpdate({_id:req.params.id,customer:req.auth.sub,status:'PENDING'},{status,comment:String(req.body.comment||'').trim(),actedAt:new Date()},{returnDocument:'after'});if(!a)return res.status(404).json({message:'Approval request not found.'});res.json(a);}));
app.get('/api/customer/documents',requireCustomer,handled(async(req,res)=>res.json(await Document.find({customer:req.auth.sub}).populate({path:'project',select:'name',match:{customer:req.auth.sub}}).sort({createdAt:-1}))));
app.get('/api/customer/privacy/requests',requireCustomer,handled(async(req,res)=>res.json(await PrivacyRequest.find({customer:req.auth.sub}).sort({createdAt:-1}))));
app.post('/api/customer/privacy/requests',requireCustomer,handled(async(req,res)=>{if(!['ACCESS','CORRECTION','DELETION','WITHDRAW_CONSENT','COMPLAINT'].includes(req.body.type))return res.status(400).json({message:'Invalid privacy request type.'});const r=await PrivacyRequest.create({requestId:id('PRV'),customer:req.auth.sub,type:req.body.type,details:req.body.details||''});res.status(201).json(r);}));
app.get('/api/customer/consents',requireCustomer,handled(async(req,res)=>res.json(await Consent.find({customer:req.auth.sub}).sort({createdAt:-1}))));
app.post('/api/customer/consents',requireCustomer,handled(async(req,res)=>{if(!req.body.type||!req.body.version)return res.status(400).json({message:'Consent type and version are required.'});const c=await Consent.create({customer:req.auth.sub,type:req.body.type,version:req.body.version,granted:req.body.granted!==false,source:'customer-portal',grantedAt:req.body.granted!==false?new Date():null,withdrawnAt:req.body.granted===false?new Date():null});res.status(201).json(c);}));
app.get('/api/customer/profile/export',requireCustomer,handled(async(req,res)=>{
  const filter={customer:req.auth.sub};
  const customer=await Customer.findById(filter.customer).select('name email phone company createdAt').lean();
  const result={exportedAt:new Date(),customer};
  const sets={orders:Order,projects:Project,quotes:Quote,invoices:Invoice,payments:Payment,
    tickets:Ticket,consents:Consent,privacyRequests:PrivacyRequest};
  let bytes=0;
  for(const [key,model] of Object.entries(sets)) {
    result[key]=[];
    const cursor=model.find(filter).sort({_id:1}).batchSize(10).lean().cursor();
    try {
      for await(const item of cursor) {
        bytes+=Buffer.byteLength(JSON.stringify(item));
        if(bytes>4*1024*1024||result[key].length>=1000)
          return res.status(413).json({message:'Request an assisted export from support.'});
        result[key].push(item);
      }
    } finally {await cursor.close();}
  }
  res.attachment('creatarsh-profile.json').json(result);
}));

app.get('/api/manager/workflow', requireAdmin, handled(async (req,res)=>{const stages=['NEW LEAD','QUALIFIED','QUOTE','PROPOSAL','ACCEPTED','CONTRACT','PAYMENT','PROJECT','DELIVERY','APPROVAL','COMPLETED','MAINTENANCE'];const [leads,orders,projects,payments,invoices]=await Promise.all([Lead.find().populate('customer','name email company').sort({createdAt:-1}),Order.find().populate('customer','name email company').sort({createdAt:-1}),Project.find().populate('customer','name email company').sort({createdAt:-1}),Payment.find().sort({createdAt:-1}),Invoice.find().sort({createdAt:-1})]);res.json({stages,leads,orders,projects,payments,invoices});}));
app.get('/api/manager/contracts/templates',requireAdmin,handled(async(req,res)=>res.json(await ContractTemplate.find().sort({createdAt:1}))));
app.put('/api/manager/contracts/templates/:id',requireAdmin,handled(async(req,res)=>{const t=await ContractTemplate.findByIdAndUpdate(req.params.id,req.body,{returnDocument:'after'});if(!t)return res.status(404).json({message:'Template not found.'});res.json(t);}));
app.get('/api/manager/contracts',requireAdmin,handled(async(req,res)=>res.json(await Contract.find().populate('customer','name email company').populate('project','name projectId').populate('template','name code').sort({createdAt:-1}))));
app.post('/api/manager/contracts',requireAdmin,handled(async(req,res)=>{const t=await ContractTemplate.findById(req.body.template);if(!t)return res.status(404).json({message:'Contract template not found.'});const customer=await Customer.findById(req.body.customer);if(!customer)return res.status(400).json({message:'Customer is required.'});const c=await Contract.create({contractId:id('CTR'),template:t._id,customer:customer._id,project:req.body.project||null,title:req.body.title||t.name,customerDetails:{name:customer.name,email:customer.email,phone:customer.phone,company:customer.company,address:req.body.address||''},scope:req.body.scope||t.scope,price:Number(req.body.price||0),priceLabel:req.body.priceLabel||t.priceLabel,milestones:req.body.milestones||t.milestones,timeline:req.body.timeline||t.timeline,deliverables:req.body.deliverables||t.deliverables,ip:req.body.ip||t.ip,support:req.body.support||t.support,acceptance:req.body.acceptance||t.acceptance,termination:req.body.termination||t.termination,status:req.body.status||'SENT'});await Notification.create({recipientType:'customer',recipient:customer._id,title:'New contract ready',message:`${c.title} is available for your review.`,link:'/account'});res.status(201).json(c);}));
app.put('/api/manager/contracts/:id',requireAdmin,(req,res)=>res.status(410).json({message:'Legacy financial changes are retired.'}));

app.get('/api/manager/dashboard', requireManager, handled(async (req,res)=>{
  const [services,faqs,banners]=await Promise.all([Service.countDocuments(),FAQ.countDocuments(),Banner.countDocuments()]);
  res.json({services,faqs,banners,workspace:config.identityEnabled});
}));
app.get('/api/manager/customers', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Customer.find().select('-passwordHash').sort({ createdAt: -1 }) : [])));
app.get('/api/manager/leads', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Lead.find().populate('customer', 'name email').sort({ createdAt: -1 }) : [])));
app.put('/api/manager/leads/:id', requireAdmin, handled(async (req, res) => { const lead = await Lead.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status, notes: req.body.notes } }, { returnDocument:'after' }).populate('customer', 'name email'); res.json(lead); }));
app.post('/api/manager/leads/:id/convert', requireAdmin, handled(async (req, res) => {
  const lead = await Lead.findById(req.params.id); if (!lead) return res.status(404).json({ message: 'Lead not found.' }); let customer = lead.customer ? await Customer.findById(lead.customer) : await Customer.findOne({ email: lead.email });
  if (!customer) return res.status(400).json({ message: 'This lead has no customer account. Ask the client to register first or create the customer account from the Customers section.' });
  const project = await Project.create({ projectId: id('PRJ'), customer: customer._id, lead: lead._id, name: req.body.name || lead.projectType || 'New Project', description: lead.requirements, value: Number(req.body.value || 0), status: 'PLANNING', progress: 0 });
  lead.customer = customer._id; lead.status = 'WON'; await lead.save(); await Notification.create({ recipientType: 'customer', recipient: customer._id, title: 'Project created', message: `Your Creatarsh project “${project.name}” has been created.`, link: '/account' }); res.status(201).json(project);
}));
app.get('/api/manager/projects', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Project.find().populate('customer', 'name email company').sort({ createdAt: -1 }) : [])));
app.post('/api/manager/projects', requireAdmin, handled(async (req, res) => { if (!dbReady) return res.status(503).json({ message: 'Database is not connected.' }); if (!req.body.name) return res.status(400).json({ message: 'Project name is required.' }); const p = await Project.create({ projectId: id('PRJ'), customer: req.body.customer, name: req.body.name, description: req.body.description, value: Number(req.body.value || 0), status: req.body.status || 'PLANNING', progress: Number(req.body.progress || 0), startDate: req.body.startDate || null, dueDate: req.body.dueDate || null, notes: req.body.notes }); if (p.customer) await Notification.create({ recipientType: 'customer', recipient: p.customer, title: 'New project', message: `Your project “${p.name}” is now available in your account.`, link: '/account' }); res.status(201).json(p); }));
app.put('/api/manager/projects/:id', requireAdmin, handled(async (req, res) => { const p = await Project.findByIdAndUpdate(req.params.id, { $set: { name: req.body.name, description: req.body.description, status: req.body.status, progress: Number(req.body.progress || 0), value: Number(req.body.value || 0), startDate: req.body.startDate || null, dueDate: req.body.dueDate || null, notes: req.body.notes } }, { returnDocument:'after' }).populate('customer', 'name email'); res.json(p); }));
app.get('/api/manager/quotes', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Quote.find().populate('customer', 'name email').populate('project', 'name').sort({ createdAt: -1 }) : [])));
app.post('/api/manager/quotes', requireAdmin, handled(async (req, res) => { if (!dbReady) return res.status(503).json({ message: 'Database is not connected.' }); const items = Array.isArray(req.body.items) ? req.body.items : []; if (!validItems(items)) return res.status(400).json({ message: 'At least one valid quotation item is required.' }); const totals = calc(items, req.body.discount, req.body.gst); const q = await Quote.create({ quoteId: id('QUO'), customer: req.body.customer, project: req.body.project || null, items, discount: Number(req.body.discount || 0), gst: Number(req.body.gst ?? 18), ...totals, status: req.body.status || 'SENT', validUntil: req.body.validUntil || null, notes: req.body.notes }); if (q.customer) await Notification.create({ recipientType: 'customer', recipient: q.customer, title: 'New quotation', message: `Quotation ${q.quoteId} is ready to review.`, link: '/account' }); res.status(201).json(q); }));
app.put('/api/manager/quotes/:id', requireAdmin, (req,res)=>res.status(410).json({message:'Legacy financial changes are retired.'}));
app.post('/api/customer/quotes/:id/respond', requireCustomer, handled(async (req, res) => { const q = await Quote.findOneAndUpdate({ _id: req.params.id, customer: req.auth.sub, status:'SENT' }, { status: req.body.status === 'ACCEPTED' ? 'ACCEPTED' : 'REJECTED' }, { returnDocument:'after' }); if (!q) return res.status(404).json({ message: 'Quotation not found.' }); res.json(q); }));
app.get('/api/manager/invoices', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Invoice.find().populate('customer', 'name email').populate('project', 'name').sort({ createdAt: -1 }) : [])));
app.post('/api/manager/invoices', requireAdmin, (req,res)=>res.status(410).json({message:'Legacy financial changes are retired.'}));
app.get('/api/manager/payments', requireAdmin, handled(async (req, res) => res.json(dbReady ? await Payment.find().populate('customer', 'name email').populate('project', 'name').sort({ createdAt: -1 }) : [])));
app.post('/api/manager/payments', requireAdmin, (req,res)=>res.status(410).json({message:'Legacy financial changes are retired.'}));

app.get('/api/manager/tickets',requireAdmin,handled(async(req,res)=>res.json(await Ticket.find().populate('customer','name email company').sort({createdAt:-1}))));
app.put('/api/manager/tickets/:id',requireAdmin,handled(async(req,res)=>{const t=await Ticket.findById(req.params.id);if(!t)return res.status(404).json({message:'Ticket not found.'});if(req.body.status)t.status=req.body.status;if(req.body.message)t.messages.push({senderType:'manager',sender:req.auth.sub,message:String(req.body.message).trim()});await t.save();if(t.customer)await Notification.create({recipientType:'customer',recipient:t.customer,title:`Support update · ${t.ticketId}`,message:'Your support ticket has a new update.',link:'/account'});res.json(t);}));
app.get('/api/manager/approvals',requireAdmin,handled(async(req,res)=>res.json(await Approval.find().populate('customer','name email').populate('project','name projectId').sort({createdAt:-1}))));
app.post('/api/manager/approvals',requireAdmin,handled(async(req,res)=>{if(!req.body.project||!req.body.customer||!req.body.title)return res.status(400).json({message:'Project, customer and title are required.'});const a=await Approval.create({project:req.body.project,customer:req.body.customer,type:req.body.type||'DELIVERABLE',title:req.body.title,version:req.body.version||'1.0'});await Notification.create({recipientType:'customer',recipient:req.body.customer,title:'Approval required',message:`${a.title} is ready for your review.`,link:'/account'});res.status(201).json(a);}));
app.get('/api/manager/activity',requireAdmin,handled(async(req,res)=>{const [consents,notifications,privacy]=await Promise.all([Consent.find().populate('customer','name email company').sort({createdAt:-1}).limit(100),Notification.find().sort({createdAt:-1}).limit(100),PrivacyRequest.find().populate('customer','name email company').sort({createdAt:-1}).limit(100)]);res.json({consents,notifications,privacy});}));
app.get('/api/manager/privacy/requests',requireAdmin,handled(async(req,res)=>res.json(await PrivacyRequest.find().populate('customer','name email company').sort({createdAt:-1}))));
app.put('/api/manager/privacy/requests/:id',requireAdmin,handled(async(req,res)=>{const r=await PrivacyRequest.findByIdAndUpdate(req.params.id,{$set:{status:req.body.status,response:req.body.response,resolvedAt:['COMPLETED','REJECTED'].includes(req.body.status)?new Date():null}},{returnDocument:'after'});if(!r)return res.status(404).json({message:'Privacy request not found.'});res.json(r);}));
app.get('/api/manager/orders',requireAdmin,handled(async(req,res)=>res.json(await Order.find().populate('customer','name email company').sort({createdAt:-1}))));
app.put('/api/manager/orders/:id',requireAdmin,(req,res)=>res.status(410).json({message:'Legacy financial changes are retired.'}));
app.get('/api/manager/documents',requireAdmin,handled(async(req,res)=>res.json(await Document.find().populate('customer','name email').populate('project','name').sort({createdAt:-1}))));
app.post('/api/manager/documents',requireAdmin,handled(async(req,res)=>{const d=await Document.create({documentId:id('DOC'),customer:req.body.customer,project:req.body.project||null,name:req.body.name,type:req.body.type||'OTHER',url:req.body.url,version:req.body.version||'1.0',createdBy:req.auth.username});if(d.customer)await Notification.create({recipientType:'customer',recipient:d.customer,title:'New document',message:`${d.name} is available in your account.`,link:'/account'});res.status(201).json(d);}));

// ---------- Service catalogue ----------
app.get('/api/manager/catalogue', requireManager, handled(async (req,res)=>res.json(await ServicePackage.find().sort({order:1,createdAt:-1}))));
app.post('/api/manager/catalogue', requireManager, handled(async (req,res)=>{ const d={...req.body,price:Number(req.body.price||0),bookingAmount:Number(req.body.bookingAmount||499),order:Number(req.body.order||0),active:req.body.active!==false,billingType:req.body.billingType||'ONE_TIME',startingAt:!!req.body.startingAt,features:cleanArray(req.body.features)}; if(!d.code||!d.name||d.price<0)return res.status(400).json({message:'Code, name and valid price are required.'}); res.status(201).json(await ServicePackage.create(d)); }));
app.put('/api/manager/catalogue/:id', requireManager, handled(async (req,res)=>{ const d={...req.body}; if(d.price!==undefined)d.price=Number(d.price); if(d.order!==undefined)d.order=Number(d.order); if(d.features!==undefined)d.features=cleanArray(d.features); if(d.active!==undefined)d.active=d.active==='true'||d.active===true; if(d.startingAt!==undefined)d.startingAt=d.startingAt==='true'||d.startingAt===true; const x=await ServicePackage.findByIdAndUpdate(req.params.id,d,{returnDocument:'after'}); if(!x)return res.status(404).json({message:'Catalogue item not found.'}); res.json(x); }));
app.delete('/api/manager/catalogue/:id', requireManager, handled(async (req,res)=>{await ServicePackage.findByIdAndDelete(req.params.id);res.json({ok:true});}));

// ---------- CMS generic CRUD ----------
const cms = { services: Service, portfolio: Portfolio, testimonials: Testimonial, faq: FAQ, banners: Banner };
for (const [key, Model] of Object.entries(cms)) {
  app.get(`/api/manager/${key}`, requireManager, handled(async (req, res) => res.json(await Model.find().sort({ order: 1, createdAt: -1 }))));
  app.post(`/api/manager/${key}`, requireManager, handled(async (req, res) => { const d = { ...req.body }; if (key === 'services' || key === 'portfolio') { d.features = cleanArray(d.features); d.technologies = cleanArray(d.technologies); d.media = cleanArray(d.media); d.results = cleanArray(d.results); } if (key === 'services') { d.slug = d.slug || slugify(d.title); d.deliverables = cleanArray(d.deliverables); d.designTypes = cleanArray(d.designTypes); d.offers = cleanArray(d.offers); d.packages = cleanPackages(d.packages); d.isDigitalTool = d.isDigitalTool === true || d.isDigitalTool === 'true'; const toolPath = cleanToolPath(d.toolUrl); if (toolPath === null) return res.status(400).json({ message: 'Tool launch URL must be a safe internal path beginning with /tools/.' }); d.toolUrl = toolPath; d.toolButtonText = String(d.toolButtonText || 'Try now').slice(0, 32); d.toolBadge = String(d.toolBadge || 'AVAILABLE NOW').slice(0, 32); d.toolAudience = String(d.toolAudience || '').slice(0, 120); } const item = await Model.create(d); res.status(201).json(item); }));
  app.put(`/api/manager/${key}/:id`, requireManager, handled(async (req, res) => { const d = { ...req.body }; if (key === 'services' || key === 'portfolio') { d.features = cleanArray(d.features); d.technologies = cleanArray(d.technologies); d.media = cleanArray(d.media); d.results = cleanArray(d.results); } if (key === 'services') { d.slug = d.slug || slugify(d.title); d.deliverables = cleanArray(d.deliverables); d.designTypes = cleanArray(d.designTypes); d.offers = cleanArray(d.offers); d.packages = cleanPackages(d.packages); d.isDigitalTool = d.isDigitalTool === true || d.isDigitalTool === 'true'; const toolPath = cleanToolPath(d.toolUrl); if (toolPath === null) return res.status(400).json({ message: 'Tool launch URL must be a safe internal path beginning with /tools/.' }); d.toolUrl = toolPath; d.toolButtonText = String(d.toolButtonText || 'Try now').slice(0, 32); d.toolBadge = String(d.toolBadge || 'AVAILABLE NOW').slice(0, 32); d.toolAudience = String(d.toolAudience || '').slice(0, 120); } const item = await Model.findByIdAndUpdate(req.params.id, d, { returnDocument:'after' }); if (!item) return res.status(404).json({ message: 'Item not found.' }); res.json(item); }));
  app.delete(`/api/manager/${key}/:id`, requireManager, handled(async (req, res) => { await Model.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));
}
app.get('/api/manager/site', requireManager, handled(async (req, res) => res.json(await Site.findOne({ key: 'main' }) || {})));
app.put('/api/manager/site', requireManager, handled(async (req, res) => {
  if (!dbReady) return res.status(503).json({ message: 'Database is not connected.' });
  const allowed = ['heroTitle','heroText','heroEyebrow','heroCtaLabel','heroCtaUrl','productsTitle','productsText','valueIntro','ecosystemTitle','ecosystemText','capabilitiesTitle','capabilitiesText','roadmapTitle','roadmapText','principlesTitle','contactTitle','contactText','pricingTitle','pricingText','footerText','email','whatsapp','phone','instagram','linkedin','youtube','github','announcement','aboutText','logoUrl','divisions','products','capabilities','principles','theme','sectionVisibility','seo','navigation'];
  const payload = {};
  for (const key of allowed) if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) payload[key] = req.body[key];
  for (const key of ['divisions','products','capabilities','principles','navigation']) if (payload[key] !== undefined && (!Array.isArray(payload[key]) || payload[key].length > 50)) return res.status(400).json({ message: `${key} must be an array with no more than 50 items.` });
  for (const key of ['theme','sectionVisibility','seo']) if (payload[key] !== undefined && (!payload[key] || typeof payload[key] !== 'object' || Array.isArray(payload[key]))) return res.status(400).json({ message: `${key} must be an object.` });
  if (payload.logoUrl && !String(payload.logoUrl).startsWith('/') && !/^https:\/\//i.test(payload.logoUrl)) return res.status(400).json({ message: 'Logo must use a site-relative path or HTTPS URL.' });
  const updated = await Site.findOneAndUpdate({ key: 'main' }, { $set: payload, $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument:'after', runValidators: true });
  res.json(updated);
}));

// ---------- Error / start ----------
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found.' }));
app.use((err, req, res, next) => {
  if (err.code === 'CORS_ORIGIN_DENIED') return res.status(403).json({ message: 'Origin not allowed.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request too large.' });
  if(err.status===415||err.status===413||err.name==='CastError'||err.name==='ValidationError'||err instanceof URIError)
    return res.status([415,413].includes(err.status)?err.status:400).json({message:'Invalid request.'});
  logger.error('handler_error',{requestId:req.requestId});
  if (res.headersSent) return res.destroy();
  res.status(500).json({ message: 'Something went wrong on the server.' });
});
if (require.main === module) {
  const host = config.isProduction ? '0.0.0.0' : '127.0.0.1';
  const server=app.listen(PORT,host,()=>logger.info('listening'));
  server.requestTimeout=30000;
  server.headersTimeout=10000;
  server.maxRequestsPerSocket=200;
  process.once('SIGTERM',()=>{
    dbReady=false;
    server.close(()=>mongoose.disconnect().catch(()=>logger.error('disconnect_failed')));
    setTimeout(()=>process.exit(1),25000).unref();
  });
}
module.exports = app;
