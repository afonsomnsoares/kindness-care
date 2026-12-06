/**
 * Both website forms (Contactos and Pousadas) post here.
 * The function validates the request and sends the email through the
 * Kindness & Care mailbox (Google Workspace), with no form service in between.
 */
const nodemailer = require('nodemailer');

const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
const hits = new Map();

const SUBJECT_LABELS = {
  'apoio-domiciliario': 'Apoio Domiciliário',
  enfermagem: 'Enfermagem e Reabilitação',
  medicina: 'Assistência Médica',
  cuidador: 'Apoio ao Cuidador',
  'pos-parto': 'Apoio Pós-Parto',
  pousadas: 'Pousadas de Portugal',
  longevidade: 'Kindness Longevity',
  academia: 'Kindness Academy',
  comunidade: 'Kindness Community',
  outro: 'Outro',
  geral: 'Geral',
  cuidados: 'Cuidados',
  'assistencia-medica': 'Assistência Médica',
  'apoio-cuidador': 'Apoio ao Cuidador',
};

const ALLOWED_SUBJECTS = new Set(Object.keys(SUBJECT_LABELS));

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function clean(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLength);
}

function oneLine(value, maxLength = 200) {
  return clean(value, maxLength).replace(/[\r\n]+/g, ' ');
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

function mailbox() {
  const user = oneLine(process.env.SMTP_USER || 'geral@kindnesscare.pt', 200);
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!user || !pass) return null;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;
  return {
    user,
    transporter: nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure,
      auth: { user, pass },
    }),
  };
}

function buildMail(body) {
  const name = oneLine(body.nome || body.name, 120);
  const email = oneLine(body.email, 200);
  const phone = oneLine(body.telefone || body.phone || body.contacto, 40);
  const message = clean(body.mensagem || body.message || body.servico, 4000);
  const subject = oneLine(body.assunto || body.subject, 80);
  const isPousadas = body._type === 'pousadas';

  const lines = isPousadas
    ? [
      `Nome: ${name}`,
      `Email: ${email}`,
      `Telefone: ${phone}`,
      `País: ${oneLine(body.pais, 8) || '—'}`,
      `Pousada: ${oneLine(body.pousada, 160) || '—'}`,
      `Check-in: ${oneLine(body.check_in, 20) || '—'}`,
      `Check-out: ${oneLine(body.check_out, 20) || '—'}`,
      '',
      'Serviço solicitado:',
      message || '—',
    ]
    : [
      `Nome: ${name}`,
      `Email: ${email}`,
      `Telefone: ${phone}`,
      `Assunto: ${SUBJECT_LABELS[subject] || subject || '—'}`,
      body.urgencia === 'hoje' ? 'Quando: precisa de apoio hoje' : 'Quando: pedido de informação',
      '',
      'Mensagem:',
      message || '—',
    ];

  if (oneLine(body.lang, 5) === 'en') {
    lines.push('', 'Idioma do site: inglês');
  }

  return {
    replyTo: email,
    subject: (isPousadas
      ? `Pedido Pousadas de Portugal - ${name}`
      : `Novo contacto do site - ${name}${subject ? ` (${SUBJECT_LABELS[subject] || subject})` : ''}`
    ).slice(0, 200),
    text: lines.join('\n'),
  };
}

async function handler(req, res) {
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

  if (clean(body.website)) {
    return json(res, 200, { success: true });
  }

  const name = clean(body.nome || body.name, 120);
  const email = clean(body.email, 200);
  const phone = clean(body.telefone || body.phone || body.contacto, 40);
  const message = clean(body.mensagem || body.message || body.servico, 4000);
  const subject = clean(body.assunto || body.subject, 80);
  const isPousadas = body._type === 'pousadas';

  if (!name || !isEmail(email) || !phone) {
    return json(res, 400, { success: false, message: 'Invalid form data' });
  }
  if (!isPousadas && !message) {
    return json(res, 400, { success: false, message: 'Invalid form data' });
  }
  if (!isPousadas && !ALLOWED_SUBJECTS.has(subject)) {
    return json(res, 400, { success: false, message: 'Invalid subject' });
  }
  if (isPousadas && !clean(body.pousada, 160)) {
    return json(res, 400, { success: false, message: 'Invalid form data' });
  }
  if (body.consent !== true) {
    return json(res, 400, { success: false, message: 'Consent required' });
  }

  const turnstileOk = await verifyTurnstile(
    clean(body['cf-turnstile-response'], 4000),
    process.env.TURNSTILE_SECRET_KEY || ''
  );
  if (!turnstileOk) {
    return json(res, 400, { success: false, message: 'Anti-spam verification failed' });
  }

  const mail = mailbox();
  if (!mail) {
    console.error('SMTP_PASS is not configured');
    return json(res, 500, { success: false, message: 'Mail service unavailable' });
  }

  const letter = buildMail(body);

  try {
    await mail.transporter.sendMail({
      from: { name: 'Kindness & Care', address: mail.user },
      to: process.env.MAIL_TO || 'geral@kindnesscare.pt',
      replyTo: letter.replyTo,
      subject: letter.subject,
      text: letter.text,
    });
    return json(res, 200, { success: true });
  } catch (error) {
    console.error('Form submission failed:', error.message);
    return json(res, 502, { success: false, message: 'Could not send message' });
  }
}

module.exports = handler;
module.exports.buildMail = buildMail;
