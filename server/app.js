import 'dotenv/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import dns from 'node:dns';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { MongoClient, ObjectId } from 'mongodb';
import { isRequestStatus, validateRequest } from './validation.js';

const app = express();
const cookieName = 'recoveryhub_admin';
const sessionDurationMs = 8 * 60 * 60 * 1000;
const sessionDurationSeconds = sessionDurationMs / 1000;
const requestCollectionName = 'recovery_requests';
let mongoClientPromise;

const configuredDnsServers = process.env.MONGODB_DNS_SERVERS
  ?.split(',')
  .map((server) => server.trim())
  .filter(Boolean);

if (configuredDnsServers?.length) {
  try {
    dns.setServers(configuredDnsServers);
  } catch (error) {
    console.error('Configured MongoDB DNS servers are invalid.');
  }
}

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}
app.use(express.json({ limit: '8kb' }));

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function getMongoClient() {
  if (!process.env.MONGODB_URI) {
    const error = new Error('Database is not configured.');
    error.statusCode = 503;
    throw error;
  }

  if (!mongoClientPromise) {
    try {
      const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
      mongoClientPromise = client.connect().catch((cause) => {
        mongoClientPromise = undefined;
        const error = new Error('Database is unavailable. Check the MongoDB URI, network access list, and server logs.');
        error.statusCode = 503;
        error.cause = cause;
        throw error;
      });
    } catch (cause) {
      const error = new Error('Database is unavailable. Check the MongoDB URI and server logs.');
      error.statusCode = 503;
      error.cause = cause;
      throw error;
    }
  }

  return mongoClientPromise;
}

async function getRequestsCollection() {
  const client = await getMongoClient();
  return client.db().collection(requestCollectionName);
}

function hasAdminConfig() {
  return Boolean(
    process.env.ADMIN_EMAIL &&
    process.env.ADMIN_PASSWORD &&
    process.env.SESSION_SECRET &&
    process.env.SESSION_SECRET.length >= 32
  );
}

function equalSecret(actual, expected) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

function createSessionToken(email) {
  const payload = Buffer.from(JSON.stringify({
    email,
    expiresAt: Date.now() + sessionDurationMs
  })).toString('base64url');
  const signature = createHmac('sha256', process.env.SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readSessionToken(req) {
  const cookie = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));

  if (!cookie) return null;

  const token = cookie.slice(cookieName.length + 1);
  const separator = token.lastIndexOf('.');
  if (separator < 1) return null;

  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expectedSignature = createHmac('sha256', process.env.SESSION_SECRET || '')
    .update(payload)
    .digest('base64url');
  if (!equalSecret(signature, expectedSignature)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    return data.email === adminEmail && data.expiresAt > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  if (!hasAdminConfig()) {
    return res.status(503).json({ error: 'Admin login is not configured on the server.' });
  }
  if (!readSessionToken(req)) {
    return res.status(401).json({ error: 'Sign in to continue.' });
  }
  return next();
}

function setSessionCookie(res, token) {
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: sessionDurationMs,
    path: '/'
  });
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' }
});

const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' }
});

const defaultSettings = {
  whatsappNumber: '919982706764',
  whatsappMessage: 'Hi RecoveryHub support, mujhe apni account request/payment ke baare mein help chahiye.',
  telegramUrl: 'https://t.me/PriyaIDHelp',
  upiId: 'bharatpe2e0n0z8f9n94389@unitype',
  paymentAmount: '499',
  merchantName: 'RECOVERY HUB'
};

async function getSettingsCollection() {
  const client = await getMongoClient();
  return client.db().collection('app_settings');
}

async function getPublicSettings() {
  const collection = await getSettingsCollection();
  const settings = await collection.findOne({ key: 'public_settings' });
  if (!settings) return defaultSettings;
  const { key: _key, updatedAt: _updatedAt, _id: _id, ...values } = settings;
  return { ...defaultSettings, ...values };
}

app.get('/api/health', asyncRoute(async (_req, res) => {
  const client = await getMongoClient();
  await client.db().command({ ping: 1 });
  res.json({ status: 'ok' });
}));

app.get('/api/settings', asyncRoute(async (_req, res) => {
  res.json({ settings: await getPublicSettings() });
}));

