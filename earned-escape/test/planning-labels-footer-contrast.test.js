'use strict';
// Chuck, Dec 7, 2026 (5:06 PM ET): use "Find the Right Ship & Cabin" on the
// footer, the CTA strip and cruise pages, and keep the China, sports and
// theme park pages' own labels. The shared footer and CTA strip read a
// per-page label, so those pages keep their current shared labels.
// Chuck later (Dec 7, 2026 5:22 PM ET): Disney Cruise Line counts as a cruise
// page, so its hero, CTA strip and footer take the ship label. Also locks AA
// contrast for footer text and for the CTA strip button.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');

const SHIP = 'Find the Right Ship & Cabin';
const SHIP_HTML = 'Find the Right Ship &amp; Cabin';
const PLUM = '#512E5F';
const AA_NORMAL_TEXT = 4.5;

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

async function page(p) {
  const res = await fetch(base + p);
  assert.equal(res.status, 200, `${p} status`);
  return res.text();
}

function decode(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Visible text of every <a> that links to /plan, split by page zone.
function planLinks(html) {
  const zones = { footer: [], ctaStrip: [], nav: [], main: [] };
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const href = /href="([^"]*)"/.exec(m[1]);
    if (!href || !/^\/plan\/?(\?|$)/.test(href[1])) continue;
    const before = html.slice(0, m.index);
    const openFooter = before.lastIndexOf('<footer');
    const closeFooter = before.lastIndexOf('</footer>');
    const openNav = before.lastIndexOf('<nav');
    const closeNav = before.lastIndexOf('</nav>');
    const stripStart = Math.max(before.lastIndexOf('class="cta-strip"'), before.lastIndexOf('trust__planning'));
    let zone = 'main';
    if (openFooter > closeFooter) zone = 'footer';
    else if (openNav > closeNav) zone = 'nav';
    else if (stripStart > -1 && !/<\/section>/.test(html.slice(stripStart, m.index))) zone = 'ctaStrip';
    zones[zone].push(decode(m[2]));
  }
  return zones;
}

// Pages where the shared footer and CTA strip take the ship label.
// The homepage left this list on Dec 12, 2026 (reframe): its footer reads
// "Tell me about your trip", locked in homepage-reframe.test.js.
const SHIP_SHARED = ['/royal-caribbean', '/disney-cruise-line', '/about', '/compliance', '/guide', '/privacy', '/showcase'];
// Pages that keep their current shared footer and CTA strip labels.
// The theme parks hub left this list on Dec 12, 2026 (reframe, Option A): its
// footer reads "Tell me about your trip", locked in theme-parks-reframe.test.js.
const KEEP_SHARED = {
  '/china': 'China',
  '/sports': 'sports',
  '/disney-world': 'Disney World (theme park)',
  '/universal': 'Universal (theme park)',
};

for (const p of SHIP_SHARED) {
  test(`${p}: footer planning links read "${SHIP}"`, async () => {
    const z = planLinks(await page(p));
    assert.equal(z.footer.length, 2, `${p} footer has two planning links`);
    assert.deepEqual(z.footer, [SHIP, SHIP]);
  });
}

for (const p of ['/royal-caribbean', '/disney-cruise-line', '/about', '/compliance']) {
  test(`${p}: CTA strip planning link reads "${SHIP}"`, async () => {
    const z = planLinks(await page(p));
    assert.deepEqual(z.ctaStrip, [SHIP]);
  });
}

for (const p of ['/royal-caribbean', '/disney-cruise-line']) {
  test(`${p}: cruise page hero planning link reads the ship label`, async () => {
    const html = await page(p);
    const hero = /<section[^>]*dest-page-hero[\s\S]*?<\/section>/.exec(html);
    assert.ok(hero, 'hero section found');
    const z = planLinks(hero[0]);
    assert.deepEqual(z.main, [SHIP]);
  });
}

for (const [p, name] of Object.entries(KEEP_SHARED)) {
  test(`${p} (${name}): shared footer and CTA strip keep their current labels`, async () => {
    const z = planLinks(await page(p));
    assert.deepEqual(z.footer, ['Start Your Escape', 'Reserve a Planning Call'], `${p} footer`);
    if (z.ctaStrip.length) {
      assert.deepEqual(z.ctaStrip, ['Reserve Your Planning Call'], `${p} CTA strip`);
    }
  });
}

test('China, sports, theme park and compliance pages keep their own planning labels', async () => {
  const china = planLinks(await page('/china')).main;
  assert.ok(china.length >= 2 && china.every((t) => t === 'Plan your China trip'), `china main: ${china}`);
  const sports = planLinks(await page('/sports')).main;
  assert.ok(sports.length >= 3 && sports.every((t) => t === 'Request a Quote'), `sports main: ${sports}`);
  for (const p of ['/disney-world', '/universal']) {
    assert.deepEqual(planLinks(await page(p)).main, ['Start Your Escape'], `${p} hero`);
  }
  assert.deepEqual(planLinks(await page('/compliance')).main, ['Schedule a Call']);
});

test('ship label is written with &amp; in the HTML source', async () => {
  const html = await page('/royal-caribbean');
  assert.ok(html.includes(SHIP_HTML));
  assert.ok(!/Ship & Cabin/.test(html), 'no raw ampersand');
});

