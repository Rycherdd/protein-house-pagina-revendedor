/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: import.meta.dirname,
  // O modelo HTML da página de revenda é lido do disco em tempo de execução.
  outputFileTracingIncludes: {
    "/": ["./templates/**/*"],
    "/**/*": ["./templates/**/*"],
  },
};

export default nextConfig;