async function updateSettings(req, res) {
  const whatsappNumber = typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim().replace(/\D/g, '') : '';
  const whatsappMessage = typeof req.body?.whatsappMessage === 'string' ? req.body.whatsappMessage.trim() : '';
  const telegramUrl = typeof req.body?.telegramUrl === 'string' ? req.body.telegramUrl.trim() : '';
  const upiId = typeof req.body?.upiId === 'string' ? req.body.upiId.trim() : '';
  const paymentAmount = typeof req.body?.paymentAmount === 'string' ? req.body.paymentAmount.trim() : '';
  const merchantName = typeof req.body?.merchantName === 'string' ? req.body.merchantName.trim() : '';

  if (!/^\d{8,15}$/.test(whatsappNumber)) return res.status(400).json({ error: 'Enter a WhatsApp number with country code (8–15 digits).' });
  if (whatsappMessage.length < 5 || whatsappMessage.length > 500) return res.status(400).json({ error: 'Enter a WhatsApp message between 5 and 500 characters.' });
  try {
    const parsedTelegramUrl = new URL(telegramUrl);
    const telegramHost = parsedTelegramUrl.hostname.toLowerCase();
    if (!['https:', 'http:'].includes(parsedTelegramUrl.protocol) || !['t.me', 'telegram.me', 'telegram.org'].includes(telegramHost)) {
      return res.status(400).json({ error: 'Enter a valid Telegram link.' });
    }
  } catch {
    return res.status(400).json({ error: 'Enter a valid Telegram link.' });
  }
  if (!upiId || upiId.length > 120) return res.status(400).json({ error: 'Enter a valid UPI ID.' });
  if (!/^\d+(?:\.\d{1,2})?$/.test(paymentAmount)) return res.status(400).json({ error: 'Enter a valid payment amount.' });
  if (!merchantName || merchantName.length > 80) return res.status(400).json({ error: 'Enter a valid merchant name.' });

  const settings = { whatsappNumber, whatsappMessage, telegramUrl, upiId, paymentAmount, merchantName };
  const collection = await getSettingsCollection();
  await collection.updateOne(
    { key: 'public_settings' },
    { $set: { ...settings, updatedAt: new Date() }, $setOnInsert: { key: 'public_settings' } },
    { upsert: true }
  );

  res.json({ settings });
}

app.patch('/api/settings', requireAdmin, asyncRoute(updateSettings));
app.post('/api/settings', requireAdmin, asyncRoute(updateSettings));

