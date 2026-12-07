import { notFound } from "next/navigation";
import { CADASTRO_POR_FOTO } from "@/lib/recursos";

export default function Layout({ children }: { children: React.ReactNode }) {
  if (!CADASTRO_POR_FOTO) notFound();
  return children;
}
