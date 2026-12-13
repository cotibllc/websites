const fs = require('fs');
const path = require('path');
const site = require('../config/site');

const baseUrl = site.siteUrl;

const urls = [
  // /showcase is unlisted (noindex) and must stay out of this list.

  { loc: '/', priority: '1.0', changefreq: 'weekly' },
  // Disney adjacency rule (Chuck, Oct 12 and Dec 12, 2026): a Disney URL never
  // sits next to another supplier's URL (/universal, /royal-caribbean).
  // Guarded by test/theme-parks-reframe.test.js.
  { loc: '/royal-caribbean', priority: '0.9', changefreq: 'monthly' },
  { loc: '/theme-parks', priority: '0.8', changefreq: 'monthly' },
  { loc: '/universal', priority: '0.8', changefreq: 'monthly' },
  { loc: '/sports', priority: '0.8', changefreq: 'monthly' },
  { loc: '/disney-cruise-line', priority: '0.85', changefreq: 'monthly' },
  { loc: '/disney-world', priority: '0.8', changefreq: 'monthly' },
  { loc: '/china', priority: '0.8', changefreq: 'monthly' },
  { loc: '/guide', priority: '0.7', changefreq: 'monthly' },
  { loc: '/about', priority: '0.7', changefreq: 'monthly' },
  { loc: '/compliance', priority: '0.4', changefreq: 'yearly' },
  { loc: '/privacy', priority: '0.3', changefreq: 'yearly' },
];

const today = new Date().toISOString().split('T')[0];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${baseUrl}${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

const out = path.join(__dirname, '../public/sitemap.xml');
fs.writeFileSync(out, xml, 'utf8');
console.log(`Sitemap written to ${out}`);
