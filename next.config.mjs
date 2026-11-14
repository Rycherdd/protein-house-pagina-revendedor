/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite gerar um build de teste em outra pasta sem mexer no .next principal.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: import.meta.dirname,
  // O modelo HTML da página de revenda é lido do disco em tempo de execução.
  outputFileTracingIncludes: {
    "/": ["./templates/**/*"],
    "/**/*": ["./templates/**/*"],
  },
};

export default nextConfig;
