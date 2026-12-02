# Catalogol

Catálogo digital de camisas de time para lojistas, com pedido direto no WhatsApp.
Um app, um banco (multi-tenant), fotos no Cloudflare R2.

## Como configurar

1. **Supabase**: no SQL Editor, rode `supabase/schema.sql`.
2. **Cloudflare R2**: crie o bucket `catalogol-fotos`, ative o acesso público e crie uma chave de API com escrita.
3. **Vercel**: importe este repositório e cadastre as variáveis de `.env.example`.

## Importador do Yupoo

- `POST /api/importar/albuns`: lista os álbuns de uma página do Yupoo e marca os já importados.
- `POST /api/importar/produto`: importa um álbum (baixa as fotos com o Referer certo, sobe pro R2 e cria o produto).

Os dois exigem o login do lojista (`Authorization: Bearer <token do Supabase>`).

## Desenvolvimento

```
npm install --legacy-peer-deps
npm run dev
npx vitest run
```
