// Guide email templates: delivery (sent right away), day 3 and day 7.
// RC lead-magnet copy from EE Marketing finals (locked Dec 6, 2026).
// Every email shares a CAN-SPAM footer: business identity, postal address
// and a working unsubscribe link. China delivery copy is unchanged.
const site = require('../config/site');
const chinaChecklist = require('./china-checklist');

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function publicBaseUrl() {
  return (process.env.PUBLIC_BASE_URL || site.siteUrl).replace(/\/$/, '');
}

function unsubscribeUrl(token) {
  return `${publicBaseUrl()}/unsubscribe?t=${encodeURIComponent(token)}`;
}

const DISCLOSURE = {
  short: `Earned Escape is an affiliate of ${site.brand.parentAgency} through Charles Betancourt, Independent Advisor.`,
  operated: `Earned Escape is operated by ${site.brand.business} and is an affiliate of ${site.brand.parentAgency} through Charles Betancourt, Independent Advisor.`,
};

// CAN-SPAM footer: disclosure, postal address and a working unsubscribe link
// (the reply option from the EE Marketing copy is kept as a fallback).
function footerHtml(token, disclosure) {
  return `
  <hr style="margin: 32px 0 16px; border: none; border-top: 1px solid #eee;">
  <p style="font-size: 13px; color: #555; margin: 0 0 4px;">${escapeHtml(disclosure)}</p>
  <p style="font-size: 12px; color: #777; margin: 0 0 4px;">${escapeHtml(site.brand.mailingAddress)}</p>
  <p style="font-size: 12px; color: #777; margin: 0;">Rather not get emails from Earned Escape? <a href="${unsubscribeUrl(token)}" style="color: #555; text-decoration: underline;">Unsubscribe here</a>, or just reply "unsubscribe" and I'll take you off the list.</p>`;
}

// Two-sentence disclosure locked Dec 6, 2026, for the RC lead-magnet sequence
// only. China delivery keeps footerHtml() and DISCLOSURE.operated.
const RC_DISCLOSURE =
  'Earned Escape is run by Chuck (Charles Betancourt), Independent Advisor, an affiliate of Castle Dreams Travel. Earned Escape is operated by COTIB Adventures LLC.';

function rcFooterHtml(token) {
  const postal = `COTIB Adventures LLC, ${site.brand.mailingAddress}`;
  // 12px #666 on white is 5.74:1, which meets WCAG AA (4.5:1). #777 was 4.48:1.
  return `
  <hr style="margin: 32px 0 16px; border: none; border-top: 1px solid #eee;">
  <p style="font-size: 13px; color: #555; margin: 0 0 4px;">${escapeHtml(RC_DISCLOSURE)}</p>
  <p style="font-size: 12px; color: #666; margin: 0 0 4px;">${escapeHtml(postal)}</p>
  <p style="font-size: 12px; color: #666; margin: 0;">Rather not get these follow-up emails? <a href="${unsubscribeUrl(token)}" style="color: #555; text-decoration: underline;">Unsubscribe here</a>, or just reply "unsubscribe" and I'll take you off the list.</p>`;
}

