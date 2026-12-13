#!/usr/bin/env node
// Writes the three static Do the Next Thing pages from the shared chrome in
// lib/dtnt/pages.js. Run after editing copy:  node scripts/build-dtnt-pages.js
// Output is committed (www/ is served as is), so the deploy needs no step.
const fs = require('fs');
const path = require('path');
const { page } = require('../lib/dtnt/pages');
const { esc } = require('../lib/dtnt/emails');
const { CONSENT_TEXT, MARKETING_CONSENT_TEXT } = require('../lib/dtnt/config');

// ---------- AI-search markup shared by /do-the-next-thing and /restart ----------
// Wording approved by Chuck Dec 11, 2026 (restart-page-ai-search-drafts-2026-11-29.md).
// The Person and Organization nodes reuse the data already on the cotib.com
// homepage and /about. PUBLISHED is the ship date; bump it when the page changes.
const PUBLISHED = '2026-12-11';
const MODIFIED = '2026-12-13'; // 10-minute restart steps added to /restart
const MODIFIED_LABEL = 'December 13, 2026';
const BYLINE = 'By <a href="/about">Charles Betancourt</a>, 25+ years in IT leadership';
const RESTART_URL = 'https://www.cotib.com/do-the-next-thing/restart';
const RESTART_DESCRIPTION = "Missed a few days? Don't make up the gap. Paste one line into any AI chat, get one 10-minute move, and you're back in. No streak to lose.";

const PERSON = {
  '@type': 'Person',
  '@id': 'https://www.cotib.com/about#charles',
  name: 'Charles Betancourt',
  alternateName: 'Chuck Betancourt',
  url: 'https://www.cotib.com/about',
  jobTitle: 'Fractional CTO & Principal Consultant',
  description: '25+ years in IT leadership. Leads enterprise technology teams and runs his own businesses with AI.',
  worksFor: { '@id': 'https://www.cotib.com/#org' },
  sameAs: [
    'https://www.linkedin.com/in/charles-b-technologist/',
    'https://techleadshift.substack.com',
    'https://www.youtube.com/@theitxp',
  ],
};
const ORGANIZATION = { '@type': 'Organization', '@id': 'https://www.cotib.com/#org', name: 'COTIB LLC', url: 'https://www.cotib.com/' };

// One list feeds both the visible Questions and the FAQPage markup, so they cannot drift apart.
const RESTART_FAQ = [
  { q: 'Should I make up the days I missed?', a: "No. Catching up turns your first day back into a punishment, and that's usually why people don't come back. Today only has to count. Tomorrow you do the next small move." },
  { q: "What if it's been a month, not a few days?", a: 'Use the same line. Put the real gap in the brackets, "a month" or "since August." The longer the gap, the smaller the move should be. A smaller move is still real progress.' },
  { q: 'What if starting is hard for me most days, like with ADHD?', a: "A lot of people find a small, timed step easier to start than a whole task. That's all this is. It isn't medical or mental-health advice and it doesn't replace a doctor or therapist. If getting started is hard most days, talk to someone qualified." },
  { q: 'Do I need a paid AI account?', a: 'No. The line works in the free versions of ChatGPT, Claude, Gemini, or any AI chat app you can paste into.' },
  { q: "What if I don't know what my next step is?", a: "Then this isn't the right tool yet. It assumes you already know the thing you stopped and just haven't gone back to it." },
];

// The 10-minute restart. Each step is built from wording Chuck approved Dec 11, 2026; the
// line and the reply are the exact approved strings (step 2 links to the line instead of repeating it). One list feeds the visible steps and
// the HowTo markup, so they cannot drift apart.
const TOO_BIG = 'Too big. Smaller. One move, under 10 minutes, no research.';
const RESTART_STEPS = [
  { text: 'Pick the thing you stopped.' },
  { text: 'Paste the line and fill in the brackets.', link: ['the line', '#line-title'] },
  { text: 'If you get more than one move, or anything that needs research first, reply with this:', quote: TOO_BIG, after: "Keep saying it until the move is small enough that you'd do it right now." },
  { text: 'Start a 10-minute timer.' },
  { text: 'Do the one move.' },
  { text: 'Stop when the timer ends, even if you want to keep going.' },
];
const RESTART_FREE_LINE = 'These steps are free to use. No signup needed.';
const stepText = (st) => [st.text, st.quote, st.after].filter(Boolean).join(' ');
const stepLink = (st) => st.link ? esc(st.text).replace(st.link[0], '<a href="' + st.link[1] + '">' + st.link[0] + '</a>') : esc(st.text);
const stepHtml = (st) => '<li>\n            <p>' + stepLink(st) + '</p>' + (st.quote ? '\n            <p class="step-quote">' + esc(st.quote) + '</p>' : '') + (st.after ? '\n            <p>' + esc(st.after) + '</p>' : '') + '\n          </li>';

