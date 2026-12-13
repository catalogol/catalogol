import type { NextConfig } from "next";

// nomedaloja.catalogol.com mostra o catálogo (por baixo é /catalogo/nomedaloja).
// Fica aqui (e não no proxy) porque as regras de next.config são resolvidas na rede da Vercel,
// sem chamar função: cada visita e cada link pré-carregado pelo proxy contava como uma invocação.
const RESERVADOS = "www|app|admin|api|painel|mail|dominios";
const HOST_LOJA = { type: "host" as const, value: `^(?<sub>(?!(?:${RESERVADOS})\\.)[a-z0-9-]+)\\.catalogol\\.com$` };
const ROTAS_LOJA = ["carrinho", "informacoes", "obrigado", "pagamento", "rastreio", "produto/:id"];

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", has: [HOST_LOJA], destination: "/catalogo/:sub" },
        ...ROTAS_LOJA.map((r) => ({ source: `/${r}`, has: [HOST_LOJA], destination: `/catalogo/:sub/${r}` })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    // links internos são /catalogo/slug/...: no subdomínio mostramos o endereço limpo.
    // (a raiz /catalogo/slug não redireciona: o destino "/" sai com Location vazio no Next e gera loop)
    return [
      { source: "/catalogo/:slug/:path+", has: [HOST_LOJA], destination: "/:path+", permanent: true },
    ];
  },
};

export default nextConfig;
