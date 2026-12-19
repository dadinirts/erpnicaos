import type { Metadata } from "next";
import "./globals.css";
import { getSettings } from "@/lib/db";
import { CartProvider } from "@/components/cart-provider";
import { Navbar } from "@/components/navbar";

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
  let brandName = "ERPNICAOS";
  try {
    brandName = getSettings().brand_name;
  } catch {
    // Fallback during static build contexts
  }

  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <CartProvider>
          <Navbar brandName={brandName} />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
