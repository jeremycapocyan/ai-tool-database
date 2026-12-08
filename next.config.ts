import type { NextConfig } from "next";
const exported = process.env.SITES_EXPORT === "1";
const config: NextConfig = {
  ...(exported ? { output: "export" as const, pageExtensions: ["tsx"] } : {}),
  poweredByHeader: false,
  images: { unoptimized: true },
};
export default config;
