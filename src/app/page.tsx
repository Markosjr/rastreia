import Link from "next/link";
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Package,
  Boxes,
  Clock3,
} from "lucide-react";
import { getDb, listMovements, listProducts } from "@/lib/stock";
import { formatDate, movementLabel } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function Home() {
  const products = listProducts(getDb());
  const movements = listMovements(getDb(), 5);
  const units = products.reduce((sum, p) => sum + p.total, 0);
  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <div className="eyebrow">VISÃO GERAL</div>
          <h1>Bom dia, equipe Horizonte</h1>
          <p>Seu estoque, organizado em cada endereço.</p>
        </div>
        <div className="header-date">
          {new Intl.DateTimeFormat("pt-BR", {
            dateStyle: "long",
            timeZone: "America/Sao_Paulo",
          }).format(new Date())}
        </div>
      </header>
      <section className="welcome-panel">
        <div>
          <span className="welcome-kicker">CONTROLE DE ESTOQUE</span>
          <h2>Saiba onde está cada peça.</h2>
          <p>
            Registre entradas, transferências e saídas com o saldo atualizado na
            hora.
          </p>
          <Link href="/movimentacoes" className="button button-light">
            Nova movimentação <ArrowRight size={17} />
          </Link>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-shelf">
            <span />
            <span />
            <span />
          </div>
          <div className="art-shelf second">
            <span />
            <span />
            <span />
          </div>
          <div className="art-glow" />
        </div>
      </section>
      <section className="stats-grid" aria-label="Resumo do estoque">
        <div className="stat-card">
          <div className="stat-icon teal">
            <Package size={21} />
          </div>
          <span>Produtos cadastrados</span>
          <strong>{products.length}</strong>
          <small>Itens no catálogo</small>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber">
            <Boxes size={21} />
          </div>
          <span>Unidades em estoque</span>
          <strong>{units}</strong>
          <small>Somando os 4 endereços</small>
        </div>
      </section>
      <section className="section-card activity">
        <div className="section-heading">
          <div>
            <div className="eyebrow">ACOMPANHAMENTO</div>
            <h2>Últimas movimentações</h2>
          </div>
          <Link href="/historico" className="text-link">
            Ver histórico <ArrowRight size={16} />
          </Link>
        </div>
        {movements.length ? (
          <div className="activity-list">
            {movements.map((m) => {
              const Icon =
                m.type === "entrada"
                  ? ArrowDownLeft
                  : m.type === "saida"
                    ? ArrowUpRight
                    : ArrowLeftRight;
              return (
                <div className="activity-row" key={m.id}>
                  <div className={`movement-icon ${m.type}`}>
                    <Icon size={19} />
                  </div>
                  <div className="activity-main">
                    <strong>{m.description}</strong>
                    <span>
                      {movementLabel(m)} · {formatDate(m.createdAt)}
                    </span>
                  </div>
                  <span className={`quantity-tag ${m.type}`}>
                    {m.type === "saida" ? "-" : m.type === "entrada" ? "+" : ""}
                    {m.quantity} un.
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Clock3 size={28} />
            <strong>Nenhuma movimentação ainda</strong>
            <p>
              Comece com uma entrada para registrar o primeiro saldo do estoque.
            </p>
            <Link href="/movimentacoes" className="button button-secondary">
              Registrar entrada
            </Link>
          </div>
        )}
      </section>
      <div className="quick-links">
        <Link href="/produtos">
          <Package size={18} /> Consultar produtos <ArrowRight size={16} />
        </Link>
        <Link href="/movimentacoes">
          <ArrowLeftRight size={18} /> Movimentar estoque{" "}
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
