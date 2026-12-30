const express = require('express');
const nunjucks = require('nunjucks');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const site = require('./config/site');

const app = express();
app.set('trust proxy', 1);

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://www.googletagmanager.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https://www.googletagmanager.com', 'https://www.google-analytics.com'],
      mediaSrc: ["'self'"],
      connectSrc: ["'self'", 'https://challenges.cloudflare.com', 'https://www.google-analytics.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'],
      frameSrc: ["'self'", 'https://challenges.cloudflare.com'],
    },
  },
}));

app.use(compression());

// Rate limiting: form posts and /api/* only. Pages and static files stay
// unlimited, because one page load is about 15 requests and a site wide limit
// gave real visitors 429s after 6 or 7 pages.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use((req, res, next) => (req.method === 'POST' || req.path === '/api' || req.path.startsWith('/api/') ? limiter(req, res, next) : next()));

// Body parsing for forms (JSON + urlencoded for safety)
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

// Dynamic CSS bundling in development mode
if (process.env.NODE_ENV !== 'production') {
  app.get('/css/main.bundle.css', (req, res) => {
    try {
      const fs = require('fs');
      const cssDir = path.join(__dirname, 'public', 'css');
      const mainCssPath = path.join(cssDir, 'main.css');
      const mainCssContent = fs.readFileSync(mainCssPath, 'utf8');

      const importRegex = /@import\s+['"]([^'"]+)['"];/g;
      let match;
      let bundledCss = `/* Dynamic Developer CSS Bundle */\n\n`;

      while ((match = importRegex.exec(mainCssContent)) !== null) {
        const importFile = match[1].split('?')[0];
        const importFilePath = path.join(cssDir, importFile);

        if (fs.existsSync(importFilePath)) {
          bundledCss += `/* --- ${importFile} --- */\n`;
          bundledCss += fs.readFileSync(importFilePath, 'utf8') + '\n\n';
        }
      }

      res.setHeader('Content-Type', 'text/css');
      res.send(bundledCss);
    } catch (err) {
      console.error('Dynamic CSS bundling error:', err);
      res.status(500).send('/* CSS Bundling Error */');
    }
  });
}

// Static files
const downloadsDir = path.join(__dirname, 'public', 'downloads') + path.sep;
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1y' : 0,
  setHeaders(res, filePath) {
    if (filePath.startsWith(downloadsDir)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
  },
}));

app.get(['/linktree', '/linktree/'], (req, res) => {
  res.sendFile(path.join(__dirname, 'linktree', 'index.html'));
});

// Nunjucks templating
nunjucks.configure(path.join(__dirname, 'views'), {
  autoescape: true,
  express: app,
  watch: process.env.NODE_ENV !== 'production',
});
app.set('view engine', 'njk');

// Routes
app.use('/', require('./routes/redirect'));
app.use('/', require('./routes/consent-region'));
app.use('/', require('./routes/index'));

// 404 handler
app.use((req, res) => {
  res.status(404).render('pages/404.njk', { site, title: 'Page Not Found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('pages/404.njk', { site, title: 'Server Error' });
});

module.exports = app;
