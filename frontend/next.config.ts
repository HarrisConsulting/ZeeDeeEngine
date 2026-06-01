import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',      // 👈 This forces Next.js to generate the "out" folder
  images: {
    unoptimized: true, // 👈 Required for static deployments to bypass image optimization servers
  },
};

export default nextConfig;
