import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Surco — Tienda de música",
  description: "Vinilos, CD y hallazgos musicales en San Salvador. Consultá el catálogo y enviá tu solicitud de pedido.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-SV">
      <body>{children}</body>
    </html>
  );
}
