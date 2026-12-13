import type { MetadataRoute } from "next";

/** Plans live in the browser, so the sitemap is the pages a crawler can actually read. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gtnh.statcat.co.uk";
  return [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
  ];
}
