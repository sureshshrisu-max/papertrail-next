import type { NextConfig } from 'next';

const config: NextConfig = {
  // Without this, Next looks for a lockfile in the folders above this one.
  turbopack: { root: import.meta.dirname },
};

export default config;
