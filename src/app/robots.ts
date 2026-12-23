import type { MetadataRoute } from "next";

/** Closed from indexing: this is a review deployment, not a public site. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
