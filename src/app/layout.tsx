import type { Metadata } from "next";
import { ScanLine } from "lucide-react";
import Link from "next/link";
import Navigation from "@/components/navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rastreia | Estoque com clareza",
  description: "Controle de localização e movimentações de autopeças",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body>
        <div className="app-shell">
          <aside className="sidebar" aria-label="Navegação principal">
            <Link href="/" className="brand">
              <span className="brand-icon">
                <ScanLine size={23} strokeWidth={2.4} />
              </span>
              <span>
                rastreia<span className="brand-dot">.</span>
              </span>
            </Link>
            <div className="workspace-label">ESPAÇO DE TRABALHO</div>
            <Navigation />
            <div className="sidebar-bottom">
              <div className="company-avatar">AH</div>
              <div>
                <strong>Autopeças Horizonte</strong>
                <span>Ambiente demonstrativo</span>
              </div>
            </div>
          </aside>
          <main className="main-content">{children}</main>
        </div>
      </body>
    </html>
  );
}
