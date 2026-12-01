/**
 * Serverless proxy for the contact + Pousadas forms.
 *
 * The Web3Forms access key lives here (server-side only) instead of in the
 * browser bundle. This function also does the validation and rate limiting
 * that cannot be trusted to client-side code.
 */
const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
const hits = new Map();

const ALLOWED_SUBJECTS = new Set([
  'geral',
  'cuidados',
  'enfermagem',
  'assistencia-medica',
  'apoio-cuidador',
  'pos-parto',
  'pousadas',
  'outro',
]);

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function clean(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

async function verifyTurnstile(token, secret) {
  if (!secret) return true;
  if (!token) return false;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
    });
    const result = await response.json();
    return Boolean(result.success);
  } catch {
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { success: false, message: 'Method not allowed' });
  }

  const origin = req.headers.origin;
  const allowedOrigin = process.env.CORS_ORIGIN || 'https://www.kindnesscare.pt';
  if (origin && origin !== allowedOrigin && !origin.startsWith('http://localhost:')) {
    return json(res, 403, { success: false, message: 'Origin not allowed' });
  }

  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return json(res, 413, { success: false, message: 'Payload too large' });
  }

  const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
  const ip = clientIp(req);

  if (rateLimited(ip)) {
    return json(res, 429, { success: false, message: 'Too many requests' });
  }

  // Honeypot: bots fill it; pretend success without sending anything.
  if (clean(body.website)) {
    return json(res, 200, { success: true });
  }

  const name = clean(body.nome || body.name, 120);
  const email = clean(body.email, 200);
  const message = clean(body.mensagem || body.message, 4000);
  const subject = clean(body.assunto || body.subject, 80);
  const isPousadas = body._type === 'pousadas';

  if (!name || !isEmail(email) || (!message && !isPousadas)) {
    return json(res, 400, { success: false, message: 'Invalid form data' });
  }
  if (subject && !ALLOWED_SUBJECTS.has(subject)) {
    return json(res, 400, { success: false, message: 'Invalid subject' });
  }
  if (body.consent !== true) {
    return json(res, 400, { success: false, message: 'Consent required' });
  }
  if (isPousadas && !clean(body.telefone || body.phone, 40)) {
    return json(res, 400, { success: false, message: 'Phone required' });
  }

  const turnstileOk = await verifyTurnstile(
    clean(body['cf-turnstile-response'], 4000),
    process.env.TURNSTILE_SECRET_KEY || ''
  );
  if (!turnstileOk) {
    return json(res, 400, { success: false, message: 'Anti-spam verification failed' });
  }

  const accessKey = process.env.WEB3FORMS_ACCESS_KEY;
  if (!accessKey) {
    console.error('WEB3FORMS_ACCESS_KEY is not configured');
    return json(res, 500, { success: false, message: 'Mail service unavailable' });
  }

  const finalSubject = isPousadas
    ? `Pedido Pousadas de Portugal - ${name}`
    : `Novo Contacto Website - ${name}${subject ? ` (${subject})` : ''}`;

  try {
    const response = await fetch(WEB3FORMS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: accessKey,
        subject: finalSubject.slice(0, 200),
        from_name: 'Kindness & Care',
        replyto: email,
        email,
        botcheck: false,
        lang: clean(body.lang, 5) === 'en' ? 'en' : 'pt',
        nome: name,
        assunto: subject,
        mensagem: message,
        telefone: clean(body.telefone || body.phone, 40),
      }),
    });
    const result = await response.json();
    if (!result.success) throw new Error(result.message || 'Web3Forms error');
    return json(res, 200, { success: true });
  } catch (error) {
    console.error('Form submission failed:', error.message);
    return json(res, 502, { success: false, message: 'Could not send message' });
  }
};
