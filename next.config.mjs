/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dev only: allow opening the dev server from other devices / the LAN IP
  // (otherwise Next blocks its dev scripts and the page never hydrates).
  allowedDevOrigins: ["10.124.180.189"],

  // firebase-admin uses Node.js built-ins — exclude from client bundles
  serverExternalPackages: ["firebase-admin"],

  // All pages are dynamic (Firebase Firestore can't run during static export)
  // This is correct for a SaaS dashboard that fetches real-time data
  output: undefined,

  // Allow images from Instagram CDN
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "scontent.cdninstagram.com" },
      { protocol: "https", hostname: "graph.facebook.com" },
      { protocol: "https", hostname: "graph.instagram.com" },
    ],
  },

  // Skip static generation errors — all pages are client-rendered via "use client" + force-dynamic
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
