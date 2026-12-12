'use strict';
// Copy promise alignment with the /showcase "Leave Room" video (Chuck approved
// all 10 rewrites, Dec 8, 2026, 5:49 and 5:50 PM ET). The video says "I handle
// the parts that need handling ... Then I step back. You choose the detour.
// You pick the table. Your trip. Your call." Each rewrite gives the choice to
// the client and keeps Chuck on the logistics. Includes A2, the shared author
// bio, which also shows on /plan.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');
const { getTemplates } = require('../lib/guide-emails');
const { readPdf } = require('./helpers/pdf-text');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// [id, file, new line, old line]
const LINES = [
  ['A1', 'views/pages/disney-world.njk',
    'My job is to lay out those decisions with you: the resort, the park order, the Lightning Lane plan. I walk you through the tradeoffs, and you make the call.',
    'My job is to make all of those decisions for you'],
  ['A2', 'views/partials/author-bio.njk',
    'Every recommendation I make is grounded in authentic, firsthand experience. I look closely at staterooms, dining rotations, and activity schedules, then lay out the options. You choose what fits your group.',
    'ensuring your trip runs flawlessly so you can focus on making memories'],
  ['A3', 'views/pages/sports.njk',
    "Tell me the event and who is going. I'll line up the hotel, transfers, and seats with you, and you choose what fits.",
    "I'll take it from there."],
  ['B1', 'lib/guide-emails.js',
    'I built Earned Escape to take that mental load off of families, so you have room to choose what you want.',
    'I built Earned Escape specifically to take that mental load off of families.'],
  ['C1', 'views/partials/why.njk',
    'I handle the details that need handling: dining reservations, room categories, port logistics. You choose what you want.',
    'I handle every detail: dining reservations, room categories, port logistics. You just show up and enjoy.'],
  ['C2', 'views/partials/why.njk',
    'Thoughtful planning.<em> Your call.</em>',
    'Beautifully handled.'],
  ['C3', 'views/partials/why.njk',
    '"I handle the details that need handling before you leave, and you choose the rest."',
    'The best vacations feel effortless on your side because someone thoughtful handled the details before you left.'],
  ['C5', 'public/js/quiz.js',
    'You choose what you want to do.',
    'You get to enjoy the fun.'],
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

async function get(pathname) {
  const res = await fetch(base + pathname);
  assert.equal(res.status, 200, `${pathname} status`);
  return res.text();
}

for (const [id, file, next, old] of LINES) {
  test(`${id} ${file}: approved line present, old done-for-you line gone`, () => {
    const src = read(file);
    assert.ok(src.includes(next), `${id} new line missing`);
    assert.ok(!src.includes(old), `${id} old line still present`);
  });
}

// C4 lived in views/partials/destinations.njk, an orphan partial no page
// included. Chuck approved deleting it on Dec 12, 2026 (theme parks reframe,
// Decision 6) because its tab list put Disney next to another supplier. The
// old done-for-you line must not come back anywhere in the views.
test('C4 destinations.njk is deleted and its old done-for-you line is gone from every view', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'views/partials/destinations.njk')), 'destinations.njk deleted');
  const old = 'Let me handle the planning so you can be fully present for every moment of it.';
  const hits = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (fs.readFileSync(full, 'utf8').includes(old)) hits.push(path.relative(ROOT, full));
    }
  };
  walk(path.join(ROOT, 'views'));
  assert.deepEqual(hits, []);
});

test('A1 /disney-world renders the new line', async () => {
  const html = await get('/disney-world');
  assert.ok(html.includes('I walk you through the tradeoffs, and you make the call.'));
  assert.ok(!html.includes('make all of those decisions for you'));
});

test('A3 /sports renders the new line', async () => {
  const html = await get('/sports');
  assert.ok(html.includes('you choose what fits.'));
  assert.ok(!html.includes("I'll take it from there."));
});

for (const route of ['/about', '/royal-caribbean', '/disney-cruise-line', '/disney-world', '/universal']) {
  test(`A2 ${route} renders the new author bio`, async () => {
    const html = await get(route);
    assert.ok(html.includes('then lay out the options. You choose what fits your group.'));
    assert.ok(!html.includes('ensuring your trip runs flawlessly'));
  });
}

test('B1 guide day 7 email carries the new line', () => {
  const html = getTemplates('rc').day7.html({ name: 'Alex', token: 'test-token' });
  assert.ok(html.includes('I built Earned Escape to take that mental load off of families, so you have room to choose what you want.'));
  assert.ok(!html.includes('specifically to take that mental load'));
});

test('B2 guide PDF (5 pages) carries the new closing line and keeps fee and disclosure', () => {
  // Pure JS reader (test/helpers/pdf-text.js): the CI runner has no poppler.
  const pdf = readPdf(path.join(ROOT, 'public', 'downloads', '5-mistakes-first-time-cruisers-make.pdf'));
  assert.equal(pdf.pages, 5, 'Kids entries');
  assert.equal(pdf.count, 5, 'root /Count');
  assert.equal(pdf.pageObjects, 5, '/Type /Page objects');
  const text = pdf.text;
  assert.ok(text.includes('I built Earned Escape to take the mental load off of families. You bring the vision and make the calls; I handle the logistics and the details.'));
  assert.ok(!text.includes('risk-mitigation, and endless details'));
  assert.ok(text.includes('Trips booked through my suppliers are planned at no extra fee.'));
  assert.ok(text.includes('Earned Escape is operated by COTIB Adventures LLC.'));
});

test('PDF reader finds the text it is asked about and rejects a missing line', () => {
  // Guards the B2 negative check against passing because extraction returned nothing.
  const { text } = readPdf(path.join(ROOT, 'public', 'downloads', '5-mistakes-first-time-cruisers-make.pdf'));
  assert.ok(text.length > 4000, `extracted ${text.length} characters`);
  assert.ok(text.includes('Independent Advisor | Earned Escape'));
  assert.ok(!text.includes('this line is not in the guide'));
});

test('lines kept exactly: Independent Advisor and fee line still on the homepage', async () => {
  const html = await get('/');
  assert.ok(html.includes('Trips booked through my suppliers are planned at no extra fee.'));
  assert.ok(html.includes('Independent Advisor'));
});
