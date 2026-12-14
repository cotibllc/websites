import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import sitemap from "../app/sitemap";
import { generateMetadata as searchMetadata } from "../app/search/page";
import { BRAND_SUFFIX, DESCRIPTION_LIMIT, TITLE_LIMIT, jargonPageTitle, metaDescription, pageTitle } from "./seo";
import { getSortedPostsData } from "./blog";
import { getFieldMemoBody, getFieldMemoCanonical } from "./field-memo-content";
import { getAllJargonEntriesIncludingScheduled } from "./jargon";

test("pageTitle keeps the brand suffix when it fits, drops it when it doesn't", () => {
  assert.equal(pageTitle("The Reorg"), "The Reorg | Corporate Hardcore");
  assert.equal(pageTitle("The Meeting That Could Have Been an Email"), "The Meeting That Could Have Been an Email");
  assert.equal(
    pageTitle("How to Survive a Corporate Reorg Without Losing Your Mind (or Your Job)"),
    "How to Survive a Corporate Reorg Without Losing Your Mind",
  );
  assert.equal(
    pageTitle("AutoMinutes Says Confidence 94%. Greg Was Not on the Call."),
    "AutoMinutes Says Confidence 94%. Greg Was Not on the Call.",
  );
  assert.equal(pageTitle("Long headline", "Short"), "Short" + BRAND_SUFFIX);
});

test("metaDescription keeps whole sentences, first and last first", () => {
  assert.equal(
    metaDescription(
      "The org chart arrived this morning. My box moved two inches to the right. Same level, same responsibilities, same reporting structure. The department got a new name.",
    ),
    "The org chart arrived this morning. My box moved two inches to the right. The department got a new name.",
  );
  assert.equal(metaDescription("Short and fine."), "Short and fine.");
});

const posts = getSortedPostsData();

test("every Field Note title and meta description fits the limits", () => {
  assert.ok(posts.length > 20);
  for (const p of posts) {
    const t = pageTitle(p.title, p.seoTitle);
    const d = metaDescription(p.description);
    assert.ok(t.length <= TITLE_LIMIT, `${p.slug} title ${t.length}: ${t}`);
    assert.ok(d.length > 0 && d.length <= DESCRIPTION_LIMIT, `${p.slug} description ${d.length}`);
    assert.doesNotMatch(t + d, /[\u2013\u2014]/, p.slug);
  }
});

test("every Field Memo title and meta description fits the limits", async () => {
  const dir = path.join(process.cwd(), "src/content/field-memos");
  const slugs = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
  assert.ok(slugs.includes("direct-report"));
  for (const slug of slugs) {
    const m = await getFieldMemoBody(slug);
    assert.ok(m, slug);
    const t = pageTitle(m.title, m.seoTitle);
    const d = metaDescription(m.description);
    assert.ok(t.length <= TITLE_LIMIT, `${slug} title ${t.length}: ${t}`);
    assert.ok(d.length > 0 && d.length <= DESCRIPTION_LIMIT, `${slug} description ${d.length}`);
  }
});

test("jargonPageTitle includes corporate jargon intent and keeps brand suffix when <= 60 chars", () => {
  assert.equal(
    jargonPageTitle("Bandwidth"),
    "Bandwidth Meaning in Corporate Jargon | Corporate Hardcore",
  );
  assert.equal(
    jargonPageTitle("Calibration"),
    "Calibration Meaning in Corporate Jargon | Corporate Hardcore",
  );
  assert.equal(
    jargonPageTitle("Growth Opportunity"),
    "Growth Opportunity Meaning in Corporate Jargon",
  );
});

test("every glossary entry, live or scheduled, fits the limits", () => {
  for (const j of getAllJargonEntriesIncludingScheduled()) {
    const t = jargonPageTitle(j.title);
    const d = metaDescription(j.description);
    assert.ok(t.length <= TITLE_LIMIT, `${j.slug} title ${t.length}: ${t}`);
    assert.ok(d.length > 0 && d.length <= DESCRIPTION_LIMIT, `${j.slug} description ${d.length}`);
    assert.doesNotMatch(t + d, /[\u2013\u2014]/, j.slug);
  }
});

test("sitemap excludes Field Memos whose canonical overrides /field-memos/<slug> and keeps static pages off dynamic new Date()", () => {
  assert.equal(getFieldMemoCanonical("growth-paths"), "/blog/growth-paths");
  assert.equal(getFieldMemoCanonical("direct-report"), undefined);

  const entries = sitemap();
  const urls = new Set(entries.map((e) => e.url));
  assert.ok(!urls.has("https://www.corphardcore.com/field-memos/growth-paths"), "canonicalized memo excluded from sitemap");
  assert.ok(urls.has("https://www.corphardcore.com/blog/growth-paths"), "canonical blog post stays in sitemap");
  assert.ok(urls.has("https://www.corphardcore.com/field-memos/direct-report"), "self-canonical memo stays in sitemap");

  for (const staticPath of ["/about", "/company", "/contact", "/privacy", "/terms", "/start-here", "/characters", "/merch"]) {
    const entry = entries.find((e) => e.url === `https://www.corphardcore.com${staticPath}`);
    assert.ok(entry, staticPath);
    assert.equal(entry.lastModified, undefined, `${staticPath} should not emit synthetic dynamic lastModified`);
  }
});

test("/search metadata carries noindex, follow and robots.txt blocks /cdn-cgi/ and /api/", async () => {
  const emptySearch = await searchMetadata({ searchParams: Promise.resolve({}) });
  const querySearch = await searchMetadata({ searchParams: Promise.resolve({ q: "synergy" }) });
  assert.deepEqual(emptySearch.robots, { index: false, follow: true });
  assert.deepEqual(querySearch.robots, { index: false, follow: true });

  const robots = fs.readFileSync(path.join(process.cwd(), "public/robots.txt"), "utf8");
  const lastStar = robots.slice(robots.lastIndexOf("User-agent: *"));
  assert.match(lastStar, /^Disallow: \/cdn-cgi\/$/m);
  assert.match(lastStar, /^Disallow: \/api\/$/m);
  assert.match(robots, /^Sitemap: https:\/\/www\.corphardcore\.com\/sitemap\.xml$/m);
});
