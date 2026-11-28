import type { MetadataRoute } from "next";

/** Web app manifest: lets WrapUp be installed to the home screen / desktop. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WrapUp: your daily newspaper",
    short_name: "WrapUp",
    description:
      "A personalised daily newspaper built from real reporting, with every story linked to its original publishers.",
    start_url: "/newspaper?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fffbef",
    theme_color: "#fffbef",
    lang: "en",
    dir: "ltr",
    categories: ["news", "magazines"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's edition", short_name: "Edition", url: "/newspaper", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Discover", url: "/discover", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Search", url: "/search", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Saved stories", short_name: "Saved", url: "/saved", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
