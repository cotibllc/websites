import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import nextConfig from "../next.config";
import { SITE_DESCRIPTION, SITE_TITLE } from "./site";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

describe("site metadata fits search result limits (Rule 37 audit)", () => {
  it("title is 60 characters or fewer", () => {
    assert.ok(SITE_TITLE.length <= 60, String(SITE_TITLE.length));
  });
  it("meta description is 160 characters or fewer", () => {
    assert.ok(SITE_DESCRIPTION.length <= 160, String(SITE_DESCRIPTION.length));
  });
  it("no em or en dashes", () => {
    assert.doesNotMatch(SITE_TITLE + SITE_DESCRIPTION, /[\u2013\u2014]/);
  });
});

describe("Search Console indexing hygiene", () => {
  it("ships favicon.ico, icon.svg, apple-icon.png, and a noindex not-found page", () => {
    for (const rel of ["app/favicon.ico", "app/icon.svg", "app/apple-icon.png", "app/not-found.tsx"]) {
      assert.ok(existsSync(join(ROOT, rel)), `${rel} missing`);
    }
    const notFound = readFileSync(join(ROOT, "app/not-found.tsx"), "utf8");
    assert.match(notFound, /robots:\s*\{\s*index:\s*false\s*\}/);
    assert.doesNotMatch(notFound, /[\u2013\u2014]/);
  });

  it("permanently redirects legacy /index.html to /", async () => {
    assert.ok(nextConfig.redirects, "nextConfig.redirects defined");
    const redirects = await nextConfig.redirects();
    assert.ok(
      redirects.some((r) => r.source === "/index.html" && r.destination === "/" && r.permanent === true),
      "missing /index.html permanent redirect"
    );
  });

  it("robots.txt disallows /cdn-cgi/ and /api/ and declares apex sitemap", () => {
    const robots = readFileSync(join(ROOT, "public/robots.txt"), "utf8");
    const lastStar = robots.slice(robots.lastIndexOf("User-agent: *"));
    assert.match(lastStar, /^Disallow: \/cdn-cgi\/$/m);
    assert.match(lastStar, /^Disallow: \/api\/$/m);
    assert.match(robots, /^Sitemap: https:\/\/techleadshift\.com\/sitemap\.xml$/m);
  });

  it("Footer and llms.txt link directly to canonical sister-site hosts", () => {
    const footer = readFileSync(join(ROOT, "components/Footer.tsx"), "utf8");
    assert.doesNotMatch(footer, /www\.theitxp\.com/);
    assert.match(footer, /https:\/\/theitxp\.com/);

    const llms = readFileSync(join(ROOT, "public/llms.txt"), "utf8");
    assert.doesNotMatch(llms, /https:\/\/cotib\.com\b/);
    assert.match(llms, /https:\/\/www\.cotib\.com/);
  });
});
