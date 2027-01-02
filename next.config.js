module.exports = {
  // Hides the small Next.js badge, because it covers the menu bar
  devIndicators: false,
  // Lets you open "npm run dev" from a phone on the same Wi-Fi
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  // The browser calls /api and Next.js passes it to the backend
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.BACKEND_URL || 'http://127.0.0.1:8000'}/:path*` }]
  }
}
