export default function Mensagem({ ok, erro }: { ok?: string; erro?: string }) {
  if (erro) return <p className="erro" role="alert">{erro}</p>;
  if (ok) return <p className="sucesso" role="status">{ok}</p>;
  return null;
}
