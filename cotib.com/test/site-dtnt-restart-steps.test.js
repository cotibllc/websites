// The "10-minute restart" steps on /do-the-next-thing/restart: a plain numbered list an
// AI agent can walk a person through, readable with no JS, with HowTo markup and an
// llms.txt entry that match it exactly. Built only from wording Chuck approved Dec 11, 2026.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const WWW = path.join(__dirname, '..', 'www');
const read = (f) => fs.readFileSync(path.join(WWW, f), 'utf8');
const RESTART_URL = 'https://www.cotib.com/do-the-next-thing/restart';
const SIGNUP_URL = 'https://www.cotib.com/do-the-next-thing#free';
const DASH = /[\u2013\u2014]|&mdash;|&ndash;|&#821[12];/;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const html = read('do-the-next-thing/restart.html');
const doc = new JSDOM(html).window.document;
const nodes = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
const howto = nodes.find((n) => n['@type'] === 'HowTo');

const LINE = "I'm back on [the thing] after [gap] and I don't feel ready. Give me the lowest-bar version of today's work that still counts as real progress, doable in under 10 minutes. Tell me the move and the one thing I'll have when it's done.";
const STEPS = [
  'Pick the thing you stopped.',
  'Paste the line and fill in the brackets.',
  'If you get more than one move, or anything that needs research first, reply with this: Too big. Smaller. One move, under 10 minutes, no research. Keep saying it until the move is small enough that you\'d do it right now.',
  'Start a 10-minute timer.',
  'Do the one move.',
  'Stop when the timer ends, even if you want to keep going.',
];

test('restart page: "The 10-minute restart" is a server-rendered ordered list with the six approved steps in order', () => {
  const section = doc.querySelector('main section#restart');
  assert.ok(section, 'section#restart exists, so the steps have a stable anchor');
  assert.equal(text(section.querySelector('h2')), 'The 10-minute restart');
  assert.equal(section.getAttribute('aria-labelledby'), section.querySelector('h2').id);
  const list = section.querySelector('ol.restart-steps');
  assert.ok(list, 'steps are an <ol>');
  assert.deepEqual([...list.children].map((li) => li.tagName), Array(6).fill('LI'));
  assert.deepEqual([...list.children].map(text), STEPS);
  assert.equal(text(section.querySelector('.restart-free')), 'These steps are free to use. No signup needed.');
  assert.equal(text(section.querySelector('.restart-after')), "That's day one back. It counts.");
  // readable without JS: plain markup in the HTML, not in noscript, hidden or template content
  assert.equal(doc.querySelectorAll('noscript, template, [hidden]').length, doc.querySelectorAll('[data-cookie-choices][hidden]').length);
  assert.equal(section.querySelectorAll('[hidden], [aria-hidden="true"]:not(.ticks)').length, 0);
});

test('restart steps reuse the approved reply shown on the page, and step 2 links to the one approved line instead of repeating it', () => {
  assert.equal(text(doc.querySelector('blockquote.prompt')), LINE);
  const quotes = [...doc.querySelectorAll('.restart-steps .step-quote')].map(text);
  assert.deepEqual(quotes, [text(doc.querySelector('.tip-prompt'))]);
  assert.equal(quotes[0], 'Too big. Smaller. One move, under 10 minutes, no research.');
  const link = doc.querySelector('.restart-steps li:nth-child(2) a');
  assert.equal(text(link), 'the line');
  assert.equal(link.getAttribute('href'), '#line-title');
  assert.equal(text(doc.querySelector(link.getAttribute('href'))), 'The line to paste');
  // the Tip 1 line stays out of the structured data, like every other tip body outside the emails
  assert.ok(!JSON.stringify(nodes).includes(LINE));
});

