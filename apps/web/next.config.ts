import type { NextConfig } from "next";

// Supabase: API, Realtime e fotos (URLs assinadas do Storage).
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseWs = supabase.replace(/^https:/, "wss:");
const dev = process.env.NODE_ENV !== "production";

// CSP sem nonce (o app é quase todo dinâmico, mas nonce obrigaria tudo a renderizar por requisição):
// bloqueia script/frames/objetos de fora, envio de formulário para outros sites e o app dentro de iframe.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs}${dev ? " ws: http://localhost:*" : ""}`.trim(),
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Páginas criativas soltas em public/create/<nome>/index.html (sem login, sem dados): só liberam as fontes do Google.
const cspCreate = csp
  .replace("style-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com")
  .replace("font-src 'self' data:", "font-src 'self' data: https://fonts.gstatic.com");

const nextConfig: NextConfig = {
  transpilePackages: ["@ct/core"],
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/create/spheric", destination: "/create/isobara", permanent: false }];
  },
  async rewrites() {
    return [
      { source: "/create", destination: "/create/index.html" },
      { source: "/create/:nome", destination: "/create/:nome/index.html" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      // Vem depois: a mesma chave aqui substitui a de cima.
      { source: "/create", headers: [{ key: "Content-Security-Policy", value: cspCreate }] },
      { source: "/create/:path*", headers: [{ key: "Content-Security-Policy", value: cspCreate }] },
    ];
  },
  // Fotos são comprimidas no navegador antes de subir; 3 MB é folga para o resto do formulário.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
