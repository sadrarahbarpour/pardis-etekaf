import type { NextConfig } from 'next';

const isHfSpace = Boolean(process.env.SPACE_HOST);

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    const securityHeaders = [
      isHfSpace
        ? {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' https://huggingface.co https://*.hf.space",
          }
        : { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
    ];

    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