// RFC 2369 and RFC 8058 one-click unsubscribe headers for Resend.
function listUnsubscribeHeaders(token) {
  return {
    'List-Unsubscribe': `<${unsubscribeUrl(token)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

const P = 'margin: 0 0 16px;';
const BTN = 'display:inline-block; padding:12px 24px; background:#2A164E; color:#fff; text-decoration:none; border-radius:4px;';

// Preview text goes in a hidden preheader span at the top of the body.
const shell = (preview, inner) => `<!DOCTYPE html>
<html>
<body style="font-family: system-ui, -apple-system, sans-serif; color: #222; max-width: 560px; margin: 0 auto; padding: 32px 24px; line-height: 1.6;">
<span style="display:none !important; visibility:hidden; opacity:0; color:transparent; height:0; width:0; max-height:0; max-width:0; overflow:hidden; mso-hide:all;">${escapeHtml(preview)}</span>
${inner}
</body>
</html>`;

// Copy source: EE Marketing emails-FINAL.md (locked Dec 6, 2026).
// Email 1 button goes to the PDF path; /guide stays as a text link (Chuck, Dec 6).
const TEMPLATES = {
  rc: {
    delivery: {
      subject: "Here's your guide! (Plus the one cruise mistake that drives me crazy)",
      preview: "Here's your guide! Plus the one cruise mistake that drives me crazy",
      html({ name, guide, token }) {
        return shell(this.preview, `
  <p style="${P}">Hi ${escapeHtml(name)},</p>
  <p style="${P}">Thanks for requesting the guide! As promised, here is the link to download <strong>${escapeHtml(guide.fullTitle)}</strong>:</p>
  <p style="margin: 24px 0;"><a href="${publicBaseUrl()}${guide.pdfPath}" style="${BTN}">Download The Guide</a></p>
  <p style="${P}"><a href="${publicBaseUrl()}/guide">earnedescape.agency/guide</a></p>
  <p style="${P}">I put this together because, after 25+ years in IT management, I still start with the details. The two places first-time cruisers get tripped up most are picking the wrong ship class, and misunderstanding how dining works.</p>
  <p style="${P}">If you only take one thing away from the guide, pay close attention to <strong>Mistake #2</strong>. It is the single biggest money-waster I see on big ship family sailings.</p>
  <p style="${P}">Give it a read, and if you have any questions about a specific ship or itinerary you're looking at, just reply to this email. I read every single one.</p>
  <p style="margin: 20px 0 0;">Talk soon,<br>Chuck Betancourt<br>Earned Escape by COTIB Adventures LLC</p>
${rcFooterHtml(token)}`);
      },
    },
    day3: {
      subject: 'Quick question about your cruise plans...',
      preview: 'Your first decision should be the ship.',
      html({ name, token }) {
        return shell(this.preview, `
  <p style="${P}">Hi ${escapeHtml(name)},</p>
  <p style="${P}">I hope you found the cruiser's guide helpful!</p>
  <p style="${P}">Since you're currently in the research phase, I wanted to pass along a quick piece of advice that usually surprises first-time cruisers.</p>
  <p style="${P}">A lot of people think their first decision should be picking a destination (like "The Bahamas" or "The Western Caribbean"). In reality, <strong>your first decision should be the ship.</strong></p>
  <p style="${P}">On modern cruise lines like Royal Caribbean, the ship <em>is</em> the destination. The experience on an older Radiance-class ship is fundamentally different from a massive Oasis-class ship, even if they are sailing to the exact same ports.</p>
  <p style="${P}">Are you currently leaning toward a specific cruise line, or are you still wide open?</p>
  <p style="margin: 20px 0 0;">Warmly,<br>Chuck Betancourt<br>Earned Escape by COTIB Adventures LLC</p>
${rcFooterHtml(token)}`);
      },
    },
    day7: {
      subject: "Let's get the logistics out of the way",
      preview: 'A 30-minute planning call with me, zero pressure.',
      html({ name, token }) {
        return shell(this.preview, `
  <p style="${P}">Hi ${escapeHtml(name)},</p>
  <p style="${P}">Planning a cruise can quickly turn from exciting to overwhelming once you start looking at deck plans, beverage packages, and dining reservations.</p>
  <p style="${P}">I built Earned Escape to take that mental load off of families, so you have room to choose what you want. You shouldn't need a spreadsheet just to figure out how to feed your family on vacation.</p>
  <p style="${P}">If you're starting to feel stuck, or if you just want a second set of eyes on an itinerary you're considering, let's hop on a quick 30-minute planning call. There's zero pressure. Trips booked through my suppliers are planned at no extra fee.</p>
  <p style="margin: 24px 0;"><a href="${publicBaseUrl()}/plan" style="${BTN}">Reserve My Planning Call</a></p>
  <p style="${P}">Either way, I hope you have an incredible trip. You've earned it!</p>
  <p style="margin: 20px 0 0;">Best,<br>Chuck Betancourt<br>Earned Escape by COTIB Adventures LLC</p>
${rcFooterHtml(token)}`);
      },
    },
  },
  // China entry checklist. Delivery only. The checklist itself is EE
  // Marketing's checklist.md verbatim (lib/china-checklist.js). The subject,
  // preview and the one intro line are Web Design placeholders for EE
  // Marketing to confirm. Footer is the shared CAN-SPAM footer.
  china: {
    delivery: {
      subject: 'Your China Entry Checklist',
      preview: 'Printable: visa or 240-hour transit, payments, phone and arrival, each with the official link.',
      html({ guide, token }) {
        return shell(this.preview, `
  <p style="${P}">Here's your ${escapeHtml(guide.fullTitle)}. The printable PDF is below, and the full list is in this email too.</p>
  <p style="margin: 24px 0;"><a href="${publicBaseUrl()}${guide.pdfPath}" style="${BTN}">Download The Checklist</a></p>
  ${chinaChecklist.emailHtml()}
  <p style="margin: 24px 0;"><a href="${publicBaseUrl()}/plan" style="${BTN}">Plan your China trip</a></p>
  <p style="margin: 20px 0 0; color: #0D0821;">Chuck<br><span style="font-size: 13px; color: #666;">Earned Escape by COTIB Adventures LLC</span></p>
${footerHtml(token, DISCLOSURE.operated)}`);
      },
    },
  },
};

function getTemplates(guideType) {
  return TEMPLATES[guideType] || null;
}

module.exports = { getTemplates, listUnsubscribeHeaders, unsubscribeUrl, escapeHtml };
