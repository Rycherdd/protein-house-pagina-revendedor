import Link from "next/link";
import { escopoUnidade, exigirLogin } from "@/lib/auth";
import { linkUnidade, sql } from "@/lib/db";
import Copiar from "../Copiar";
import { PERIODOS, lerPeriodo } from "../periodo";

type Linha = { id: number | null; nome: string; slug: string | null; ativo: boolean; leads: number; revend: number; cliques: number };

export default async function Resumo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirLogin();
  const escopo = escopoUnidade(u);
  const dias = lerPeriodo((await searchParams).dias);

  const linhas = await sql<Linha[]>`
    with l as (
      select unidade_id, count(*)::int as leads,
             count(*) filter (where status = 'virou_revendedora')::int as revend
      from leads where (${dias}::int = 0 or criado_em > now() - make_interval(days => ${dias}::int))
      group by unidade_id
    ), c as (
      select unidade_id, count(*)::int as cliques
      from cliques where (${dias}::int = 0 or criado_em > now() - make_interval(days => ${dias}::int))
      group by unidade_id
    )
    select * from (
      select u.id, u.nome, u.slug, u.ativo,
             coalesce(l.leads, 0) as leads, coalesce(l.revend, 0) as revend, coalesce(c.cliques, 0) as cliques
      from unidades u
      left join l on l.unidade_id = u.id
      left join c on c.unidade_id = u.id
      where (${escopo}::int is null or u.id = ${escopo})
      union all
      select null, 'Página geral (sem unidade)', null, true,
             coalesce((select leads from l where unidade_id is null), 0),
             coalesce((select revend from l where unidade_id is null), 0),
             coalesce((select cliques from c where unidade_id is null), 0)
      where ${escopo}::int is null
    ) t
    order by leads desc, nome`;

  const [hoje] = await sql<{ n: number }[]>`
    select count(*)::int as n from leads
    where criado_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
      and (${escopo}::int is null or unidade_id = ${escopo})`;

  const campanhas = await sql<{ origem: string; campanha: string; leads: number }[]>`
    select coalesce(nullif(utm_source, ''), '(direto / sem UTM)') as origem,
           coalesce(nullif(utm_campaign, ''), '—') as campanha,
           count(*)::int as leads
    from leads
    where (${dias}::int = 0 or criado_em > now() - make_interval(days => ${dias}::int))
      and (${escopo}::int is null or unidade_id = ${escopo})
    group by 1, 2 order by leads desc limit 15`;

  const total = linhas.reduce((s, l) => s + l.leads, 0);
  const revend = linhas.reduce((s, l) => s + l.revend, 0);
  const cliques = linhas.reduce((s, l) => s + l.cliques, 0);
  const rotulo = dias ? `nos últimos ${dias} dias` : "desde o início";

  return (
    <>
      <h1>Resumo</h1>
      <p className="sub">
        Período:{" "}
        {PERIODOS.map((p, i) => (
          <span key={p.dias}>
            {i > 0 && " · "}
            {p.dias === dias ? <b>{p.rotulo}</b> : <Link href={`/admin?dias=${p.dias}`}>{p.rotulo}</Link>}
          </span>
        ))}
      </p>

      {u.papel === "gerente" && !u.unidade_id && (
        <p className="aviso">Seu acesso ainda não está ligado a nenhuma unidade. Peça ao administrador para vincular.</p>
      )}

      <div className="grade">
        <div className="numero"><b>{hoje.n}</b><span>interessados hoje</span></div>
        <div className="numero"><b>{total}</b><span>preencheram o formulário {rotulo}</span></div>
        <div className="numero"><b>{cliques}</b><span>cliques no WhatsApp direto {rotulo}</span></div>
        <div className="numero"><b>{revend}</b><span>viraram revendedoras {rotulo}</span></div>
      </div>

      {u.papel === "gerente" && u.unidade_slug && (
        <section className="cartao">
          <h2>Seu link</h2>
          <Copiar texto={linkUnidade(u.unidade_slug)} />
        </section>
      )}

      <section className="cartao">
        <h2>Por unidade</h2>
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr><th>Unidade</th><th className="num">Formulários</th><th className="num">Cliques WhatsApp</th><th className="num">Viraram revendedoras</th><th></th></tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.id ?? "geral"}>
                  <td>
                    {l.nome} {!l.ativo && <span className="selo selo--inativo">inativa</span>}
                    {l.slug && <div className="miudo">/revenda/{l.slug}</div>}
                  </td>
                  <td className="num">{l.leads}</td>
                  <td className="num">{l.cliques}</td>
                  <td className="num">{l.revend}</td>
                  <td><Link href={`/admin/leads?unidade=${l.id ?? "geral"}&dias=${dias}`}>ver</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cartao">
        <h2>De onde vieram (formulários {rotulo})</h2>
        {campanhas.length === 0 ? (
          <p className="vazio">Nenhum formulário no período.</p>
        ) : (
          <div className="tabela-rolagem">
            <table>
              <thead><tr><th>Origem (utm_source)</th><th>Campanha (utm_campaign)</th><th className="num">Formulários</th></tr></thead>
              <tbody>
                {campanhas.map((c, i) => (
                  <tr key={i}><td>{c.origem}</td><td>{c.campanha}</td><td className="num">{c.leads}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="miudo">Os cliques no &quot;WhatsApp direto&quot; contam quem abriu o WhatsApp sem preencher o formulário. Não dá para saber se a pessoa chegou a mandar a mensagem.</p>
      </section>
    </>
  );
}