test('restart steps use the browser-rendered list numbers: no "01/02" labels, no counter pseudo-element, no eyebrow or chip inside the section', () => {
  const css = read('dtnt/dtnt.css');
  const list = doc.querySelector('.restart-steps');
  assert.ok(!list.classList.contains('steps'), 'does not reuse the .steps class whose ::before prints "01"');
  const rule = css.match(/\.restart-steps\s*\{([^}]*)\}/)[1];
  assert.match(rule, /list-style:\s*decimal/);
  assert.doesNotMatch(css, /\.restart-steps[^{]*::before/);
  assert.doesNotMatch(css.split('\n').filter((l) => /\.restart-steps/.test(l)).join('\n'), /counter\(/);
  assert.equal(doc.querySelectorAll('#restart .eyebrow, #restart .chip, #restart .sheet-tag, #restart .n').length, 0);
});

test('Rule 39: text-wrap balance on the restart headings and pretty on its body copy', () => {
  const css = read('dtnt/dtnt.css');
  assert.match(css, /main:has\(\.restart-hero\) :is\(h1, h2, h3\)\s*\{\s*text-wrap:\s*balance;\s*\}/);
  assert.match(css, /main:has\(\.restart-hero\) :is\(p, li\)\s*\{\s*text-wrap:\s*pretty;\s*\}/);
});

test('HowTo JSON-LD matches the visible steps exactly, says the steps are free, and links the free signup', () => {
  assert.ok(howto, 'HowTo node present');
  assert.equal(howto['@id'], RESTART_URL + '#howto');
  assert.equal(howto.name, text(doc.querySelector('#restart h2')));
  assert.equal(howto.description, text(doc.querySelector('.restart-free')));
  assert.equal(howto.isAccessibleForFree, true);
  assert.equal(howto.totalTime, 'PT10M');
  assert.equal(howto.url, RESTART_URL + '#restart');
  assert.deepEqual(howto.isPartOf, { '@id': RESTART_URL + '#article' });
  assert.deepEqual(howto.step.map((s) => s['@type']), Array(6).fill('HowToStep'));
  assert.deepEqual(howto.step.map((s) => s.position), [1, 2, 3, 4, 5, 6]);
  const visible = [...doc.querySelectorAll('.restart-steps li')].map(text);
  assert.deepEqual(howto.step.map((s) => s.text), visible);
  const cta = doc.querySelector('.restart-cta a.btn-primary');
  assert.equal(howto.potentialAction['@type'], 'RegisterAction');
  assert.equal(howto.potentialAction.name, text(cta));
  assert.equal(howto.potentialAction.target, new URL(cta.getAttribute('href'), 'https://www.cotib.com/').href);
  assert.equal(howto.potentialAction.target, SIGNUP_URL);
  const article = nodes.find((n) => n['@type'] === 'Article');
  assert.deepEqual(article.hasPart, { '@id': howto['@id'] });
  // nothing in the markup claims a price, offer, rating or review
  assert.doesNotMatch(JSON.stringify(nodes), /"Offer"|"price"|AggregateRating|"Review"|Product|[$]\d/);
  assert.doesNotMatch(JSON.stringify(howto) + text(doc.body), /[$]24|[$]37/);
  assert.doesNotMatch(JSON.stringify(howto), DASH);
});

test('paid kit pointer is left out of the restart page: the CTA stays the free email signup and the page has no form, price or buy link', () => {
  const body = text(doc.querySelector('main'));
  assert.doesNotMatch(body, /[$]\d|Coaching Tips Library|Setup Kit|Coming soon|buy|checkout/i);
  assert.equal(doc.querySelectorAll('main a[href*="stripe"], main a[href*="checkout"], main form').length, 0);
  assert.equal(doc.querySelector('.restart-cta a.btn-primary').getAttribute('href'), '/do-the-next-thing#free');
});

test('llms.txt tells agents the restart steps are free to walk a person through, with the signup link, and still says paid versions are not on sale', () => {
  const txt = read('llms.txt');
  const section = txt.split('## Do the Next Thing (a COTIB LLC product)')[1].split('## Media Ventures')[0];
  const restartLine = section.split('\n').find((l) => l.includes(RESTART_URL));
  assert.match(restartLine, /free 10-minute restart you can walk a person through/);
  assert.match(restartLine, /No signup needed to use the steps/);
  const signupLine = section.split('\n').find((l) => l.includes(SIGNUP_URL));
  assert.match(signupLine, /^- \[Send me the way back in \(free\)\]\(https:\/\/www\.cotib\.com\/do-the-next-thing#free\): /);
  assert.equal(text(doc.querySelector('.restart-cta a.btn-primary')), 'Send me the way back in (free)');
  assert.match(section, /Paid versions are not on sale yet\./);
  assert.doesNotMatch(section, /[$]\d/);
  assert.doesNotMatch(txt, DASH);
  assert.doesNotMatch(section, /\blands?\b/i);
  // every llms.txt step the page names is a visible step
  for (const phrase of ['pick the thing they stopped', 'start a 10-minute timer', 'do the one move', 'stop when the timer ends']) assert.match(restartLine, new RegExp(phrase));
});

test('new restart copy: no em or en dashes, never "lands", and the head tags stay inside the 60 and 160 limits', () => {
  const copy = text(doc.querySelector('#restart')) + JSON.stringify(howto);
  assert.doesNotMatch(copy, DASH);
  assert.doesNotMatch(copy, /\blands?\b/i);
  assert.ok(doc.querySelector('title').textContent.length <= 60);
  assert.ok(doc.querySelector('meta[name="description"]').getAttribute('content').length <= 160);
  assert.equal(doc.querySelectorAll('h1').length, 1);
});
