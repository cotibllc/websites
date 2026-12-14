import { MetadataRoute } from "next";
import { getSortedPostsData } from "@/lib/blog";
import { getFieldMemoCanonical } from "@/lib/field-memo-content";
import { getSortedJargonData } from "@/lib/jargon";
import { fieldMemos } from "@/data/field-memos";

// Publish date filter: future dated glossary entries stay hidden until 00:00
// New York time on their date. Keep equal to JARGON_REVALIDATE_SECONDS in
// src/lib/jargon.ts (route config must be a literal).
export const revalidate = 900;

const BASE = "https://www.corphardcore.com";

function newestDate(dates: Date[]): Date | undefined {
  const valid = dates.filter((d) => !Number.isNaN(d.getTime()));
  if (valid.length === 0) return undefined;
  return valid.reduce((a, b) => (a.getTime() >= b.getTime() ? a : b));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getSortedPostsData();
  const jargonPosts = getSortedJargonData();

  const postPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${BASE}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const jargonPages: MetadataRoute.Sitemap = jargonPosts.map((post) => ({
    url: `${BASE}/blog/jargon/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));

  // Exclude memos whose markdown frontmatter points canonical at another route
  // (e.g. growth-paths -> /blog/growth-paths), so sitemap.xml never submits a
  // URL that canonicalizes away from itself.
  const memoPages: MetadataRoute.Sitemap = fieldMemos.flatMap((memo) => {
    if (!memo.slug) return [];
    const selfPath = `/field-memos/${memo.slug}`;
    const canonicalOverride = getFieldMemoCanonical(memo.slug);
    if (canonicalOverride && canonicalOverride !== selfPath && canonicalOverride !== `${BASE}${selfPath}`) {
      return [];
    }
    return [
      {
        url: `${BASE}${selfPath}`,
        lastModified: new Date(memo.published),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
    ];
  });

  const latestPost = newestDate(posts.map((p) => new Date(p.date)));
  const latestJargon = newestDate(jargonPosts.map((p) => new Date(p.date)));
  const latestMemo = newestDate(fieldMemos.map((m) => new Date(m.published)));
  const latestOverall = newestDate(
    [latestPost, latestJargon, latestMemo].filter((d): d is Date => Boolean(d))
  );

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE, ...(latestOverall ? { lastModified: latestOverall } : {}), changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE}/start-here`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/blog`, ...(latestPost ? { lastModified: latestPost } : {}), changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/glossary`, ...(latestJargon ? { lastModified: latestJargon } : {}), changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/field-memos`, ...(latestMemo ? { lastModified: latestMemo } : {}), changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/characters`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/merch`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/about`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/company`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/contact`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${BASE}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  return [...staticPages, ...postPages, ...memoPages, ...jargonPages];
}
