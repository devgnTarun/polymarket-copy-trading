/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    // Ensure server routes use Node builds of these packages (avoid web bundle)
    serverComponentsExternalPackages: [
      "ethers",
      "@ethersproject/abi",
      "@ethersproject/bytes",
      "@ethersproject/constants",
      "@ethersproject/providers",
    ],
  },
};

export default nextConfig;
