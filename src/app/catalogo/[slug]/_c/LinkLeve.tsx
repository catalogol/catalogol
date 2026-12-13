import NextLink from "next/link";
import type { ComponentProps } from "react";

/** Link do catálogo sem pré-carregamento: cada link visível pré-carregado vira uma chamada de função na Vercel. */
export default function Link({ prefetch = false, ...p }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...p} />;
}
