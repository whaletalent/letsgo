import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Fully static site, hosted on GitHub Pages: `next build` writes `out/`.
  output: "export",
  trailingSlash: true,
  // Set when the site lives under a path prefix, e.g. `/letsgo` on GitHub Pages.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // The e2e run uses its own build dir so it can coexist with `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // `#content` is Velite's output (`.velite` by default, see tsconfig paths).
  // The e2e build writes its fixture content elsewhere and points it there.
  ...(process.env.VELITE_OUT && {
    turbopack: {
      resolveAlias: { "#content": `./${process.env.VELITE_OUT}/index.js` },
    },
  }),
};

export default nextConfig;
