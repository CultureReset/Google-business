/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@gbp/core'],
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },

  // @gbp/core is authored in ESM-correct TypeScript, where relative imports
  // carry a .js specifier that resolves to the .ts source. Bundlers need to be
  // told about that mapping; tsc already understands it.
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      '.js': ['.ts', '.tsx', '.js'],
    };
    return config;
  },
};
export default nextConfig;
