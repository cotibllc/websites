'use strict';
// /china reframe (Chuck locked Sat Dec 12, 2026, [t273u]). Experience first:
// walk the Great Wall, a quick business class train ride, the Terracotta
// Warriors up close. Chuck has been to China three times: August 2025 (240-hour
// transit pass), January 2026 and August 2026 (tourist visas), and rode high-speed
// rail business class on all three trips. Design reference is the homepage's
// paper itinerary folder: no eyebrows, chips or 01/02 numbering, text-wrap
// balance on headings and pretty on body copy.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const app = require('../app');
const checklist = require('../lib/china-checklist');
const checklistData = require('../config/china-checklist.json');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const CTA = 'Tell me about your trip';
const FEE_LINE = 'Trips booked through my suppliers are planned at no extra fee.';
const LEAVE_ROOM = 'I handle the parts that need handling, and you choose.';
const DASHES = /[\u2013\u2014]/;

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function get(pathname) {
  const res = await fetch(base + pathname);
  return { res, body: await res.text() };
}

function slice(html, open, close) {
  const start = html.indexOf(open);
  const end = html.indexOf(close, start);
  assert.ok(start !== -1 && end !== -1, open + ' present');
  return html.slice(start, end);
}

const mainOf = (html) => slice(html, '<main', '</main>');
const text = (s) =>
  s
    .replace(/<\/(?:p|h\d|div|li|figcaption|span|header|dt|dd)>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&rarr;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

function sectionById(main, id) {
  const start = main.indexOf('id="' + id + '"');
  assert.ok(start !== -1, 'section #' + id + ' present');
  return main.slice(start, main.indexOf('</section>', start));
}

const meta = (html, name) => {
  const m = html.match(new RegExp('<meta\\s+name="' + name + '"\\s+content="([^"]*)"', 'i'));
  return m ? m[1].replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&') : null;
};

// ---- Three trips, three business class rides ----

test('/china says three trips and never "twice" or "two China trips"', async () => {
  const { res, body } = await get('/china');
  assert.equal(res.status, 200);
  const t = text(mainOf(body));
  assert.match(t, /I've been to China three times\./);
  assert.doesNotMatch(t, /\btwice\b/i);
  assert.doesNotMatch(t, /two China trips/i);
  assert.doesNotMatch(t, /China twice/i);
});

test('/china guide lists August 2025 on the transit pass, January and August 2026 on tourist visas', async () => {
  const { body } = await get('/china');
  const guide = sectionById(mainOf(body), 'your-guide');
  const trips = [...guide.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]+)<\/dd>/g)].map((m) => [m[1], text(m[2])]);
  assert.deepEqual(trips.map((x) => x[0]), ['August 2025', 'January 2026', 'August 2026']);
  assert.match(trips[0][1], /240-hour transit pass/);
  assert.match(trips[1][1], /tourist visa/);
  assert.match(trips[2][1], /tourist visa/);
  assert.doesNotMatch(trips[2][1], /transit/);
});

test('240-hour transit is never tied to August 2026 on /china, /about, the checklist copy, the PDF source or the email', async () => {
  const china = text(mainOf((await get('/china')).body));
  const about = text(mainOf((await get('/about')).body));
  const json = JSON.stringify(checklistData);
  const pdfSource = text(checklist.printHtml());
  const email = text(checklist.emailHtml());
  const wrong = /240-hour transit(?: pass)?[^.,;]{0,15}\bAugust 2026|\bAugust 2026[^.,;]{0,40}240-hour/i;
  for (const [name, s] of Object.entries({ china, about, json, pdfSource, email })) {
    assert.doesNotMatch(s, wrong, name + ' ties the transit to August 2026');
  }
  assert.match(json, /240-hour transit in August 2025, and a tourist visa in January 2026 and August 2026/);
  assert.match(json, /the 240-hour transit I used in August 2025, the tourist visa I used in January and August 2026/);
  assert.match(pdfSource, /240-hour transit in August 2025, and a tourist visa in January 2026 and August 2026/);
  assert.match(email, /240-hour transit in August 2025, and a tourist visa in January 2026 and August 2026/);
});

test('/china checklist box shows the corrected blurb', async () => {
  const { body } = await get('/china');
  const t = text(sectionById(mainOf(body), 'get-the-checklist'));
  assert.match(t, /the 240-hour transit I used in August 2025, the tourist visa I used in January and August 2026/);
});

test('business class train line covers all three trips on /china, in the checklist JSON, PDF source and email', async () => {
  const china = text(mainOf((await get('/china')).body));
  assert.match(china, /ridden high-speed rail business class on all three of my China trips/);
  const trains = JSON.stringify(checklistData).match(/I rode high-speed rail business class[^;]*;/);
  assert.ok(trains, 'checklist trains line present');
  assert.match(trains[0], /on all three of my China trips/);
  assert.doesNotMatch(trains[0], /\btwice\b/);
  for (const out of [text(checklist.printHtml()), text(checklist.emailHtml())]) {
    assert.match(out, /rode high-speed rail business class on all three of my China trips/);
    assert.doesNotMatch(out, /\btwice\b/i);
  }
});

