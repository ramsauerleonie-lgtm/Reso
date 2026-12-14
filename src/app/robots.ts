import type { MetadataRoute } from "next";

/** Interne Anwendung: keine Aufnahme in Suchmaschinen. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
