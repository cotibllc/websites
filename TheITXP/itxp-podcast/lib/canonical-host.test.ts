// Guards canonical host consistency: Vercel redirects www.theitxp.com -> theitxp.com,
// so metadataBase, sitemap.ts, JSON-LD, Footer, robots.txt, and llms.txt must all use
// apex https://theitxp.com rather than www.theitxp.com.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

test("metadataBase, sitemap, robots.txt, llms.txt, JSON-LD, and footer use apex https://theitxp.com", () => {
  assert.match(read("app/layout.tsx"), /metadataBase:\s*new URL\("https:\/\/theitxp\.com"\)/);
  assert.match(read("app/sitemap.ts"), /const BASE = "https:\/\/theitxp\.com";/);
  assert.match(read("public/robots.txt"), /^Sitemap: https:\/\/theitxp\.com\/sitemap\.xml$/m);

  for (const rel of [
    "app/layout.tsx",
    "app/sitemap.ts",
    "app/page.tsx",
    "app/[slug]/page.tsx",
    "components/Footer.tsx",
    "public/robots.txt",
    "public/llms.txt",
  ]) {
    assert.doesNotMatch(read(rel), /www\.theitxp\.com/, `${rel} still references www.theitxp.com`);
  }

  for (const rel of ["components/Nav.tsx", "components/Footer.tsx"]) {
    assert.doesNotMatch(read(rel), /www\.techleadshift\.com/, `${rel} still references www.techleadshift.com`);
  }

  const robots = read("public/robots.txt");
  const lastStar = robots.slice(robots.lastIndexOf("User-agent: *"));
  assert.match(lastStar, /^Disallow: \/cdn-cgi\/$/m);
  assert.match(lastStar, /^Disallow: \/api\/$/m);
});