test('/about reads three China trips and has no single-trip or "twice" line', async () => {
  const { res, body } = await get('/about');
  assert.equal(res.status, 200);
  const t = text(mainOf(body));
  assert.match(t, /Three trips to China \(August 2025, January 2026 and August 2026\)/);
  assert.match(t, /I have also been to China in August 2025 and August 2026\./);
  assert.doesNotMatch(t, /Completed a 12-day bucket-list journey through China/);
  assert.doesNotMatch(t, /\btwice\b.*China|China.*\btwice\b/i);
  assert.doesNotMatch(t, /Terracotta Warriors \u2013/);
});

test('checklist PDF is still two pages', () => {
  const pdf = fs.readFileSync(path.join(PUBLIC, 'downloads', 'china-entry-checklist.pdf'), 'latin1');
  const pages = pdf.match(/\/Type\s*\/Page[^s]/g) || [];
  assert.equal(pages.length, 2);
});

// ---- Order and copy ----

test('/china runs hero, scenes, handoff, entry rules, practical part, guide, checklist, closing call', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  const ids = ['top', 'scenes', 'handoff', 'two-ways-in', 'before-you-fly', 'your-guide', 'get-the-checklist', 'plan'];
  const at = ids.map((id) => main.indexOf('id="' + id + '"'));
  at.forEach((i, n) => assert.ok(i !== -1, '#' + ids[n] + ' present'));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'sections are in order');
});

test('experience-first opening: Wall, then business class train, then the Terracotta Warriors up close', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  assert.equal((main.match(/<h1\b/g) || []).length, 1);
  const hero = text(sectionById(main, 'top'));
  assert.ok(hero.includes('Walk the Great Wall. Give the Wall its own day'));
  const wall = hero.indexOf('walk it from tower to tower');
  const train = hero.indexOf('high-speed train ride in business class');
  const warriors = hero.indexOf('Terracotta Warriors up close');
  assert.ok(wall !== -1 && train > wall && warriors > train, 'Wall, then train, then warriors');
  assert.ok(hero.includes(FEE_LINE));
  assert.ok(hero.includes('I handle the parts that need handling, and you choose.'));
  assert.ok(hero.includes('A 30 minute call. No pressure.'));
  assert.ok(hero.includes('A photo from my own trip.'));
});

test('fee line and Leave Room line are verbatim, and the fee line is in the meta description', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  const t = text(main);
  assert.ok(t.includes(FEE_LINE));
  assert.ok(text(sectionById(main, 'handoff')).includes(LEAVE_ROOM));
  assert.ok(text(sectionById(main, 'handoff')).includes('You make the call.'));
  assert.ok(text(sectionById(main, 'handoff')).includes(FEE_LINE));
  assert.ok(meta(body, 'description').includes(FEE_LINE));
});

test('every /plan call to action on /china in the main content reads the homepage label', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  const labels = [...main.matchAll(/<a\b[^>]*href="\/plan"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1]));
  assert.ok(labels.length >= 2, String(labels));
  assert.ok(labels.every((l) => l === CTA), String(labels));
});

test('entry rules, sources, the checklist form, footer labels and the COTIB Adventures LLC disclosure are kept', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  assert.match(text(main), /Can I visit China from the US\?/);
  assert.match(text(main), /65 designated ports/);
  assert.match(text(main), /US passports are not on China's 30-day visa-free list\./);
  assert.match(main, /<h3>The 240-hour visa-free transit<\/h3>/);
  assert.match(main, /<h3>A tourist visa \(L visa\)<\/h3>/);
  assert.match(main, /<details class="china-sources">/);
  assert.match(main, /id="guide-form"/);
  assert.match(main, /id="g-email"/);
  assert.match(main, /Send me the checklist/);
  assert.match(main, /Earned Escape is run by Chuck \(Charles Betancourt\), Independent Advisor, an affiliate of Castle Dreams Travel\./);
  const footer = slice(body, '<footer', '</footer>');
  assert.match(text(footer), /COTIB Adventures LLC/);
  assert.match(footer, /Start Your Escape/);
  assert.match(footer, /Reserve a Planning Call/);
});

// ---- Guardrails: dashes, words, eyebrows, numbering ----

