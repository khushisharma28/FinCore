const backend = process.env.FINCORE_BACKEND_URL || 'http://localhost:3000';

/** Proxy API requests through the frontend origin. Configure the backend URL at deploy time. */
const nextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
