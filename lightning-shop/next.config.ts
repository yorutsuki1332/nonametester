import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  images: {
    // 本機代理（如 Clash fake-ip）會把 Blob 網域解析成 198.18.x.x。
    // 允許的來源仍只限下方 remotePatterns。
    dangerouslyAllowLocalIP: true,
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'hhsjzpcnw03pegqu.public.blob.vercel-storage.com',
        port: '',
        pathname: '/**',
      },
      // 早期商品仍指向 Firebase Storage；前台 next/image 需允許此網域
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'tester-ec75c.firebasestorage.app',
        port: '',
        pathname: '/**',
      },
    ],
  },
  // next.config.js
  allowedDevOrigins: [
    "127.0.0.1",
    "192.168.1.131",
    "100.71.88.31",
    "100.*.*.*",
    "violette.tail3d5163.ts.net",
    "*.tail3d5163.ts.net",
  ],
};

export default nextConfig;