// ---- Footer contrast ----

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Blend a color with alpha over the footer background.
function over(hex, alpha, bg) {
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
  const out = [1, 3, 5].map((i) => Math.round(alpha * ch(hex, i) + (1 - alpha) * ch(bg, i)));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function cssVars() {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', '_variables.css'), 'utf8');
  const vars = {};
  for (const m of css.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) vars[m[1]] = m[2].toUpperCase();
  return vars;
}

function resolve(value, vars) {
  const v = value.trim();
  const varMatch = /^var\(--([\w-]+)\)$/.exec(v);
  if (varMatch) return { hex: vars[varMatch[1]], alpha: 1 };
  const hex = /^(#[0-9A-Fa-f]{6})$/.exec(v);
  if (hex) return { hex: hex[1].toUpperCase(), alpha: 1 };
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(v);
  if (rgba) {
    const hexOf = [rgba[1], rgba[2], rgba[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    return { hex: '#' + hexOf.toUpperCase(), alpha: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  }
  return null;
}

function ruleBody(css, selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(m, `rule ${selector} found`);
  return m[1];
}

const FOOTER_TEXT_SELECTORS = [
  '.footer-tagline',
  '.footer-desc',
  '.footer-copy',
  '.footer-col__heading',
  '.footer-link',
  '.footer-bottom__copy',
  '.footer-bottom__domains',
  '.footer-group__label',
  '.footer-bottom__address',
];

for (const file of ['public/css/_footer.css', 'public/css/main.bundle.css']) {
  test(`${file}: every footer text color is at least ${AA_NORMAL_TEXT}:1 on the plum footer`, () => {
    const css = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const vars = cssVars();
    const footerBg = resolve(/background:\s*([^;]+);/.exec(ruleBody(css, '.site-footer'))[1], vars).hex;
    assert.equal(footerBg, PLUM);
    for (const sel of FOOTER_TEXT_SELECTORS) {
      const body = ruleBody(css, sel);
      const color = /(?:^|;|\n)\s*color:\s*([^;]+);/.exec(body);
      assert.ok(color, `${sel} sets a color`);
      const c = resolve(color[1], vars);
      assert.ok(c && c.hex, `${sel} color resolved: ${color[1]}`);
      const opacity = /(?:^|;|\n)\s*opacity:\s*([\d.]+)/.exec(body);
      const alpha = c.alpha * (opacity ? Number(opacity[1]) : 1);
      const ratio = contrast(over(c.hex, alpha, footerBg), footerBg);
      assert.ok(ratio >= AA_NORMAL_TEXT, `${sel}: ${ratio.toFixed(2)}:1 (${color[1].trim()}, alpha ${alpha})`);
    }
  });
}

// ---- CTA strip button contrast ----

test('CTA strip button uses the gold button style, not the purple one', async () => {
  for (const p of ['/royal-caribbean', '/disney-cruise-line', '/about', '/compliance', '/disney-world', '/universal']) {
    const html = await page(p);
    const strip = /<section class="cta-strip"[\s\S]*?<\/section>/.exec(html);
    assert.ok(strip, `${p} CTA strip found`);
    const btn = /<a\b[^>]*class="([^"]*)"[^>]*>/.exec(strip[0].slice(strip[0].indexOf('cta-strip__actions')));
    assert.ok(btn, `${p} CTA strip button found`);
    assert.match(btn[1], /\bbtn--gold\b/, `${p} button class`);
    assert.doesNotMatch(btn[1], /\bbtn--purple\b/, `${p} button class`);
  }
});

for (const file of ['public/css/_typography.css', 'public/css/main.bundle.css']) {
  test(`${file}: gold button text and hover text are at least ${AA_NORMAL_TEXT}:1`, () => {
    const css = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const vars = cssVars();
    for (const sel of ['.btn--gold', '.btn--gold:hover']) {
      const body = ruleBody(css, sel);
      const bg = resolve(/background:\s*([^;]+);/.exec(body)[1], vars).hex;
      // Hover does not restate the text color, so it inherits the default gold button color.
      const own = /(?:^|;|\n)\s*color:\s*([^;]+);/.exec(body);
      const base = /(?:^|;|\n)\s*color:\s*([^;]+);/.exec(ruleBody(css, '.btn--gold'));
      const fg = resolve((own || base)[1], vars).hex;
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= AA_NORMAL_TEXT, `${sel}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
    }
  });
}

test('CTA strip button focus ring is at least 3:1 against the strip background', () => {
  const strip = fs.readFileSync(path.join(__dirname, '..', 'public/css/_cta-strip.css'), 'utf8');
  const vars = cssVars();
  const stripBg = resolve(/background-color:\s*([^;]+);/.exec(ruleBody(strip, '.cta-strip'))[1], vars).hex;
  const focus = ruleBody(strip, '.cta-strip__actions .btn:focus-visible');
  const ring = resolve(/outline:\s*[\d.]+px\s+\w+\s+([^;]+);/.exec(focus)[1], vars).hex;
  const ratio = contrast(ring, stripBg);
  assert.ok(ratio >= 3, `focus ring ${ring} on strip ${stripBg} is ${ratio.toFixed(2)}:1`);
});

// ---- Disney stays apart from other suppliers ----

test('/disney-cruise-line: page content (outside shared nav, author bio and footer) names no other supplier', async () => {
  const html = await page('/disney-cruise-line');
  let main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  main = main.replace(/<section[^>]*class="[^"]*author-bio[\s\S]*?<\/section>/, '');
  const others = main.match(/royal caribbean|carnival|norwegian|virgin voyages|msc|celebrity/gi) || [];
  assert.deepEqual(others, [], `other suppliers in DCL content: ${others}`);
});