test('/china has no em or en dashes and never uses the word "lands"', async () => {
  const { body } = await get('/china');
  const t = text(body);
  assert.doesNotMatch(t, DASHES);
  assert.doesNotMatch(t, /\blands\b/i);
  assert.doesNotMatch(JSON.stringify(checklistData), DASHES);
  assert.doesNotMatch(text(mainOf((await get('/about')).body)), /Terracotta Warriors \u2013/);
});

test('/china has no eyebrow, kicker, chip or 01/02 numbering', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  assert.doesNotMatch(main, /eyebrow|kicker|\bchip\b/i);
  for (const h of main.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/g)) {
    assert.doesNotMatch(text(h[1]), /^\d+[.)]?\s/, 'numbered heading: ' + text(h[1]));
  }
  assert.doesNotMatch(main, /china-trips|china-story|china-inside|SPARK/);
  const visible = text(main.replace(/<details class="china-sources">[\s\S]*?<\/details>/, ''));
  assert.doesNotMatch(visible, /\b0[1-9]\b/);
  const css = fs.readFileSync(path.join(PUBLIC, 'css', '_china.css'), 'utf8');
  assert.doesNotMatch(css, /counter\(|decimal-leading-zero|letter-spacing:\s*0\.[1-9]|text-transform:\s*uppercase|linear-gradient/);
});

test('china CSS balances headings and uses pretty wrapping on body copy', () => {
  const css = fs.readFileSync(path.join(PUBLIC, 'css', '_china.css'), 'utf8');
  assert.match(css, /\.china-page h1,\s*\.china-page h2,\s*\.china-page h3\s*\{\s*text-wrap:\s*balance;/);
  assert.match(css, /\.china-page main p[\s\S]*?\{\s*text-wrap:\s*pretty;/);
  const bundle = fs.readFileSync(path.join(PUBLIC, 'css', 'main.bundle.css'), 'utf8');
  assert.ok(bundle.includes('.china-page h1,'), 'bundle has the rebuilt china CSS');
  assert.ok(!bundle.includes('china-story__'), 'bundle has no old china story CSS');
});

test('/china title and meta description fit House Rule 37 limits', async () => {
  const { body } = await get('/china');
  const title = (body.match(/<title>([^<]*)<\/title>/i) || [])[1].replace(/&amp;/g, '&');
  const description = meta(body, 'description');
  assert.ok(title.length <= 60, 'title ' + title.length + ': ' + title);
  assert.ok(description.length <= 160, 'description ' + description.length);
  assert.doesNotMatch(title + description, DASHES);
  assert.match(title, /Great Wall/);
  assert.match(description, /^Walk the Great Wall, then ride business class to see the Terracotta Warriors up close\./);
});

// ---- Locked photos ----

const LOCKED = {
  'great-wall-walk': [640, 960, 1440],
  'terracotta-warrior-profile': [480, 960],
  'business-class-seat': [480, 960],
};

test('locked China photos exist as 3:4 WebP, sized to their name and under 400 KB', async () => {
  for (const [name, widths] of Object.entries(LOCKED)) {
    for (const w of widths) {
      const file = path.join(PUBLIC, 'images', 'china', name + '-' + w + '.webp');
      assert.ok(fs.existsSync(file), file);
      assert.ok(fs.statSync(file).size < 400 * 1024, name + '-' + w + ' is too large');
      const m = await sharp(file).metadata();
      assert.equal(m.format, 'webp');
      assert.equal(m.width, w);
      assert.ok(Math.abs(m.height - (w * 4) / 3) <= 1, name + '-' + w + ' is not 3:4: ' + m.height);
      assert.equal(m.exif, undefined, name + '-' + w + ' keeps EXIF');
    }
  }
});

test('/china images all load, carry width, height and alt, and the locked three are in the page', async () => {
  const { body } = await get('/china');
  const main = mainOf(body);
  const imgs = [...main.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(imgs.length, 5);
  for (const tag of imgs) {
    assert.match(tag, /\swidth="\d+"/, tag);
    assert.match(tag, /\sheight="\d+"/, tag);
    assert.match(tag, /\salt="[^"]{12,}"/, tag);
    const srcs = [/src="([^"]+)"/.exec(tag)[1], ...(/srcset="([^"]+)"/.exec(tag) || [, ''])[1].split(',').map((s) => s.trim().split(' ')[0]).filter(Boolean)];
    for (const s of srcs) {
      const res = await fetch(base + s);
      assert.equal(res.status, 200, s);
      assert.match(res.headers.get('content-type') || '', /image\/webp/, s);
    }
  }
  for (const name of Object.keys(LOCKED)) {
    assert.ok(main.includes('/images/china/' + name + '-'), name + ' used');
  }
  const hero = sectionById(main, 'top');
  assert.match(hero, /great-wall-walk-1440\.webp 1440w/);
  assert.match(hero, /fetchpriority="high"/);
  assert.ok(!/loading="lazy"/.test(hero), 'hero image is not lazy');
});