// JSON.stringify output is always valid JSON; "<" is escaped so no text can close the script tag.
const jsonLd = (graph) => `
  <script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c')}
  <\/script>`;

const restartJsonLd = jsonLd([
  {
    '@type': 'Article',
    '@id': `${RESTART_URL}#article`,
    headline: 'Missed a few days? A 10-minute way back in (no streak to lose)',
    description: RESTART_DESCRIPTION,
    url: RESTART_URL,
    mainEntityOfPage: RESTART_URL,
    inLanguage: 'en-US',
    datePublished: PUBLISHED,
    dateModified: MODIFIED,
    hasPart: { '@id': RESTART_URL + '#howto' },
    author: { '@id': PERSON['@id'] },
    publisher: { '@id': ORGANIZATION['@id'] },
    isPartOf: { '@id': 'https://www.cotib.com/do-the-next-thing#webpage' },
  },
  {
    '@type': 'FAQPage',
    '@id': `${RESTART_URL}#faq`,
    url: RESTART_URL,
    mainEntity: RESTART_FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  },
  {
    '@type': 'HowTo',
    '@id': RESTART_URL + '#howto',
    name: 'The 10-minute restart',
    description: RESTART_FREE_LINE,
    url: RESTART_URL + '#restart',
    inLanguage: 'en-US',
    isAccessibleForFree: true,
    totalTime: 'PT10M',
    isPartOf: { '@id': RESTART_URL + '#article' },
    step: RESTART_STEPS.map((st, i) => ({ '@type': 'HowToStep', position: i + 1, text: stepText(st) })),
    potentialAction: { '@type': 'RegisterAction', name: 'Send me the way back in (free)', target: 'https://www.cotib.com/do-the-next-thing#free' },
  },
  PERSON,
  ORGANIZATION,
]);

// The only offer is the free tips at $0. The $24 and $37 versions are "Coming soon"
// on the page, so they stay out of the markup (no Product, no ratings).
const landingJsonLd = jsonLd([
  {
    '@type': 'WebPage',
    '@id': 'https://www.cotib.com/do-the-next-thing#webpage',
    url: 'https://www.cotib.com/do-the-next-thing',
    name: 'Do the Next Thing',
    description: 'Short coaching tips by email for the one small piece you keep putting off. Each tip gives one technique and a line to paste into your AI chat.',
    inLanguage: 'en-US',
    publisher: { '@id': ORGANIZATION['@id'] },
    author: { '@id': PERSON['@id'] },
    about: { '@id': 'https://www.cotib.com/do-the-next-thing#tips' },
    hasPart: { '@id': `${RESTART_URL}#article` },
  },
  {
    '@type': 'Service',
    '@id': 'https://www.cotib.com/do-the-next-thing#tips',
    name: 'Do the Next Thing free coaching tips',
    serviceType: 'Email coaching tips',
    description: 'Free email tips, one at a time: Tip 1 on confirm, Tip 2 on day 3, Tip 3 on day 7, bonus tip around day 14. Each names a stall, gives one technique and a line to paste into any AI chat app, and ends with one small thing to do today.',
    provider: { '@id': ORGANIZATION['@id'] },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: 'https://www.cotib.com/do-the-next-thing#free' },
  },
  PERSON,
  ORGANIZATION,
]);

const WWW = path.join(__dirname, '..', 'www');
const TURNSTILE_SITE_KEY = '0x4AAAAAAC2VHJDJh24KBJBW'; // same widget as /contact