app.post('/api/auth/login', loginLimiter, (req, res) => {
  if (!hasAdminConfig()) {
    return res.status(503).json({ error: 'Admin login is not configured on the server.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const configuredEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const emailMatches = equalSecret(email, configuredEmail);
  const passwordMatches = equalSecret(password, process.env.ADMIN_PASSWORD);

  if (!emailMatches || !passwordMatches) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  setSessionCookie(res, createSessionToken(configuredEmail));
  return res.json({ user: { email: configuredEmail } });
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
  const session = readSessionToken(req);
  return res.json({ user: { email: session.email } });
});

app.post('/api/auth/me', requireAdmin, (req, res) => {
  const session = readSessionToken(req);
  return res.json({ user: { email: session.email } });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(cookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });
  return res.status(204).end();
});

app.post('/api/requests', submissionLimiter, asyncRoute(async (req, res) => {
  const validation = validateRequest(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const document = {
    ...validation.value,
    status: 'Needs review',
    consentedAt: new Date(),
    createdAt: new Date()
  };
  const collection = await getRequestsCollection();
  const result = await collection.insertOne(document);

  return res.status(201).json({
    request: {
      id: result.insertedId.toString(),
      createdAt: document.createdAt.toISOString()
    }
  });
}));

app.post('/api/submit-request', submissionLimiter, asyncRoute(async (req, res) => {
  const validation = validateRequest(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const utr = typeof req.body?.utr === 'string' ? req.body.utr.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{6,35}$/.test(utr)) {
    return res.status(400).json({ error: 'Enter a valid UTR or transaction reference ID.' });
  }

  const document = {
    ...validation.value,
    utr,
    status: 'Needs review',
    paymentStatus: 'Pending',
    paymentSubmittedAt: new Date(),
    consentedAt: new Date(),
    createdAt: new Date()
  };
  const collection = await getRequestsCollection();
  const result = await collection.insertOne(document);

  return res.status(201).json({
    request: {
      id: result.insertedId.toString(),
      createdAt: document.createdAt.toISOString()
    }
  });
}));

app.patch('/api/requests/:id/payment', submissionLimiter, asyncRoute(async (req, res) => {
  const { id } = req.params;
  const utr = typeof req.body?.utr === 'string' ? req.body.utr.trim().toUpperCase() : '';

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!/^[A-Z0-9]{6,35}$/.test(utr)) {
    return res.status(400).json({ error: 'Enter a valid UTR or transaction reference ID.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        utr,
        paymentStatus: 'Pending',
        paymentSubmittedAt: new Date()
      }
    }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({
    paymentStatus: 'Pending',
    requestId: id
  });
}));

app.post('/api/requests/:id/payment', submissionLimiter, asyncRoute(async (req, res) => {
  const utr = typeof req.body?.utr === 'string' ? req.body.utr.trim().toUpperCase() : '';
  const { id } = req.params;

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!/^[A-Z0-9]{6,35}$/.test(utr)) {
    return res.status(400).json({ error: 'Enter a valid UTR or transaction reference ID.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { utr, paymentStatus: 'Pending', paymentSubmittedAt: new Date() } }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({ paymentStatus: 'Pending', requestId: id });
}));

app.post('/api/payment', submissionLimiter, asyncRoute(async (req, res) => {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  const utr = typeof req.body?.utr === 'string' ? req.body.utr.trim().toUpperCase() : '';

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!/^[A-Z0-9]{6,35}$/.test(utr)) {
    return res.status(400).json({ error: 'Enter a valid UTR or transaction reference ID.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { utr, paymentStatus: 'Pending', paymentSubmittedAt: new Date() } }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({ paymentStatus: 'Pending', requestId: id });
}));

app.patch('/api/requests/:id/payment-status', requireAdmin, asyncRoute(async (req, res) => {
  const { id } = req.params;
  const { paymentStatus } = req.body || {};

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!['Pending', 'Confirmed', 'Rejected'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'Choose a valid payment status.' });
  }

  const collection = await getRequestsCollection();
  const existing = await collection.findOne(
    { _id: new ObjectId(id) },
    { projection: { utr: 1, paymentStatus: 1 } }
  );
  if (!existing?.utr) {
    return res.status(404).json({ error: 'Payment request was not found.' });
  }
  if (['Confirmed', 'Rejected'].includes(existing.paymentStatus)) {
    return res.status(409).json({ error: 'This payment status is final and cannot be changed.' });
  }

  const result = await collection.findOneAndUpdate(
    {
      _id: new ObjectId(id),
      utr: { $exists: true },
      paymentStatus: { $nin: ['Confirmed', 'Rejected'] }
    },
    {
      $set: {
        paymentStatus,
        paymentStatusUpdatedAt: new Date()
      }
    },
    { returnDocument: 'after' }
  );

  if (!result) {
    return res.status(404).json({ error: 'Payment request was not found.' });
  }

  return res.json({
    requestId: result._id.toString(),
    paymentStatus
  });
}));

app.post('/api/requests/:id/payment-status', requireAdmin, asyncRoute(async (req, res) => {
  const { id } = req.params;
  const { paymentStatus } = req.body || {};

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!['Pending', 'Confirmed', 'Rejected'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'Choose a valid payment status.' });
  }

  const collection = await getRequestsCollection();
  const existing = await collection.findOne(
    { _id: new ObjectId(id) },
    { projection: { utr: 1, paymentStatus: 1 } }
  );
  if (!existing?.utr) {
    return res.status(404).json({ error: 'Payment request was not found.' });
  }
  if (['Confirmed', 'Rejected'].includes(existing.paymentStatus)) {
    return res.status(409).json({ error: 'This payment status is final and cannot be changed.' });
  }

  await collection.updateOne(
    { _id: new ObjectId(id), utr: { $exists: true } },
    { $set: { paymentStatus, paymentStatusUpdatedAt: new Date() } }
  );

  return res.json({ requestId: id, paymentStatus });
}));

app.post('/api/payment-status', requireAdmin, asyncRoute(async (req, res) => {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  const { paymentStatus } = req.body || {};

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!['Pending', 'Confirmed', 'Rejected'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'Choose a valid payment status.' });
  }

  const collection = await getRequestsCollection();
  const existing = await collection.findOne(
    { _id: new ObjectId(id) },
    { projection: { utr: 1, paymentStatus: 1 } }
  );
  if (!existing?.utr) {
    return res.status(404).json({ error: 'Payment request was not found.' });
  }
  if (['Confirmed', 'Rejected'].includes(existing.paymentStatus)) {
    return res.status(409).json({ error: 'This payment status is final and cannot be changed.' });
  }

  await collection.updateOne(
    { _id: new ObjectId(id), utr: { $exists: true } },
    { $set: { paymentStatus, paymentStatusUpdatedAt: new Date() } }
  );

  return res.json({ requestId: id, paymentStatus });
}));

app.get('/api/requests/:id/status', asyncRoute(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }

  const collection = await getRequestsCollection();
  const document = await collection.findOne(
    { _id: new ObjectId(id) },
    { projection: { platform: 1, username: 1, issue: 1, fullName: 1, mobileNumber: 1, status: 1, utr: 1, paymentStatus: 1, paymentSubmittedAt: 1, createdAt: 1 } }
  );

  if (!document) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({
    request: {
      id: document._id.toString(),
      platform: document.platform,
      username: document.username,
      issue: document.issue,
      fullName: document.fullName,
      mobileNumber: document.mobileNumber,
      serviceStatus: document.status,
      utr: document.utr || null,
      paymentStatus: document.paymentStatus || (document.utr ? 'Pending' : 'Not submitted'),
      paymentSubmittedAt: document.paymentSubmittedAt?.toISOString?.() || null,
      createdAt: document.createdAt.toISOString()
    }
  });
}));

