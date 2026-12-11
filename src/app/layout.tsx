import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catalogol",
  description: "Crie sua loja online de camisas de time em minutos, com pagamento por Pix e cartão.",
  applicationName: "Catalogol",
};

export const viewport: Viewport = { themeColor: "#0A5CFF" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-white text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
