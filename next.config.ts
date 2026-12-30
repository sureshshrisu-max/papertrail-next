import type { NextConfig } from 'next';

const config: NextConfig = {
  // Without this, Next looks for a lockfile in the folders above this one.
  turbopack: { root: import.meta.dirname },
  // Stops `next dev` from adding files of its own to the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
