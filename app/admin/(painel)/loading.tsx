// Aparece na hora do clique, enquanto o servidor monta a próxima tela.
// O menu continua no lugar; só o conteúdo vira um esqueleto.
export default function Carregando() {
  return (
    <div className="esqueleto" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto__titulo" />
      <div className="kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto__bloco" style={{ height: 128 }} />
        ))}
      </div>
      <div className="duas">
        <div className="esqueleto__bloco" style={{ height: 280 }} />
        <div className="esqueleto__bloco" style={{ height: 280 }} />
      </div>
    </div>
  );
}
