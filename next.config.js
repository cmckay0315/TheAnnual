const withPWA = require('next-pwa')({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
})

/** @type {import('next').NextConfig} */
const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

// STATIC_EXPORT=1 builds the pages as plain files for Firebase Hosting (seconds to publish). The
// /api routes run separately on App Hosting and aren't part of that build.
const staticExport = process.env.STATIC_EXPORT === '1'

const nextConfig = {
  reactStrictMode: true,
  ...(staticExport ? { output: 'export', images: { unoptimized: true } } : {}),
  // Serve Firebase's sign-in helper pages from this site's own domain. With
  // NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN set to this domain, Google/Apple sign-in works from the
  // iPhone home-screen app, which blocks the default cross-domain redirect.
  async rewrites() {
    if (!firebaseProject || staticExport) return []
    return [
      { source: '/__/auth/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/auth/:path*` },
      { source: '/__/firebase/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/firebase/:path*` },
    ]
  },
}

module.exports = withPWA(nextConfig)
