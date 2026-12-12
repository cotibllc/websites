'use strict';
// /sports reframe (Chuck approved Dec 12, 2026, via Primary and EE Chief of
// Staff). Locks the approved order, labels and compliance guardrails:
// - Chuck: "Keep the 'no extra fee' line off /sports until supplier
//   commission terms are confirmed." Remove this check only when he
//   re-approves the fee line for this page.
// - No supplier name, no Rose Bowl row (package starts Dec 30, 2026).
// - How it works sits above The race card.
// - Every planning link reads "Tell me about your trip" and goes to /plan
//   (Chuck overrode the Dec 7 "Request a Quote" ruling).
// - Rule 39: no eyebrows, chips or 01/02 numbering; text-wrap balance on
//   headings and pretty on body copy; no em or en dashes.
// - Masters: tickets come from the tournament; no club-owned names, no
//   named athletes.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');
const sports = require('../config/sports-events');

const CTA = 'Tell me about your trip';
let server;
let base;
let html;
let main;
let text;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(base + '/sports');
  assert.equal(res.status, 200);
  html = await res.text();
  main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  text = html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/\s+/g, ' ');
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('no fee line anywhere on /sports, including the meta description', () => {
  assert.doesNotMatch(html, /no extra fee/i);
  assert.doesNotMatch(html, /planned at no extra/i);
});

test('no supplier name in the page, title or meta', () => {
  assert.doesNotMatch(html, /roadtrips/i);
});

test('the Rose Bowl is off the page and out of the race card data', () => {
  assert.doesNotMatch(html, /rose bowl|tournament of roses/i);
  assert.equal(sports.events.some((e) => /rose/i.test(e.id + e.name)), false);
});

test('title and meta lead with the events, within House Rule 37 limits', () => {
  const title = /<title>([^<]*)<\/title>/.exec(html)[1];
  const desc = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)[1];
  assert.equal(title, 'Sports Event Travel | Earned Escape');
  assert.ok(desc.length <= 160, `description ${desc.length}`);
  assert.match(desc, /Daytona 500/);
});

test('hero opens on the achievable-escape thesis with the Leave Room line', () => {
  const hero = /<section class="sports-hero"[\s\S]*?<\/section>/.exec(main)[0];
  assert.match(hero, /<h1[^>]*>The event you thought was out of reach is a trip you can plan\.<\/h1>/);
  assert.ok(hero.includes('I handle the parts that need handling, and you choose.'));
});

test('order: hero, scenes, How it works, The race card, closing call', () => {
  const at = (s) => {
    const i = main.indexOf(s);
    assert.ok(i > -1, `${s} found`);
    return i;
  };
  const order = [
    at('id="sports-heading"'),
    at('What the day can look like'),
    at('The ticket is one piece.'),
    at('The race card'),
    at('Ready to talk it through?'),
  ];
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(text.indexOf('How it works') === -1 || text.indexOf('How it works') < text.indexOf('The race card'));
});

test('every planning link reads "Tell me about your trip" and goes to /plan', () => {
  const links = [...main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
  const plan = links.filter((m) => /href="\/plan"/.test(m[1]));
  assert.equal(plan.length, 4, 'hero, How it works, race card and closing');
  for (const m of plan) assert.equal(decode(m[2]), CTA);
  const footer = html.slice(html.lastIndexOf('<footer'));
  const footerPlan = [...footer.matchAll(/<a\b[^>]*href="\/plan"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => decode(m[1]));
  assert.deepEqual(footerPlan, [CTA, CTA]);
  assert.doesNotMatch(html, /Request a Quote/);
});

test('Rule 39: no eyebrows, chips or 01/02 numbering in the page body', () => {
  assert.doesNotMatch(main, /section-eyebrow|eyebrow|kicker|chip|pill/i);
  assert.doesNotMatch(text, /\b0[1-9]\b/);
  assert.doesNotMatch(main, /<ol[^>]*class="[^"]*sports-scenes/);
});

test('Rule 39: text-wrap balance on headings and pretty on body copy', () => {
  for (const file of ['public/css/_sports.css', 'public/css/main.bundle.css']) {
    const css = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.match(css, /\.sports-page main h1,\s*\.sports-page main h2,\s*\.sports-page main h3\s*\{\s*text-wrap:\s*balance;/, file);
    assert.match(css, /\.sports-page main p\s*\{\s*text-wrap:\s*pretty;/, file);
  }
});

test('no gradient, purple button or gold italic emphasis on /sports', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public/css/_sports.css'), 'utf8');
  assert.doesNotMatch(css, /gradient\(/);
  assert.doesNotMatch(main, /btn--purple|<em>/);
});

test('zero em or en dashes, and none of the banned phrases', () => {
  assert.doesNotMatch(html, /[\u2013\u2014]|&mdash;|&ndash;/);
  assert.doesNotMatch(text, /\blands\b|costs nothing|zero planning fee/i);
});

test('Masters: tickets come from the tournament, no club names, no athletes', () => {
  assert.ok(text.includes('Your tickets come from the tournament itself'));
  assert.ok(text.includes('Tickets and badges are not included. The tournament sells them only through its own ticket office, and travel advisors cannot sell them.'));
  assert.ok(text.includes('Some events, including the Masters, sell tickets only through their own ticket office, and I cannot sell them.'));
  assert.doesNotMatch(text, /amen corner|berckmans|map and flag|\$11,080|tournament round/i);
  assert.doesNotMatch(text, /scheffler|mcilroy|tiger woods/i);
});

test('Daytona: pre-race track access, pit road only for VIP and credentialed guests', () => {
  assert.ok(text.includes('on the track near the start and finish line with your pre-race pass'));
  assert.ok(text.includes('Pit road during the race is limited to VIP pass and credentialed guests.'));
  assert.doesNotMatch(text, /fanzone/i);
});

test('Independent Advisor line and non-affiliation line are on the page', () => {
  assert.ok(text.includes('Trips planned by Chuck Betancourt, Independent Advisor, Earned Escape.'));
  assert.ok(text.includes('Earned Escape is not affiliated with, sponsored by or endorsed by any event, league, team, venue, driver or player named on this page.'));
});

test('race card prices checked on build day', () => {
  assert.equal(sports.checked, '2026-12-12');
  assert.equal(sports.events.find((e) => e.id === 'super-bowl').from, '$11,615');
});
