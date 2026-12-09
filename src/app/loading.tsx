export default function Loading() {
  return (
    <div
      className="page-wrap"
      aria-busy="true"
      aria-label="Carregando dados do estoque"
    >
      <div className="loading-line title" />
      <div className="loading-line subtitle" />
      <div className="loading-card">
        <div className="loading-line heading" />
        <div className="loading-line row" />
        <div className="loading-line row" />
        <div className="loading-line row" />
      </div>
      <span className="visually-hidden">Carregando dados do estoque...</span>
    </div>
  );
}