const landing = page({
  analytics: true,
  title: "Missed a few days? A 10-minute way back in | COTIB LLC",
  description: "Do the Next Thing: Missed a few days? Here's a 10-minute way back in. No streak to lose. Nothing to catch up on. One small move that puts you back in today.",
  ogTitle: "Do the Next Thing: Missed a few days? Here's a 10-minute way back in. | COTIB LLC",
  ogDescription: "Do the Next Thing: Missed a few days? Here's a 10-minute way back in. No streak to lose. Nothing to catch up on. One small move that puts you back in today. Each tip gives one technique and a line to paste into your AI chat.",
  twitter: true,
  canonical: 'https://www.cotib.com/do-the-next-thing',
  headExtra: `
  <meta property="og:type" content="website">${landingJsonLd}
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`,
  bodyEnd: `
  <script src="/dtnt/signup.js" defer></script>`,
  main: `
    <!-- 1. Hero: the product shown, not described -->
    <section class="hero" aria-labelledby="title">
      <div class="wrap hero-grid">
        <div>
          <p class="eyebrow">a COTIB LLC product</p>
          <p class="byline">${BYLINE}</p>
          <h1 id="title">Do the Next Thing</h1>
          <p class="sub">Missed a few days? Here's a 10-minute way back in.</p>
          <p class="lead">No streak to lose. Nothing to catch up on. One small move that puts you back in today.</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#free">Send me the way back in (free)</a>
          </div>
          <p class="hero-note">Free AI chat accounts work. Confirm your email to start. The form below explains exactly what we will send.</p>
        </div>

        <figure class="hero-figure">
          <article class="paper sheet" aria-label="The line inside tip 1">
            <div class="sheet-meta"><span>Tip 1: RESTART</span><span class="sheet-tag">The line inside</span></div>
            <h2>The lowest bar that counts</h2>
            <p class="prompt">I'm back on <span class="bracket">[the thing]</span> after <span class="bracket">[gap]</span> and I don't feel ready. Give me the lowest-bar version of today's work that still counts as real progress, doable in under 10 minutes. Tell me the move and the one thing I'll have when it's done.</p>
          </article>
          <div class="timer-rule" aria-hidden="true">
            <div class="bar"></div>
            <div class="labels"><span>0</span><span>10 min</span></div>
          </div>
          <figcaption class="sr-only">The line inside tip 1, The lowest bar that counts, shown in full above a ten-minute scale.</figcaption>
        </figure>
      </div>
    </section>

    <!-- 1b. Illustrative worked example (Astra proposal test). Not a customer result. -->
    <section class="example" aria-labelledby="example-label">
      <div class="wrap">
        <h2 class="example-label" id="example-label">Example (illustrative, not a customer result)</h2>
        <div class="ticks" aria-hidden="true"></div>
        <p class="example-task">I'm back on my portfolio site after two weeks and I don't feel ready.</p>
        <p class="example-response">Open the About page and rewrite its first sentence. Done means the new sentence is saved, even if it's rough.</p>
        <p>Each tip also gives you a way to narrow the AI's response if it comes back too big, so you can focus on taking the smaller step.</p>
      </div>
    </section>

    <!-- 2. The one primary action: free coaching tips signup (double opt-in) -->
    <section class="free" id="free" aria-labelledby="free-title">
      <div class="wrap free-grid">
        <div class="section-head">
          <h2 id="free-title">Start with the way back in</h2>
          <div class="ticks" aria-hidden="true"></div>
          <p>Get a short coaching tip by email on getting unstuck, built for people who know what to do and still stall, or who stopped and can't get going again. Each tip names a stall you probably know, gives one technique and a line to paste into your AI chat, and ends with one small thing to do today.</p>
          <p class="tips-link">Already signed up? <a href="/do-the-next-thing/tips">See the tip titles.</a></p>
        </div>

        <div class="paper formcard" id="free-card">
          <form id="free-form" method="post" action="/do-the-next-thing/free" novalidate>
            <div class="field">
              <label for="free-email">Email</label>
              <input id="free-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" required>
            </div>
            <label class="consent" for="free-consent">
              <input id="free-consent" name="consent" type="checkbox" required>
              <span>${CONSENT_TEXT}<small>Required</small></span>
            </label>
            <label class="consent" for="free-marketing-consent">
              <input id="free-marketing-consent" name="marketing_consent" type="checkbox">
              <span>${MARKETING_CONSENT_TEXT}<small>Optional</small></span>
            </label>
            <div class="hp" aria-hidden="true">
              <label for="free-website">Website</label>
              <input id="free-website" name="website" type="text" tabindex="-1" autocomplete="off">
            </div>
            <input type="hidden" id="free-utm-source" name="utm_source" value="">
            <input type="hidden" id="free-utm-medium" name="utm_medium" value="">
            <input type="hidden" id="free-utm-campaign" name="utm_campaign" value="">
            <div class="cf-turnstile" data-sitekey="${TURNSTILE_SITE_KEY}" data-action="dtnt-free"></div>
            <p class="form-error" id="free-error" role="alert" tabindex="-1"></p>
            <button class="btn btn-primary" type="submit">Send me the free tips</button>
            <p class="confirm-note">We'll email you a confirm link first. Tip 1 arrives right after you click it, Tip 2 on day 3 and Tip 3 on day 7, with a bonus tip around day 14. Privacy: <a href="/do-the-next-thing/privacy">cotib.com/do-the-next-thing/privacy</a>. a COTIB LLC product.</p>
          </form>
          <div class="done" id="free-done" tabindex="-1" aria-live="polite">
            <h3>Check your email.</h3>
            <p>We sent a confirm link to the address you entered. Click it within 48 hours to confirm your signup. Not there in a few minutes? Check spam or promotions.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. The pinned line + what it is -->
    <section aria-label="What it is">
      <div class="wrap split">
        <figure class="pinned">
          <p class="setup">A post pinned in the Success Club, the free community Dean Graziosi co-founded through Mastermind.com, names it:</p>
          <blockquote>Knowing Isn't the Same As Doing.</blockquote>
        </figure>

        <div class="story">
          <p class="big">You already know the step.</p>
          <div class="ticks" aria-hidden="true"></div>
          <p>What's missing is a move small enough that you'll take it before something easier gets there first.</p>
          <p>Do the Next Thing is a short coaching tip for that moment. It's not a framework, and it won't hand you a bigger plan. Each tip names the stall and gives you one technique. The line inside is the tool: paste it into ChatGPT, Claude, Gemini, or any AI chat app, fill in the [brackets], and start a 10-minute timer. You get one move. You do it.</p>
          <p>If the answer comes back too big, the tip also gives you a way to narrow it, so you can focus on taking the smaller step.</p>
          <p class="closer">None of the tips explain why you stalled. Each one ends with you doing something.</p>
        </div>
      </div>
    </section>

    <!-- 4. How it works -->
    <section aria-labelledby="how">
      <div class="wrap split-head">
        <div class="section-head">
          <h2 id="how">How it works</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <ol class="steps">
          <li><div>Read the tip.<span>It names a stall you probably know and gives one technique.</span></div></li>
          <li><div>Paste the line into any AI chat app and swap the [brackets] for your own words.<span>The free versions work.</span></div></li>
          <li><div>Start a 10-minute timer and do the one move it gives you.<span>When the timer ends, stop.</span></div></li>
        </ol>
      </div>
    </section>

    <!-- 5. The index -->
    <section aria-labelledby="inside">
      <div class="wrap">
        <div class="section-head">
          <h2 id="inside">Five kinds of stall</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <div class="index" role="list">
          <div class="index-row rev2" role="listitem"><span class="n">01</span><h3>START</h3><p class="when">You haven't touched it yet.</p></div>
          <div class="index-row rev2" role="listitem"><span class="n">02</span><h3>CONTINUE</h3><p class="when">You started, and momentum dropped.</p></div>
          <div class="index-row rev2" role="listitem"><span class="n">03</span><h3>RESTART AFTER A SKIP</h3><p class="when">You missed a day, a week, or longer.</p></div>
          <div class="index-row rev2" role="listitem"><span class="n">04</span><h3>DECIDE</h3><p class="when">You're stuck between options and researching instead.</p></div>
          <div class="index-row rev2" role="listitem"><span class="n">05</span><h3>SHIP</h3><p class="when">It's almost done and you keep polishing.</p></div>
        </div>
        <p class="by-name">The first three tips: <b>The lowest bar that counts.</b> <b>The follow-up you skipped.</b> <b>Close the tabs, pick one.</b> They cover coming back after a gap, the message you put off, and deciding. <a href="/do-the-next-thing/tips">See the tip titles.</a></p>
      </div>
    </section>

    <!-- 6. Paid versions: shown as coming soon, with no buy buttons. -->
    <section id="pick" aria-labelledby="pick-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="pick-title">Paid versions come later</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>

        <div class="tiers">
          <article class="tier is-soon" aria-labelledby="t1">
            <h3 id="t1">The Coaching Tips Library</h3>
            <p class="price"><b>$24</b></p>
            <ul>
              <li>The full set of coaching tips, across the 5 kinds of stall</li>
              <li>A beginner how-to with one worked example, start to finish</li>
              <li>The one reply for when your AI gives you too much</li>
              <li>A 10-page PDF, a Notion template, and a one-page printable cheat sheet that maps back to the PDF</li>
            </ul>
            <p class="soon">Coming soon</p>
          </article>

          <article class="tier is-soon" aria-labelledby="t2">
            <h3 id="t2">The Coaching Tips Library plus Assistant Setup Kit</h3>
            <p class="price"><b>$37</b></p>
            <p class="lede">Everything in the Library, plus the Setup Kit:</p>
            <ul class="kit">
              <li>A setup guide for turning the coaching tips into a standing assistant you can come back to</li>
              <li>The coaching tips as plain text files, ready to paste</li>
              <li>Onboarding steps for your first session, from setup to your first 10-minute move</li>
            </ul>
            <p class="coach"><b>Bonus: the Do the Next Thing Coach.</b> A link to a ready-made Grok Bot template that walks you through the coaching tips, one move at a time. It's a bonus that comes with the kit, not the product itself. The Coach requires your own Grok Bot account on a paid plan, sold separately.</p>
            <div class="grow"></div>
            <p class="soon">Coming soon</p>
          </article>
        </div>
        <p class="soon-note">Neither version is on sale yet. <a href="#free">Start with the free coaching tips.</a></p>
      </div>
    </section>

    <!-- 7. Fit + Questions -->
    <section aria-labelledby="fit-title">
      <div class="wrap">
        <h2 id="fit-title" class="sr-only">Who it's for</h2>
        <div class="fit">
          <div>
            <h3>Who it's for</h3>
            <ul>
              <li>You already know your next step, on a project, a business, or a piece of work you care about.</li>
              <li>You stall anyway: the inbox, tidying, one more tutorial, one more round of research.</li>
              <li>You use an AI chat app, or you're willing to paste a line into one.</li>
              <li>You'll start a 10-minute timer and stop when it ends.</li>
            </ul>
          </div>
          <div class="not">
            <h3>Who it isn't for</h3>
            <ul>
              <li>You don't know your next step yet. These tips assume you do.</li>
              <li>You want to understand why you stall. None of the tips go there.</li>
              <li>You're looking for a framework, a productivity system, or a course.</li>
              <li>You want someone to coach you live. These are email tips with a line to paste, not a person.</li>
            </ul>
          </div>
        </div>

        <div class="faq">
          <h3 class="faq-title">Questions</h3>
          <details open>
            <summary>Is it free?</summary>
            <p>Yes. Put your email in the <a href="#free">form above</a> and confirm it. We'll send short coaching tips, one at a time. If you also tick the optional box, we'll send occasional emails about paid Do the Next Thing products. Unsubscribe any time.</p>
          </details>
          <details>
            <summary>Do I need a paid AI account?</summary>
            <p>Not for the free tips, the Coaching Tips Library, or the coaching tips in the Setup Kit. They work in any AI chat app you can paste into, like ChatGPT, Claude, or Gemini, and the free versions work. The Coach bonus is different: it runs in Grok Bot and requires your own Grok Bot account on a paid plan, sold separately.</p>
          </details>
          <details>
            <summary>What's the Coach?</summary>
            <p>A bonus that comes with the paid Setup Kit, which is coming later. It's an AI coach, built as a Grok Bot template, that picks one 10-minute move with you at a time using the Coaching Tips Library. It's an AI, not a person, and it isn't medical, mental-health, or financial advice.</p>
          </details>
          <details>
            <summary>How do the tips arrive?</summary>
            <p>As short emails, timed from the day you confirm your signup: Tip 1 right away, Tip 2 on day 3 and Tip 3 on day 7, with a bonus tip around day 14. The tip titles are also on the <a href="/do-the-next-thing/tips">tips page</a>. The paid Coaching Tips Library, coming later, is a PDF, a Notion template you import, and a one-page cheat sheet you can print. The Setup Kit adds plain text files and a setup guide.</p>
          </details>
          <details>
            <summary>What if I don't know my next step?</summary>
            <p>Then these tips aren't the right fit yet. They assume you already know the step and just aren't taking it.</p>
          </details>
        </div>
      </div>
    </section>

    <!-- 8. Close + fine print -->
    <section class="close" aria-label="Closing">
      <div class="wrap">
        <p class="last">The tabs will still be there tomorrow. What you do with the next 10&nbsp;minutes is yours.</p>
        <a class="btn btn-quiet" href="#free">Send me the way back in (free)</a>

        <div class="fineprint">
          <h2>Fine print</h2>
          <ul>
            <li>The Coach bonus requires your own Grok Bot account on a paid plan, sold separately.</li>
            <li>Not affiliated with or endorsed by SpaceXAI or Cursor.</li>
            <li>Not affiliated with or endorsed by Dean Graziosi or Mastermind.com.</li>
            <li>Privacy: how we handle your email is at <a href="/do-the-next-thing/privacy">cotib.com/do-the-next-thing/privacy</a>.</li>
            <li>Questions: <a href="mailto:customerservice@cotib.com">customerservice@cotib.com</a></li>
          </ul>
          <p class="m0">A COTIB LLC product.</p>
        </div>
      </div>
    </section>`,
});


