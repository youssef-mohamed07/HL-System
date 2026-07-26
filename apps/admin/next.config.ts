import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@hl/ui', '@hl/auth', '@hl/shared'],
  output: 'standalone',
};

export default nextConfig;
