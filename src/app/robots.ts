import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gtnh.statcat.co.uk";
  return {
    rules: [
      {
        userAgent: "*",
        // The app is one page; everything a crawler can read lives on it.
        allow: ["/"],
        // JSON endpoints and dataset shards have no place in an index.
        disallow: ["/api/", "/datasets/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
