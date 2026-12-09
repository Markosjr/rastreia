"use client";
import { useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
} from "lucide-react";
import { addresses, type MovementType, type Product } from "@/lib/model";
import { ProductLookup } from "@/components/qr-tools";

const tabs = [
  { type: "entrada" as const, label: "Entrada", icon: ArrowDownLeft },
  {
    type: "transferencia" as const,
    label: "Transferência",
    icon: ArrowLeftRight,
  },
  { type: "saida" as const, label: "Saída", icon: ArrowUpRight },
];
export default function MovementsScreen({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [type, setType] = useState<MovementType>("entrada");
  const [productId, setProductId] = useState(
    String(initialProducts[0]?.id ?? ""),
  );
  const [quantity, setQuantity] = useState("");
  const [origin, setOrigin] = useState("A03");
  const [destination, setDestination] = useState("A03");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestIdRef = useRef<string | null>(null);
  const selected = products.find((product) => product.id === Number(productId));
  const amount = Number(quantity);
  function lookup(code: string) {
    const product = products.find((p) => p.code === code);
    if (product) {
      setProductId(String(product.id));
      setNotice(`${product.description} selecionado pelo código.`);
      setError("");
    } else {
      setNotice("");
      setError(
        `Produto ${code} não encontrado. Confira o código na tela Produtos.`,
      );
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      requestIdRef.current ??=
        globalThis.crypto?.randomUUID?.() ??
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          productId,
          quantity,
          origin,
          destination,
          requestId: requestIdRef.current,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error);
        return;
      }
      const productsResponse = await fetch("/api/products", {
        cache: "no-store",
      });
      if (productsResponse.ok) setProducts(await productsResponse.json());
      setQuantity("");
      requestIdRef.current = null;
      setNotice(
        `${type === "entrada" ? "Entrada" : type === "saida" ? "Saída" : "Transferência"} de ${data.quantity} ${data.quantity === 1 ? "unidade" : "unidades"} registrada com sucesso.`,
      );
    } catch {
      setError(
        "Não foi possível conectar. Os dados continuam no formulário. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <div className="eyebrow">OPERAÇÃO</div>
          <h1>Movimentações</h1>
          <p>Registre cada mudança de lugar ou quantidade com segurança.</p>
        </div>
      </header>
      <div className="movement-layout">
        <section className="section-card movement-form-card">
          <div className="section-heading">
            <div>
              <h2>Nova movimentação</h2>
              <p>Escolha o tipo e confira a prévia antes de registrar.</p>
            </div>
          </div>
          <div
            className="tabs"
            role="tablist"
            aria-label="Tipo de movimentação"
          >
            {tabs.map((tab) => (
              <button
                key={tab.type}
                type="button"
                role="tab"
                aria-selected={type === tab.type}
                className={type === tab.type ? "active" : ""}
                onClick={() => {
                  setType(tab.type);
                  setError("");
                  setNotice("");
                }}
              >
                <tab.icon size={18} />
                {tab.label}
              </button>
            ))}
          </div>
          {notice && (
            <div className="alert success" role="status">
              <CheckCircle2 size={18} />
              {notice}
            </div>
          )}
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="product">Produto</label>
              <select
                id="product"
                value={productId}
                onChange={(event) => setProductId(event.target.value)}
                required
              >
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.description} · {product.code}
                  </option>
                ))}
              </select>
            </div>
            <div className="lookup-in-form">
              <ProductLookup
                onCode={lookup}
                label="Ou selecione pelo código / QR"
              />
            </div>
            <div className="field">
              <label htmlFor="quantity">Quantidade</label>
              <input
                id="quantity"
                type="number"
                inputMode="numeric"
                min="1"
                max="1000000"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="Ex.: 5"
                required
              />
            </div>
            <div className="form-grid">
              {type !== "entrada" && (
                <div className="field">
                  <label htmlFor="origin">Origem</label>
                  <select
                    id="origin"
                    value={origin}
                    onChange={(event) => setOrigin(event.target.value)}
                  >
                    {addresses.map((address) => (
                      <option key={address}>{address}</option>
                    ))}
                  </select>
                  <small>
                    Disponível: {selected?.balances[origin] ?? 0} un.
                  </small>
                </div>
              )}
              {type !== "saida" && (
                <div className="field">
                  <label htmlFor="destination">Destino</label>
                  <select
                    id="destination"
                    value={destination}
                    onChange={(event) => setDestination(event.target.value)}
                  >
                    {addresses.map((address) => (
                      <option key={address}>{address}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="preview">
              <div>
                <Info size={18} />
                <strong>Prévia da operação</strong>
              </div>
              <p>
                {selected ? (
                  <>
                    {type === "entrada"
                      ? `Adicionar ${amount > 0 ? amount : "..."} un. de ${selected.description} em ${destination}.`
                      : type === "saida"
                        ? `Retirar ${amount > 0 ? amount : "..."} un. de ${selected.description} em ${origin}.`
                        : `Mover ${amount > 0 ? amount : "..."} un. de ${selected.description}: ${origin} → ${destination}.`}
                  </>
                ) : (
                  "Selecione um produto."
                )}
              </p>
              {type !== "entrada" && (
                <small>
                  Saldo disponível em {origin}:{" "}
                  {selected?.balances[origin] ?? 0} un.
                  {amount > (selected?.balances[origin] ?? 0) && amount > 0
                    ? " Quantidade acima do disponível."
                    : ""}
                </small>
              )}
            </div>
            <button
              className="button button-primary submit-button"
              disabled={saving || !selected}
            >
              {saving
                ? "Registrando..."
                : `Registrar ${type === "transferencia" ? "transferência" : type === "saida" ? "saída" : "entrada"}`}
            </button>
          </form>
        </section>
        <aside className="side-help">
          <div className="help-icon">
            <ArrowLeftRight size={23} />
          </div>
          <h2>Movimente com confiança</h2>
          <p>
            O saldo é verificado no momento do registro. Se houver alteração
            simultânea, uma operação sem saldo disponível será recusada.
          </p>
          <div className="help-rule">
            <span>01</span>
            <div>
              <strong>Entrada</strong>
              <p>Adiciona unidades ao endereço escolhido.</p>
            </div>
          </div>
          <div className="help-rule">
            <span>02</span>
            <div>
              <strong>Transferência</strong>
              <p>Move unidades entre dois endereços.</p>
            </div>
          </div>
          <div className="help-rule">
            <span>03</span>
            <div>
              <strong>Saída</strong>
              <p>Retira unidades de um endereço.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
