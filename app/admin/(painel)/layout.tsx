import "../admin.css";
import { Suspense } from "react";
import { exigirLogin, selecaoUnidade } from "@/lib/auth";
import { linkUnidade, siteUrl, sql } from "@/lib/db";
import { iniciaisDe } from "@/lib/leads";
import Menu from "./Menu";

export const dynamic = "force-dynamic";

export default async function Painel({ children }: { children: React.ReactNode }) {
  const u = await exigirLogin();
  const admin = u.papel === "admin";
  const sel = await selecaoUnidade(u);

  const [contas, unidades] = await Promise.all([
    sql<{ novos: number; retornos: number }[]>`
      select count(*) filter (where status = 'novo')::int as novos,
             count(*) filter (where proximo_contato <= (now() at time zone 'America/Sao_Paulo')::date
                              and status not in ('virou_revendedora', 'nao_seguiu'))::int as retornos
      from leads
      where (${sel.id}::int is null or unidade_id = ${sel.id}) and (not ${sel.geral}::boolean or unidade_id is null)`,
    admin ? sql<{ id: number; nome: string }[]>`select id, nome from unidades order by nome` : Promise.resolve([]),
  ]);

  const linkDivulgacao = sel.slug ? linkUnidade(sel.slug) : siteUrl() + "/";
  const rotuloLink = sel.slug ? `Link de divulgação de ${sel.rotulo}` : "Link de divulgação da página geral";
  const papel = admin ? "Admin · vê todas as unidades" : `Gerente · ${u.unidade_nome ?? "sem unidade"}`;

  return (
    <div className="app">
      <Suspense>
        <Menu
          admin={admin}
          nome={u.nome}
          iniciais={iniciaisDe(u.nome) || "?"}
          papel={papel}
          unidade={{ valor: sel.valor, rotulo: sel.rotulo }}
          unidades={unidades}
          linkDivulgacao={linkDivulgacao}
          rotuloLink={rotuloLink}
          novos={contas[0].novos}
          retornos={contas[0].retornos}
        />
      </Suspense>
      <main className="conteudo">{children}</main>
    </div>
  );
}
