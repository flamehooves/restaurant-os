import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: let phones and tablets on the same Wi-Fi load the dev server's scripts
  // (open http://<this Mac's IP>:3000). Next blocks other origins by default.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  // Basic security headers on every response (no CSP yet: add one after testing every page)
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ],
    }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
