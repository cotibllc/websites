'use strict';
// Locks the Dec 6, 2026 RC lead-magnet copy: /guide subhead and 5-page
// line, the three email templates, the two-sentence disclosure, the fee
// line, and the hello@ from address for those three emails only.
process.env.NODE_ENV = 'production';
delete process.env.PUBLIC_BASE_URL;
delete process.env.SITE_URL;

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');
const { getTemplates } = require('../lib/guide-emails');
const { getGuide } = require('../config/guides');

const FEE_LINE = 'Trips booked through my suppliers are planned at no extra fee.';
const DISCLOSURE =
  'Earned Escape is run by Chuck (Charles Betancourt), Independent Advisor, an affiliate of Castle Dreams Travel. Earned Escape is operated by COTIB Adventures LLC.';
const POSTAL = 'COTIB Adventures LLC, 155 Willowbrook Blvd, Ste 110 #8741, Wayne NJ 07470, United States';
const SUBHEAD =
  'Learn the five mistakes first-time cruisers make most, and how to pick the right ship, plan your dining, and sort the logistics so you can relax.';
const PAGE_COUNT =
  'Includes a dining tier table, a packing list, and how to work out your own beverage package break-even. Free, 5 pages, sent straight to your inbox.';
const META =
  'Get the free guide to the five mistakes first-time cruisers make, and how to avoid them.';
const DASH = /[\u2013\u2014]/;
const OLD_FEE = /No fee, no pressure|A free 30-minute planning call|zero planning fee|costs nothing/i;

const templates = getTemplates('rc');
const guide = getGuide('rc');
const token = 'test-token';
const rendered = {
  delivery: templates.delivery.html({ name: 'Alex', guide, token }),
  day3: templates.day3.html({ name: 'Alex', token }),
  day7: templates.day7.html({ name: 'Alex', token }),
};

