"use client";
import { LayoutDashboard, Package, ArrowLeftRight, Clock3 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
const links = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/produtos", label: "Produtos", icon: Package },
  { href: "/movimentacoes", label: "Movimentações", icon: ArrowLeftRight },
  { href: "/historico", label: "Histórico", icon: Clock3 },
];
export default function Navigation() {
  const pathname = usePathname();
  return (
    <nav className="nav-list">
      {links.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={`nav-link ${pathname === href ? "active" : ""}`}
        >
          <Icon size={19} strokeWidth={2} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
