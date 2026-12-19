import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ERPNICAOS — Sistema Web Comercial + Mini App CRM",
  description:
    "Landing Comercial, Catálogo Digital, Cotizador NIO/USD y Mini CRM interno.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