function stripTags(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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

test('PDF path stays the live downloads filename', () => {
  assert.equal(guide.pdfPath, '/downloads/5-mistakes-first-time-cruisers-make.pdf');
  const pdf = path.join(__dirname, '..', 'public', 'downloads', '5-mistakes-first-time-cruisers-make.pdf');
  assert.ok(fs.existsSync(pdf), 'guide PDF missing');
  assert.ok(fs.statSync(pdf).size > 10000);
});

test('Email 1 subject, PDF button, /guide text link, and signature', () => {
  assert.equal(
    templates.delivery.subject,
    "Here's your guide! (Plus the one cruise mistake that drives me crazy)",
  );
  assert.match(
    rendered.delivery,
    /href="https:\/\/earnedescape\.agency\/downloads\/5-mistakes-first-time-cruisers-make\.pdf"/,
  );
  assert.match(rendered.delivery, />Download The Guide</);
  assert.match(rendered.delivery, /href="https:\/\/earnedescape\.agency\/guide"/);
  assert.match(rendered.delivery, />earnedescape\.agency\/guide</);
  const text = stripTags(rendered.delivery);
  assert.match(text, /after 25\+ years in IT management/);
  assert.match(text, /Chuck Betancourt/);
  assert.match(text, /Earned Escape by COTIB Adventures LLC/);
  assert.doesNotMatch(rendered.delivery, OLD_FEE);
  assert.doesNotMatch(rendered.delivery, DASH);
});

test('Email 2 subject, ship-first body, and signature', () => {
  assert.equal(templates.day3.subject, 'Quick question about your cruise plans...');
  const text = stripTags(rendered.day3);
  assert.match(text, /your first decision should be the ship/);
  assert.match(text, /On modern cruise lines like Royal Caribbean, the ship is the destination/);
  assert.match(text, /Chuck Betancourt/);
  assert.doesNotMatch(rendered.day3, /Disney/i);
  assert.doesNotMatch(rendered.day3, OLD_FEE);
  assert.doesNotMatch(rendered.day3, DASH);
});

test('Email 3 preview, fee line, /plan CTA, and signature', () => {
  assert.equal(templates.day7.subject, "Let's get the logistics out of the way");
  assert.equal(templates.day7.preview, 'A 30-minute planning call with me, zero pressure.');
  const text = stripTags(rendered.day7);
  assert.match(text, new RegExp(FEE_LINE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, /There's zero pressure/);
  assert.match(rendered.day7, /href="https:\/\/earnedescape\.agency\/plan"/);
  assert.match(rendered.day7, />Reserve My Planning Call</);
  assert.match(text, /Chuck Betancourt/);
  assert.doesNotMatch(rendered.day7, /No fee, no pressure/);
  assert.doesNotMatch(rendered.day7, /A free 30-minute planning call/);
  assert.doesNotMatch(rendered.day7, /zero planning fee|costs nothing/i);
  assert.doesNotMatch(rendered.day7, DASH);
});

test('all three emails share the locked footer, signed unsubscribe, and reply fallback', () => {
  for (const [name, html] of Object.entries(rendered)) {
    const text = stripTags(html);
    assert.match(text, new RegExp(DISCLOSURE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), name);
    assert.match(text, new RegExp(POSTAL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), name);
    assert.match(html, /\/unsubscribe\?t=test-token/, name);
    assert.match(text, /Rather not get these follow-up emails\?/, name);
    assert.match(text, /or just reply "unsubscribe" and I'll take you off the list/, name);
    assert.doesNotMatch(html, DASH, name);
  }
});

test('from addresses: RC lead magnet uses hello@; booking and other guides stay put', () => {
  const src = fs.readFileSync(path.join(__dirname, '../routes/index.js'), 'utf8');
  assert.match(src, /^const FROM_EMAIL = 'Chuck Betancourt <cbetancourt@castledreamstravel\.com>';$/m);
  assert.match(src, /^const GUIDE_FROM_EMAIL = 'Chuck Betancourt <guide@earnedescape\.agency>';$/m);
  assert.match(src, /^const RC_GUIDE_FROM_EMAIL = 'Chuck Betancourt <hello@earnedescape\.agency>';$/m);
  assert.match(src, /const leadFrom = guide\.id === 'rc' \? RC_GUIDE_FROM_EMAIL : GUIDE_FROM_EMAIL;/);
});

test('GET /guide shows the locked subhead, 5-page line, and meta', async () => {
  const res = await fetch(base + '/guide');
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, new RegExp(SUBHEAD.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(body, new RegExp(PAGE_COUNT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(body, /Free, 6 pages/);
  assert.doesNotMatch(body, /hidden failure points that ruin family vacations/);
  assert.match(body, new RegExp(META.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(body, DASH);
  // Form disclosure is unchanged.
  assert.match(
    body,
    /Earned Escape is operated by COTIB Adventures LLC and is an affiliate of Castle Dreams Travel through Charles Betancourt, Independent Advisor\./,
  );
});

test('RC footer address and unsubscribe use #666 or darker, not #777', () => {
  for (const [name, html] of Object.entries(rendered)) {
    assert.doesNotMatch(html, /font-size: 12px; color: #777/, name);
    assert.match(html, /font-size: 12px; color: #666/, name);
  }
});

test('the sitemap and its generator list /guide', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '../public/sitemap.xml'), 'utf8'), /<loc>https:\/\/earnedescape\.agency\/guide<\/loc>/);
  assert.match(fs.readFileSync(path.join(__dirname, '../scripts/generate-sitemap.js'), 'utf8'), /loc: '\/guide'/);
});

test('initial HTML on /guide and /china does not expose /downloads/ PDF links', async () => {
  for (const route of ['/guide', '/china']) {
    const res = await fetch(base + route);
    assert.equal(res.status, 200, route);
    const body = await res.text();
    assert.match(body, /id="guide-pdf-link"/, route);
    assert.match(body, /data\.pdfPath/, route);
    assert.doesNotMatch(body, /href="\/downloads\/[^"]+\.pdf"/i, route);
  }
});

test('/downloads/* PDFs serve X-Robots-Tag: noindex, nofollow in Express and vercel.json, while robots.txt keeps them crawlable', async () => {
  for (const pdfPath of [
    '/downloads/5-mistakes-first-time-cruisers-make.pdf',
    '/downloads/china-entry-checklist.pdf',
  ]) {
    const res = await fetch(base + pdfPath);
    assert.equal(res.status, 200, pdfPath);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow', pdfPath);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf8'));
  const dlRule = vercel.headers.find((h) => h.source === '/downloads/(.*)');
  assert.ok(dlRule, 'vercel.json missing /downloads/(.*) header rule');
  assert.ok(
    dlRule.headers.some((h) => h.key === 'X-Robots-Tag' && h.value === 'noindex, nofollow'),
    'vercel.json /downloads/(.*) must set X-Robots-Tag: noindex, nofollow',
  );

  const robots = fs.readFileSync(path.join(__dirname, '../public/robots.txt'), 'utf8');
  assert.doesNotMatch(robots, /^Disallow:\s*\/downloads\//m);
});
