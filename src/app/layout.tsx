import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import content from "@content/experience.json";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: content.site.title,
  description: content.site.description,
  // Os endereços são pessoais e não devem aparecer em buscadores.
  robots: { index: false, follow: false },
  // Evita que o iOS transforme números do texto em links de telefone.
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#071226",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