// ---------- /do-the-next-thing/restart: the page AI search answers quote ----------
const restart = page({
  analytics: true,
  title: 'Missed a few days? A 10-minute way back in | COTIB LLC',
  description: RESTART_DESCRIPTION,
  ogTitle: 'Missed a few days? A 10-minute way back in (no streak to lose)',
  twitter: true,
  canonical: RESTART_URL,
  headExtra: `
  <meta property="og:type" content="article">${restartJsonLd}`,
  main: `
    <section class="hero restart-hero" aria-labelledby="title">
      <div class="wrap">
        <p class="eyebrow"><a href="/do-the-next-thing">Do the Next Thing</a> &middot; a COTIB LLC product</p>
        <h1 id="title">Missed a few days? Here's a <span class="nobreak">10-minute</span> way back in.</h1>
        <p class="sub">No streak to lose. Nothing to catch up on.</p>
        <p class="byline">${BYLINE}</p>
        <p class="lead">Don't try to make up the days you missed. Pick the thing you stopped, shrink today's work to one move you can finish in under 10 minutes, start a timer, and stop when it ends. That's the whole method. The rest of this page gives you a line that does the shrinking for you.</p>
      </div>
    </section>

    <section aria-labelledby="line-title">
      <div class="wrap split">
        <div class="story">
          <h2 id="line-title" class="h2-sm">The line to paste</h2>
          <div class="ticks" aria-hidden="true"></div>
          <p>Put this into ChatGPT, Claude, Gemini, or any AI chat app. Swap the [brackets] for your own words.</p>
        </div>
        <div>
          <div class="paper sheet">
            <div class="sheet-meta"><span>Paste this</span><span class="sheet-tag">Fill the brackets</span></div>
            <blockquote class="prompt">I'm back on <span class="bracket">[the thing]</span> after <span class="bracket">[gap]</span> and I don't feel ready. Give me the lowest-bar version of today's work that still counts as real progress, doable in under 10 minutes. Tell me the move and the one thing I'll have when it's done.</blockquote>
          </div>
          <div class="timer-rule" aria-hidden="true">
            <div class="bar"></div>
            <div class="labels"><span>0</span><span>10 min</span></div>
          </div>
          <p class="after-sheet">You'll get one move back, and what you'll have when it's done. That's it. No plan, no catch-up schedule.</p>
        </div>
      </div>
    </section>

    <section class="example" aria-labelledby="example-title">
      <div class="wrap">
        <h2 id="example-title" class="h2-sm">What it looks like</h2>
        <p class="example-label">Example (illustrative, not a customer result)</p>
        <div class="ticks" aria-hidden="true"></div>
        <p class="example-task"><span class="who">You type:</span> "I'm back on my portfolio site after two weeks and I don't feel ready."</p>
        <p class="example-response"><span class="who">A reply might be:</span> "Open the About page and rewrite its first sentence. Done means the new sentence is saved, even if it's rough."</p>
        <p>Your reply will be different. That's fine. You only need one move.</p>
      </div>
    </section>

    <section aria-labelledby="big-title">
      <div class="wrap split-head">
        <div class="section-head">
          <h2 id="big-title">If the answer comes back too big</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <div class="story">
          <p>AI chat apps like to hand you a plan. If you get more than one move, or anything that needs research first, reply with this:</p>
          <div class="tip-prompt"><code>Too big. Smaller. One move, under 10 minutes, no research.</code></div>
          <p>Keep saying it until the move is small enough that you'd do it right now.</p>
        </div>
      </div>
    </section>

    <section id="restart" aria-labelledby="do-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="do-title">The 10-minute restart</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <p class="restart-free">${esc(RESTART_FREE_LINE)}</p>
        <ol class="restart-steps">
          ${RESTART_STEPS.map(stepHtml).join('\n          ')}
        </ol>
        <p class="restart-after">That's day one back. It counts.</p>
      </div>
    </section>

    <section aria-labelledby="streak-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="streak-title">Why there's no streak here</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <p class="statement">A streak makes a missed day feel like you lost something. So after a gap, coming back means facing a zero, and a lot of people would rather not. Here there's nothing to reset. You stopped, now you're back, and today counts the same as any other day.</p>
        <p class="restart-after">If you drift again next month, come back to this page. Same line, same 10 minutes.</p>
      </div>
    </section>

    <section aria-labelledby="faq-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="faq-title">Questions</h2>
          <div class="ticks" aria-hidden="true"></div>
        </div>
        <div class="qa">
${RESTART_FAQ.map(({ q, a }) => `          <div class="qa-item">
            <h3>${esc(q)}</h3>
            <p>${esc(a)}</p>
          </div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="free restart-cta" aria-labelledby="email-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="email-title">Get the way back in by email</h2>
          <div class="ticks" aria-hidden="true"></div>
          <p>The free Do the Next Thing tips start with this exact line. Then a few more short ones come over two weeks: Tip 2 on day 3, Tip 3 on day 7, and a bonus tip around day 14. One email at a time. Unsubscribe any time.</p>
          <a class="btn btn-primary" href="/do-the-next-thing#free">Send me the way back in (free)</a>
        </div>
      </div>
    </section>

    <section class="restart-author" aria-labelledby="author-title">
      <div class="wrap">
        <h2 id="author-title" class="h2-sm">About the author</h2>
        <div class="ticks" aria-hidden="true"></div>
        <p class="author-bio"><strong>Charles Betancourt, 25+ years in IT leadership.</strong> He spent his career leading enterprise technology teams and now runs his own businesses with AI. Do the Next Thing is a COTIB LLC product.</p>
        <p class="updated">Updated <time datetime="${MODIFIED}">${MODIFIED_LABEL}</time></p>
        <p class="restart-fine"><em>Not medical, mental-health, or financial advice. Not affiliated with or endorsed by OpenAI, Anthropic, or Google.</em></p>
      </div>
    </section>`,
});

const privacy = page({
  analytics: true,
  title: 'Privacy notice: Do the Next Thing | COTIB LLC',
  description: 'What COTIB LLC collects when you use the Do the Next Thing page or sign up for the free coaching tips, and who processes it.',
  canonical: 'https://www.cotib.com/do-the-next-thing/privacy',
  main: `
    <section class="hero" aria-labelledby="title">
      <div class="wrap">
        <article class="prose">
          <p class="eyebrow">a COTIB LLC product</p>
          <h1 id="title">Privacy notice: Do the Next Thing</h1>
          <div class="ticks" aria-hidden="true"></div>
          <p class="lead">This notice explains what COTIB LLC collects when you use the Do the Next Thing page at cotib.com/do-the-next-thing, sign up for the free coaching tips, or read the tips page. For our QuickBooks integration app, see <a href="/privacy">cotib.com/privacy</a>.</p>

          <h2>What we collect and why</h2>
          <h3>When you sign up for the free coaching tips:</h3>
          <ul>
            <li>Your email address and your consent record: the version of the signup wording you agreed to, whether you ticked the optional box for emails about paid products, when you signed up, when you clicked the confirm link, and a hashed version of your IP address (a one-way code, not the raw IP).</li>
            <li>We use a two-step signup: we only add you to our list after you click the confirm link in your email.</li>
            <li>The titles of the tips are listed on cotib.com/do-the-next-thing/tips, which anyone can read. That page has no form.</li>
            <li>Signups are checked by Cloudflare Turnstile to stop bots. Turnstile processes data such as your IP address and browser signals to do this.</li>
            <li>We use your email to send the confirm link and the free coaching tips, one short email at a time: Tip 1 when you confirm, Tip 2 on day 3 and Tip 3 on day 7, with a bonus tip around day 14. When you confirm, Resend is told to send Tips 2 and 3 and the bonus tip later, and we save those three scheduled email IDs on your contact so we can cancel them if you unsubscribe. If you tick the optional box, we also use it for occasional emails about paid Do the Next Thing products. We aren't sending those yet. You can unsubscribe any time.</li>
            <li>To slow down repeat tries, the signup form allows about 10 tries a minute from one connection. That count is kept in memory for a minute and isn't saved.</li>
          </ul>
          <p><strong>When you email us:</strong> your email address and anything you write to us.</p>
          <p>We don't sell your information, and we don't use it for advertising.</p>

          <h2>Who processes it for us</h2>
          <ul>
            <li><strong>Resend:</strong> sends our emails and stores the coaching-tips email list, including your consent record and whether you've unsubscribed.</li>
            <li><strong>Vercel:</strong> hosts this page and runs the signup, confirm, download, and unsubscribe service (serverless functions).</li>
            <li><strong>Cloudflare:</strong> provides Turnstile.</li>
          </ul>

          <h2>How long we keep it</h2>
          <ul>
            <li>Unconfirmed signups: we don't store them. The confirm link in your email works for 48 hours, and you're only added to our list if you click it.</li>
            <li>Older free sampler download links, which we no longer issue: 30 days.</li>
            <li>Tips list membership and consent record: kept on your contact in Resend for as long as the contact exists.</li>
            <li>After you unsubscribe: we keep your contact in Resend, marked unsubscribed, so we don't email you again. We don't delete it. If you sign up again later, you're only added back after you click a new confirm link.</li>
            <li>The log lines our signup service writes hold only one-way codes, never your raw email address or IP address.</li>
            <li>Resend email logs: 30 days.</li>
          </ul>

          <h2>Your choices and rights</h2>
          <ul>
            <li><strong>Unsubscribe:</strong> use the link in any of our emails. It takes effect right away.</li>
            <li><strong>Access, correction, or deletion:</strong> email <a href="mailto:customerservice@cotib.com">customerservice@cotib.com</a>. If you ask us to delete your tips contact, we'll delete it from Resend. After that we no longer have a record that you unsubscribed, but you're still only added back if you sign up and click a new confirm link.</li>
            <li>Depending on where you live, you may have other rights over your data. Email us and we'll help.</li>
            <li><strong>Do Not Track:</strong> our pages don't change behavior based on Do Not Track signals. We don't track you across other sites.</li>
          </ul>

          <h2>Contact</h2>
          <p>COTIB LLC, 155 Willowbrook Blvd, Ste 110 #2800, Wayne NJ 07470, United States<br><a href="mailto:customerservice@cotib.com">customerservice@cotib.com</a></p>

          <h2>Changes</h2>
          <p>Effective November 17, 2026.</p>
          <p>We post any update to this notice on this page with a new effective date. Material changes apply only to information collected after that date.</p>

          <p>A COTIB LLC product.</p>
        </article>
      </div>
    </section>`,
});

fs.mkdirSync(path.join(WWW, 'do-the-next-thing'), { recursive: true });
fs.writeFileSync(path.join(WWW, 'do-the-next-thing.html'), landing);
fs.writeFileSync(path.join(WWW, 'do-the-next-thing', 'privacy.html'), privacy);
fs.writeFileSync(path.join(WWW, 'do-the-next-thing', 'restart.html'), restart);
console.log('wrote www/do-the-next-thing.html, www/do-the-next-thing/privacy.html and www/do-the-next-thing/restart.html');
