'use strict';
// The mobile menu (.nav-menu) is position: fixed with top/bottom 0 under 768px,
// so it must be sized by the viewport. Any ancestor that carries backdrop-filter,
// filter, transform, perspective, contain or will-change becomes its containing
// block instead. The nav tint and blur used to sit on .site-nav itself
// (.dest-page .site-nav and .site-nav.scrolled), which shrank the open menu to
// the 100px bar on inner pages and pushed Trips, Cruises and Theme parks above
// the viewport. They now live on .site-nav::before.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CSS_DIR = path.join(__dirname, '..', 'public', 'css');
const read = (f) => fs.readFileSync(path.join(CSS_DIR, f), 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat list of { selectors: [...], body } for every style rule, including rules
// nested in @media blocks.
function rules(css) {
  const src = stripComments(css);
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const selectors = m[1].split(',').map((s) => s.trim()).filter(Boolean);
    out.push({ selectors, body: m[2] });
  }
  return out;
}

const TRAPS = /(?:^|[;\s])(?:-webkit-)?(?:backdrop-filter|filter|transform|perspective|contain|will-change|translate|rotate|scale)\s*:\s*([^;]+)/g;

function trappingDeclarations(body) {
  const found = [];
  let m;
  TRAPS.lastIndex = 0;
  while ((m = TRAPS.exec(body)) !== null) {
    const value = m[1].trim();
    if (value !== 'none') found.push(m[0].trim());
  }
  return found;
}

// True when a selector's subject (its last compound) is the .site-nav element
// or .nav-inner, the two ancestors of the fixed .nav-menu, and not a
// ::before/::after pseudo or a descendant such as .nav-menu.
function targetsNavOrAncestor(selector) {
  if (/::?(before|after)\b/.test(selector)) return false;
  const compounds = selector.replace(/[>+~]/g, ' ').split(/\s+/).filter(Boolean);
  const last = compounds[compounds.length - 1] || '';
  return /\.(site-nav|nav-inner)(?![\w-])/.test(last);
}

for (const file of ['_nav.css', 'main.bundle.css']) {
  test(`${file}: no rule on .site-nav or its ancestors creates a containing block for the fixed mobile menu`, () => {
    const offenders = [];
    for (const rule of rules(read(file))) {
      const traps = trappingDeclarations(rule.body);
      if (!traps.length) continue;
      for (const sel of rule.selectors) {
        if (targetsNavOrAncestor(sel)) offenders.push(`${sel} { ${traps.join('; ')} }`);
      }
    }
    assert.deepEqual(offenders, [], 'move the nav tint/blur onto .site-nav::before');
  });
}

test('the nav tint and blur still exist, on the ::before layer', () => {
  const nav = rules(read('_nav.css'));
  const before = nav.find((r) => r.selectors.includes('.site-nav::before'));
  assert.ok(before, '.site-nav::before rule exists');
  assert.match(before.body, /position:\s*absolute/);
  assert.match(before.body, /inset:\s*0 0 -1px 0/);
  assert.match(before.body, /z-index:\s*-1/);
  for (const sel of ['.dest-page .site-nav::before', '.site-nav.scrolled::before']) {
    const r = nav.find((x) => x.selectors.includes(sel));
    assert.ok(r, `${sel} exists`);
    assert.match(r.body, /background-color:\s*rgba\(81, 46, 95, 0\.\d+\)/);
    assert.match(r.body, /backdrop-filter:\s*blur\(12px\)/);
  }
});

test('the mobile menu is still a full-viewport fixed overlay', () => {
  const css = stripComments(read('_nav.css'));
  const mobile = css.slice(css.indexOf('@media (max-width: 767px)'));
  const menu = mobile.match(/\.nav-menu\s*\{([^}]*)\}/);
  assert.ok(menu, 'mobile .nav-menu rule exists');
  for (const decl of [/position:\s*fixed/, /top:\s*0/, /bottom:\s*0/, /left:\s*0/, /right:\s*0/]) {
    assert.match(menu[1], decl);
  }
  assert.match(read('main.bundle.css'), /\.site-nav::before/);
});
