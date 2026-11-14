import "../admin.css";
import Link from "next/link";
import { exigirLogin } from "@/lib/auth";
import { sair } from "../acoes";

export const dynamic = "force-dynamic";

export default async function Painel({ children }: { children: React.ReactNode }) {
  const u = await exigirLogin();
  const admin = u.papel === "admin";
  return (
    <div className="adm">
      <nav className="adm__menu" aria-label="Menu do painel">
        <div className="adm__marca">
          Protein House
          <small>{admin ? "Painel de revenda" : `Unidade ${u.unidade_nome ?? "sem unidade"}`}</small>
        </div>
        <Link href="/admin">Resumo</Link>
        <Link href="/admin/leads">Interessados</Link>
        <Link href="/admin/unidades">{admin ? "Unidades e links" : "Meu link"}</Link>
        {admin && <Link href="/admin/usuarios">Acessos</Link>}
        <div className="adm__usuario">
          {u.nome} · {u.email}
          <form action={sair}>
            <button className="btn btn--p btn--claro" type="submit" style={{ marginTop: 8 }}>Sair</button>
          </form>
        </div>
      </nav>
      <main className="adm__conteudo">{children}</main>
    </div>
  );
}
