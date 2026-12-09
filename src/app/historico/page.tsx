import { getDb, listMovements, operator } from "@/lib/stock";
import { formatDate, typeName } from "@/lib/view";
import { Clock3 } from "lucide-react";
import Link from "next/link";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default function HistoryPage() {
  const movements = listMovements(getDb());
  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <div className="eyebrow">RASTREABILIDADE</div>
          <h1>Histórico</h1>
          <p>Registro permanente de todas as movimentações do estoque.</p>
        </div>
      </header>
      <div className="section-card history-card">
        <div className="section-heading">
          <div>
            <h2>Movimentações registradas</h2>
            <p>
              {movements.length}{" "}
              {movements.length === 1 ? "registro" : "registros"} · Operador:{" "}
              {operator}
            </p>
          </div>
        </div>
        {movements.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Tipo</th>
                  <th>Quantidade</th>
                  <th>Origem</th>
                  <th>Destino</th>
                  <th>Data e hora</th>
                  <th>Operador</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.description}</strong>
                      <small>{m.code}</small>
                    </td>
                    <td>
                      <span className={`type-pill ${m.type}`}>
                        {typeName[m.type]}
                      </span>
                    </td>
                    <td>{m.quantity} un.</td>
                    <td>{m.origin || "-"}</td>
                    <td>{m.destination || "-"}</td>
                    <td>{formatDate(m.createdAt)}</td>
                    <td>{m.operator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Clock3 size={28} />
            <strong>O histórico começa com a primeira entrada</strong>
            <p>
              Quando uma peça for movimentada, o registro aparecerá aqui com
              data, local e operador.
            </p>
            <Link href="/movimentacoes" className="button button-secondary">
              Registrar entrada
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