app.get('/api/requests', requireAdmin, asyncRoute(async (_req, res) => {
  const collection = await getRequestsCollection();
  const documents = await collection.find(
    {},
    { projection: { platform: 1, username: 1, issue: 1, fullName: 1, mobileNumber: 1, suspendedDate: 1, followersRange: 1, verified: 1, status: 1, utr: 1, paymentStatus: 1, paymentSubmittedAt: 1, createdAt: 1 } }
  ).sort({ createdAt: -1 }).limit(500).toArray();

  return res.json({
    requests: documents.map((document) => ({
      id: document._id.toString(),
      platform: document.platform,
      username: document.username,
      issue: document.issue,
      fullName: document.fullName,
      mobileNumber: document.mobileNumber,
      suspendedDate: document.suspendedDate,
      followersRange: document.followersRange,
      verified: document.verified,
      utr: document.utr || null,
      paymentStatus: document.paymentStatus || null,
      paymentSubmittedAt: document.paymentSubmittedAt?.toISOString?.() || null,
      status: document.status,
      createdAt: document.createdAt.toISOString()
    }))
  });
}));

app.patch('/api/requests/:id/status', requireAdmin, asyncRoute(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!isRequestStatus(status)) {
    return res.status(400).json({ error: 'Choose a valid request status.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status } },
    { returnDocument: 'after', projection: { platform: 1, username: 1, issue: 1, fullName: 1, mobileNumber: 1, suspendedDate: 1, followersRange: 1, verified: 1, status: 1, utr: 1, paymentStatus: 1, paymentSubmittedAt: 1, createdAt: 1 } }
  );

  if (!result) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  const document = result;
  return res.json({
    request: {
      id: document._id.toString(),
      platform: document.platform,
      username: document.username,
      issue: document.issue,
      fullName: document.fullName,
      mobileNumber: document.mobileNumber,
      suspendedDate: document.suspendedDate,
      followersRange: document.followersRange,
      verified: document.verified,
      utr: document.utr || null,
      paymentStatus: document.paymentStatus || null,
      paymentSubmittedAt: document.paymentSubmittedAt?.toISOString?.() || null,
      status: document.status,
      createdAt: document.createdAt.toISOString()
    }
  });
}));

app.post('/api/requests/:id/status', requireAdmin, asyncRoute(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!isRequestStatus(status)) {
    return res.status(400).json({ error: 'Choose a valid request status.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status } },
    { returnDocument: 'after' }
  );

  if (!result) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({ requestId: id, status });
}));

app.post('/api/request-status', requireAdmin, asyncRoute(async (req, res) => {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  const { status } = req.body || {};
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!isRequestStatus(status)) {
    return res.status(400).json({ error: 'Choose a valid request status.' });
  }

  const collection = await getRequestsCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { status } }
  );
  if (result.matchedCount === 0) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({ requestId: id, status });
}));

app.get('/api/request-status', asyncRoute(async (req, res) => {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }

  const collection = await getRequestsCollection();
  const document = await collection.findOne(
    { _id: new ObjectId(id) },
    { projection: { platform: 1, username: 1, issue: 1, status: 1, utr: 1, paymentStatus: 1, paymentSubmittedAt: 1, createdAt: 1 } }
  );
  if (!document) {
    return res.status(404).json({ error: 'Request was not found.' });
  }

  return res.json({
    request: {
      id: document._id.toString(),
      platform: document.platform,
      username: document.username,
      issue: document.issue,
      serviceStatus: document.status,
      utr: document.utr || null,
      paymentStatus: document.paymentStatus || (document.utr ? 'Pending' : 'Not submitted'),
      paymentSubmittedAt: document.paymentSubmittedAt?.toISOString?.() || null,
      createdAt: document.createdAt.toISOString()
    }
  });
}));

app.use((error, _req, res, _next) => {
  const diagnostic = [error.name, error.cause?.name, error.cause?.code]
    .filter((value) => typeof value === 'string' && value)
    .join(':');
  console.error('API request failed:', diagnostic || 'Error');
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const message = statusCode === 503 || statusCode < 500
    ? error.message
    : 'The server could not complete the request.';
  return res.status(statusCode).json({ error: message });
});

export default app;
