import { notFound } from "next/navigation";
import { SERVICOS_EXTRAS } from "@/lib/recursos";

export default function Layout({ children }: { children: React.ReactNode }) {
  if (!SERVICOS_EXTRAS) notFound();
  return children;
}
