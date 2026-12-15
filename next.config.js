const withPWA = require('next-pwa')({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
})

/** @type {import('next').NextConfig} */
const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

const nextConfig = {
  reactStrictMode: true,
  // Serve Firebase's sign-in helper pages from this site's own domain. With
  // NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN set to this domain, Google/Apple sign-in works from the
  // iPhone home-screen app, which blocks the default cross-domain redirect.
  async rewrites() {
    if (!firebaseProject) return []
    return [
      { source: '/__/auth/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/auth/:path*` },
      { source: '/__/firebase/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/firebase/:path*` },
    ]
  },
}

module.exports = withPWA(nextConfig)
