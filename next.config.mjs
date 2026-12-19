/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',

  // Everyone signs in at /login; keep old admin bookmarks working.
  async redirects() {
    return [{ source: '/admin/login', destination: '/login', permanent: false }];
  },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
};

export default nextConfig;