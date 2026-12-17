import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only used for local previews; keep it out of the bundle so its WebAssembly files load normally.
  serverExternalPackages: ["@electric-sql/pglite"],

  // Chrillion as a plain HTML/JS game: delete app/chrillion/page.tsx, put the game in public/chrillion/,
  // and uncomment this so /chrillion opens public/chrillion/index.html (its relative script/image paths keep working).
  // async redirects() {
  //   return [{ source: "/chrillion", destination: "/chrillion/index.html", permanent: false }];
  // },
};

export default nextConfig;
