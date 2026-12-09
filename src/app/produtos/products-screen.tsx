"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Search, MapPin, ArrowRight } from "lucide-react";
import { addresses, type Product } from "@/lib/model";
import { ProductLookup, ProductQr } from "@/components/qr-tools";

export default function ProductsScreen({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialProducts[0]?.id ?? null,
  );
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const filtered = useMemo(
    () =>
      products.filter((p) =>
        `${p.code} ${p.description}`
          .toLocaleLowerCase("pt-BR")
          .includes(search.toLocaleLowerCase("pt-BR")),
      ),
    [products, search],
  );
  const selected = products.find((p) => p.id === selectedId);
  async function refreshProducts() {
    const response = await fetch("/api/products", { cache: "no-store" });
    if (response.ok) setProducts(await response.json());
    router.refresh();
  }
  function lookup(value: string) {
    const product = products.find((p) => p.code === value);
    if (product) {
      setSelectedId(product.id);
      setSearch("");
      setNotice(`${product.description} localizado.`);
      setError("");
      document
        .getElementById("product-detail")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else {
      setNotice("");
      setError(
        `Produto ${value} não encontrado. Confira o código ou cadastre a peça.`,
      );
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, description }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error);
        return;
      }
      await refreshProducts();
      setSelectedId(data.id);
      setAdding(false);
      setCode("");
      setDescription("");
      setNotice(`${data.description} cadastrado com saldo zero.`);
    } catch {
      setError(
        "Não foi possível conectar. Confira a conexão e tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <div className="eyebrow">CATÁLOGO</div>
          <h1>Produtos</h1>
          <p>
            Encontre uma peça, consulte seus endereços ou cadastre um novo item.
          </p>
        </div>
        <button
          className="button button-primary header-action"
          onClick={() => setAdding(!adding)}
        >
          <Plus size={18} />
          {adding ? "Fechar cadastro" : "Novo produto"}
        </button>
      </header>
      {notice && (
        <div className="alert success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}
      {adding && (
        <form className="section-card add-form" onSubmit={submit}>
          <div className="section-heading">
            <div>
              <h2>Cadastrar produto</h2>
              <p>O saldo começa em zero nos quatro endereços.</p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="code">Código do produto</label>
              <input
                id="code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={24}
                placeholder="Ex.: FA-007"
                required
              />
              <small>2 a 24 caracteres: letras, números ou hífen.</small>
            </div>
            <div className="field">
              <label htmlFor="description">Descrição</label>
              <input
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={100}
                placeholder="Ex.: Filtro de ar"
                required
              />
              <small>Nome claro para localizar a peça.</small>
            </div>
          </div>
          <button className="button button-primary" disabled={saving}>
            {saving ? "Salvando..." : "Cadastrar produto"}
          </button>
        </form>
      )}
      <div className="products-layout">
        <section className="section-card product-list">
          <div className="section-heading">
            <div>
              <h2>Lista de produtos</h2>
              <p>
                {products.length}{" "}
                {products.length === 1
                  ? "produto cadastrado"
                  : "produtos cadastrados"}
              </p>
            </div>
          </div>
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Pesquisar produtos"
              placeholder="Pesquisar por nome ou código"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="product-lookup">
            <ProductLookup onCode={lookup} />
          </div>
          {filtered.length ? (
            <div className="product-items">
              {filtered.map((product) => (
                <button
                  type="button"
                  className={`product-item ${selectedId === product.id ? "selected" : ""}`}
                  key={product.id}
                  onClick={() => setSelectedId(product.id)}
                >
                  <span className="product-item-icon">
                    <Package size={19} />
                  </span>
                  <span className="product-item-name">
                    <strong>{product.description}</strong>
                    <small>{product.code}</small>
                  </span>
                  <span className="product-item-total">
                    {product.total} un.
                  </span>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <Package size={26} />
              <strong>Nenhum produto encontrado</strong>
              <p>Revise a pesquisa ou cadastre uma nova peça.</p>
            </div>
          )}
        </section>
        <section id="product-detail" className="section-card product-detail">
          {selected ? (
            <>
              <div className="detail-top">
                <span className="detail-icon">
                  <Package size={25} />
                </span>
                <span className="status-pill">Produto ativo</span>
              </div>
              <div className="eyebrow">DETALHE DO PRODUTO</div>
              <h2>{selected.description}</h2>
              <p className="detail-code">Código {selected.code}</p>
              <div className="total-panel">
                <span>Saldo total</span>
                <strong>
                  {selected.total} <small>unidades</small>
                </strong>
              </div>
              <div className="detail-subheading">
                <MapPin size={18} />
                <h3>Saldo por endereço</h3>
              </div>
              <div className="balance-grid">
                {addresses.map((address) => (
                  <div key={address}>
                    <span>{address}</span>
                    <strong>{selected.balances[address]}</strong>
                    <small>un.</small>
                  </div>
                ))}
              </div>
              <ProductQr code={selected.code} />
            </>
          ) : (
            <div className="empty-state">
              <Package size={28} />
              <strong>Selecione um produto</strong>
              <p>Escolha um item da lista para ver o saldo e o QR.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
