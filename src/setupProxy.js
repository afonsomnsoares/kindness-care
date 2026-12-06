const handler = require('../api/contact');

// The React dev server does not run Vercel functions. This forwards the
// same /api/contact path to the function used in production.
module.exports = function setupProxy(app) {
  app.post('/api/contact', (req, res, next) => {
    const chunks = [];
    req.on('data', (chunk) => {
      chunks.push(chunk);
      if (Buffer.concat(chunks).length > 16 * 1024) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ success: false, message: 'Payload too large' }));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (res.writableEnded) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        req.body = raw ? JSON.parse(raw) : {};
      } catch {
        req.body = {};
      }
      Promise.resolve(handler(req, res)).catch(next);
    });
    req.on('error', next);
  });
};
