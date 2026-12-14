'use strict';
// /plan is retired from the Express app (Chuck, Dec 8, 2026, 5:50 PM ET: "Why
// are we even keeping plan? That should remain with Tern."). On Vercel, the two
// redirects in vercel.json send /plan and /plan/ straight to the Tern form with
// a 307. The local Express app has no /plan route any more, so it returns 404.
// Replaces the smoke test "GET /plan renders 200 HTML".
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');
const site = require('../config/site');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const TERN = 'https://app.tern.travel/public/forms/gavAix0aLb2kpNxgR-T-zw/responses/new';

const PAGES = [
  '/', '/about', '/guide', '/china', '/royal-caribbean', '/disney-cruise-line',
  '/disney-world', '/theme-parks', '/universal', '/sports', '/compliance',
  '/privacy', '/links', '/this-page-does-not-exist',
];

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

test('vercel.json keeps both 307 redirects, /plan and /plan/, to the exact Tern URL', () => {
  const vercel = JSON.parse(read('vercel.json'));
  for (const source of ['/plan', '/plan/']) {
    const matches = vercel.redirects.filter((r) => r.source === source);
    assert.equal(matches.length, 1, `${source} redirect count`);
    assert.equal(matches[0].destination, TERN, `${source} destination`);
    assert.equal(matches[0].permanent, false, `${source} must stay 307`);
  }
  const raw = read('vercel.json');
  assert.ok(raw.includes(`{ "source": "/plan", "destination": "${TERN}", "permanent": false },`));
  assert.ok(raw.includes(`{ "source": "/plan/", "destination": "${TERN}", "permanent": false }`));
});

test('the Express app no longer renders the plan page', async () => {
  for (const p of ['/plan', '/plan/']) {
    const res = await fetch(base + p, { redirect: 'manual' });
    assert.equal(res.status, 404, p);
    const body = await res.text();
    assert.doesNotMatch(body, /plan-hero|id="plan-form"/, p);
  }
  assert.ok(!fs.existsSync(path.join(ROOT, 'views/pages/plan.njk')), 'plan.njk deleted');
  assert.ok(!fs.existsSync(path.join(ROOT, 'views/partials/faq.njk')), 'faq.njk deleted');
  assert.doesNotMatch(read('routes/index.js'), /router\.get\('\/plan'/);
});

test('the default consultation link is /plan, one 307 hop to Tern', () => {
  assert.equal(site.links.consultation, '/plan');
});

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (/\.(njk|js|json|txt|xml|html)$/i.test(ent.name)) out.push(full);
  }
  return out;
}

test('no template or email links to a plan URL other than /plan or the Tern URL', () => {
  const bad = [];
  for (const file of walk(ROOT)) {
    const rel = path.relative(ROOT, file);
    if (rel.startsWith('test' + path.sep) || rel === 'vercel.json') continue;
    const src = fs.readFileSync(file, 'utf8');
    // href="/plan/", href=".../plan/...", a double slash, or /plan/plan
    for (const m of src.matchAll(/href=["'`]([^"'`]*\/plan\/[^"'`]*)["'`]/g)) {
      bad.push(`${rel}: ${m[1]}`);
    }
    for (const m of src.matchAll(/href=["'`]([^"'`]*\/\/plan[^"'`]*)["'`]/g)) {
      bad.push(`${rel}: ${m[1]}`);
    }
    // any absolute earnedescape /plan URL must be exactly https://earnedescape.agency/plan
    for (const m of src.matchAll(/https?:\/\/(?:www\.)?earnedescape\.agency\/plan[^\s"'`<)]*/g)) {
      if (m[0] !== 'https://earnedescape.agency/plan') bad.push(`${rel}: ${m[0]}`);
    }
    // Tern form links, if any template links straight to Tern, must be the exact form URL
    for (const m of src.matchAll(/https:\/\/app\.tern\.travel[^\s"'`<)]*/g)) {
      if (m[0] !== TERN) bad.push(`${rel}: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, [], `plan links with another hop:\n${bad.join('\n')}`);
});

test('every rendered consultation link points to /plan', async () => {
  const bad = [];
  for (const p of PAGES) {
    const body = await (await fetch(base + p)).text();
    for (const m of body.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>/g)) {
      const href = m[1];
      if (/plan/i.test(href) && !/travelpass|plans\//i.test(href) && href !== '/plan' && href !== TERN) {
        bad.push(`${p}: ${href}`);
      }
    }
  }
  assert.deepEqual(bad, [], `unexpected plan link targets:\n${bad.join('\n')}`);
});

test('/plan is out of the sitemap and its generator, and robots.txt blocks /cdn-cgi/, /api/, and /plan', () => {
  assert.doesNotMatch(read('public/sitemap.xml'), /earnedescape\.agency\/plan</);
  assert.doesNotMatch(read('scripts/generate-sitemap.js'), /loc: '\/plan'/);
  const robots = read('public/robots.txt');
  const lastStar = robots.slice(robots.lastIndexOf('User-agent: *'));
  assert.match(lastStar, /^Disallow: \/cdn-cgi\/$/m);
  assert.match(lastStar, /^Disallow: \/api\/$/m);
  assert.match(lastStar, /^Disallow: \/plan$/m);
  assert.equal(site.brand.cotibUrl, 'https://www.cotib.com');
});
