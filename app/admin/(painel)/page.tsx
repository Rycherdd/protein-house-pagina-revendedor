import Link from "next/link";
import { exigirLogin, selecaoUnidade } from "@/lib/auth";
import { STATUS, sql } from "@/lib/db";
import { dataCurta, iniciaisDe, linkWhatsLead, situacaoRetorno } from "@/lib/leads";
import { Icone } from "../Icone";
import { PERIODOS, lerPeriodo } from "../periodo";

type Linha = { id: number | null; nome: string; slug: string | null; ativo: boolean; leads: number; revend: number; cliques: number };

const COR_ETAPA: Record<string, string> = {
  novo: "#C9D6CD",
  em_conversa: "#7FA38C",
  negociando: "#3E7556",
  virou_revendedora: "#A6CE39",
  nao_seguiu: "#D9D3C4",
};

function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Resumo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirLogin();
  const sel = await selecaoUnidade(u);
  const dias = lerPeriodo((await searchParams).dias);
  // Filtro de unidade e de período reaproveitados nas consultas.
  const unidadeOk = (col: string) =>
    sql`(${sel.id}::int is null or ${sql(col)} = ${sel.id}) and (not ${sel.geral}::boolean or ${sql(col)} is null)`;
  const noPeriodo = sql`(${dias}::int = 0 or criado_em > now() - make_interval(days => ${dias}::int))`;

  const pKpi = sql<{ total: number; anterior: number; revend: number; cliques: number; retornos: number; atrasados: number }[]>`
    select
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${noPeriodo}) as total,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${dias}::int > 0
         and criado_em <= now() - make_interval(days => ${dias}::int)
         and criado_em > now() - make_interval(days => ${dias * 2}::int)) as anterior,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${noPeriodo} and status = 'virou_revendedora') as revend,
      (select count(*)::int from cliques where ${unidadeOk("unidade_id")} and ${noPeriodo}) as cliques,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and proximo_contato <= (now() at time zone 'America/Sao_Paulo')::date
         and status not in ('virou_revendedora', 'nao_seguiu')) as retornos,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and proximo_contato < (now() at time zone 'America/Sao_Paulo')::date
         and status not in ('virou_revendedora', 'nao_seguiu')) as atrasados`;

  const pFunil = sql<{ status: string; n: number }[]>`
    select status, count(*)::int as n from leads where ${unidadeOk("unidade_id")} and ${noPeriodo} group by status`;
  const pRetornos = sql<{ id: number; nome: string; whatsapp: string; status: keyof typeof STATUS; unidade: string | null; pacote: string; proximo: string }[]>`
    select l.id, l.nome, l.whatsapp, l.status, un.nome as unidade, l.pacote, to_char(l.proximo_contato, 'YYYY-MM-DD') as proximo
    from leads l left join unidades un on un.id = l.unidade_id
    where ${unidadeOk("l.unidade_id")} and l.proximo_contato <= (now() at time zone 'America/Sao_Paulo')::date
      and l.status not in ('virou_revendedora', 'nao_seguiu')
    order by l.proximo_contato asc, l.id limit 6`;

  const mostrarUnidades = u.papel === "admin" && sel.id === null && !sel.geral;
  const pLinhas = mostrarUnidades
    ? sql<Linha[]>`
        with l as (
          select unidade_id, count(*)::int as leads, count(*) filter (where status = 'virou_revendedora')::int as revend
          from leads where ${noPeriodo} group by unidade_id
        ), c as (
          select unidade_id, count(*)::int as cliques from cliques where ${noPeriodo} group by unidade_id
        )
        select * from (
          select u.id, u.nome, u.slug, u.ativo,
                 coalesce(l.leads, 0) as leads, coalesce(l.revend, 0) as revend, coalesce(c.cliques, 0) as cliques
          from unidades u left join l on l.unidade_id = u.id left join c on c.unidade_id = u.id
          union all
          select null, 'Página geral', null, true,
                 coalesce((select leads from l where unidade_id is null), 0),
                 coalesce((select revend from l where unidade_id is null), 0),
                 coalesce((select cliques from c where unidade_id is null), 0)
        ) t order by leads desc, nome`
    : Promise.resolve([] as Linha[]);

  const pCampanhas = sql<{ origem: string; campanha: string; n: number }[]>`
    select coalesce(nullif(utm_source, ''), 'direto') as origem,
           coalesce(nullif(utm_campaign, ''), 'sem campanha') as campanha,
           count(*)::int as n
    from leads where ${unidadeOk("unidade_id")} and ${noPeriodo}
    group by 1, 2 order by n desc limit 6`;

  // Todas as consultas saem juntas: o tempo da página é o da mais lenta, não a soma.
  const [[kpi], funilBruto, retornos, linhas, campanhas] = await Promise.all([pKpi, pFunil, pRetornos, pLinhas, pCampanhas]);
  const porEtapa = Object.fromEntries(funilBruto.map((f) => [f.status, f.n]));
  const maiorEtapa = Math.max(1, ...funilBruto.map((f) => f.n));
  const maiorCampanha = Math.max(1, ...campanhas.map((c) => c.n));

  const conversao = kpi.total ? Math.round((kpi.revend / kpi.total) * 100) : 0;
  const diferenca = kpi.total - kpi.anterior;
  const rotuloPeriodo = dias ? `nos últimos ${dias} dias` : "desde o início";
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const primeiroNome = u.nome.split(/\s+/)[0];

  return (
    <>
      <header className="cabecalho">
        <div>
          <span className="cabecalho__data">{hoje.charAt(0).toUpperCase() + hoje.slice(1)}</span>
          <h1>
            {saudacao()}, {primeiroNome}
          </h1>
        </div>
        <nav className="segmentos" aria-label="Período">
          {PERIODOS.map((p) => (
            <Link key={p.dias} href={`/admin?dias=${p.dias}`} aria-current={p.dias === dias ? "true" : undefined}>
              {p.rotulo}
            </Link>
          ))}
        </nav>
      </header>

      {u.papel === "gerente" && !u.unidade_id && (
        <p className="aviso">Seu acesso ainda não está ligado a nenhuma unidade. Peça ao administrador para vincular.</p>
      )}

      <section className="kpis" aria-label="Números do período">
        <Link href="/admin/leads?retorno=hoje&ver=lista" className="kpi kpi--destaque">
          <span className="kpi__rotulo">
            Retornos para hoje <Icone nome="direita" tamanho={18} cor="#A6CE39" />
          </span>
          <span className="kpi__numero">{kpi.retornos}</span>
          <span className="kpi__nota">
            {kpi.atrasados ? `${kpi.atrasados} ${kpi.atrasados === 1 ? "está atrasado" : "estão atrasados"}` : "nenhum atrasado"}
          </span>
        </Link>
        <div className="kpi">
          <span className="kpi__rotulo">Novos interessados</span>
          <span className="kpi__numero">{kpi.total}</span>
          {dias > 0 ? (
            <span className={`kpi__nota${diferenca > 0 ? " kpi__nota--boa" : ""}`}>
              {diferenca > 0 ? `+${diferenca}` : diferenca} em relação aos {dias} dias anteriores
            </span>
          ) : (
            <span className="kpi__nota">desde o início</span>
          )}
        </div>
        <div className="kpi">
          <span className="kpi__rotulo">Cliques no WhatsApp</span>
          <span className="kpi__numero">{kpi.cliques}</span>
          <span className="kpi__nota">sem preencher o formulário</span>
        </div>
        <div className="kpi">
          <span className="kpi__rotulo">Viraram revendedoras</span>
          <span style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <span className="kpi__numero">{kpi.revend}</span>
            {kpi.total > 0 && <span className="etiqueta-lima">{conversao}% de conversão</span>}
          </span>
          <span className="kpi__nota">de {kpi.total} interessados {rotuloPeriodo}</span>
        </div>
      </section>

      <div className="duas">
        <section className="cartao">
          <div className="cartao__topo">
            <h2>Funil</h2>
            <Link href="/admin/leads" style={{ fontWeight: 700, fontSize: 14, textDecoration: "none" }}>
              Abrir quadro
            </Link>
          </div>
          <div className="funil">
            {Object.entries(STATUS).map(([chave, nome]) => {
              const n = porEtapa[chave] ?? 0;
              return (
                <Link key={chave} href={`/admin/leads?ver=lista&status=${chave}&dias=${dias}`} className="funil__linha">
                  <span>{nome}</span>
                  <span className="barra">
                    <i style={{ width: `${(n / maiorEtapa) * 100}%`, background: COR_ETAPA[chave] }} />
                  </span>
                  <span className="funil__n">{n}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="cartao">
          <div className="cartao__topo">
            <h2>Retornos de hoje</h2>
            <span className="miudo">
              {kpi.retornos} {kpi.retornos === 1 ? "pessoa" : "pessoas"}
            </span>
          </div>
          {retornos.length === 0 ? (
            <p className="vazio">Nenhum retorno marcado para hoje. Marque datas na ficha de cada interessado.</p>
          ) : (
            <div>
              {retornos.map((r) => {
                const s = situacaoRetorno(r.proximo);
                return (
                  <div key={r.id} className="pessoa-linha">
                    <span className="iniciais">{iniciaisDe(r.nome)}</span>
                    <Link href={`/admin/leads/${r.id}`} className="pessoa-linha__texto">
                      <b>{r.nome}</b>
                      <span>
                        {[r.unidade ?? "Página geral", STATUS[r.status], r.pacote].filter(Boolean).join(" · ")}
                      </span>
                    </Link>
                    <span className={`retorno retorno--${s}`}>{s === "hoje" ? "Hoje" : `Atrasado · ${dataCurta(r.proximo)}`}</span>
                    <a className="botao-whats" href={linkWhatsLead(r.whatsapp)} target="_blank" rel="noopener" aria-label={`Chamar ${r.nome} no WhatsApp`}>
                      <Icone nome="whats" tamanho={19} />
                    </a>
                  </div>
                );
              })}
              {kpi.retornos > retornos.length && (
                <Link href="/admin/leads?retorno=hoje&ver=lista" style={{ display: "inline-block", marginTop: 10, fontWeight: 700, fontSize: 14 }}>
                  Ver todos os {kpi.retornos}
                </Link>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="duas">
        {mostrarUnidades && (
          <section className="cartao">
            <h2>Por unidade</h2>
            <div className="tabela-rolagem">
              <table>
                <thead>
                  <tr>
                    <th>Unidade</th>
                    <th className="num">Interessados</th>
                    <th className="num">WhatsApp</th>
                    <th className="num">Revendedoras</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.id ?? "geral"}>
                      <td>
                        <b>{l.nome}</b> {!l.ativo && <span className="selo selo--inativo">inativa</span>}
                        <div className="miudo">{l.slug ? `/revenda/${l.slug}` : "/"}</div>
                      </td>
                      <td className="num">{l.leads}</td>
                      <td className="num">{l.cliques}</td>
                      <td className="num" style={{ fontWeight: 700, color: "var(--ok)" }}>
                        {l.revend}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="cartao">
          <div className="cartao__topo">
            <h2>Campanhas que mais trazem</h2>
            <span className="miudo">formulários</span>
          </div>
          {campanhas.length === 0 ? (
            <p className="vazio">Nenhum formulário {rotuloPeriodo}.</p>
          ) : (
            campanhas.map((c, i) => (
              <div key={i} className="campanha">
                <div className="campanha__topo">
                  <span>
                    <b>{c.campanha}</b> <span className="miudo">· {c.origem}</span>
                  </span>
                  <b style={{ fontVariantNumeric: "tabular-nums" }}>{c.n}</b>
                </div>
                <span className="barra barra--fina">
                  <i style={{ width: `${(c.n / maiorCampanha) * 100}%`, background: i < 2 ? "#173D2A" : i < 4 ? "#3E7556" : "#7FA38C" }} />
                </span>
              </div>
            ))
          )}
          <p className="miudo" style={{ marginBottom: 0 }}>
            &quot;Cliques no WhatsApp&quot; conta quem abriu o WhatsApp direto, sem formulário. Não dá para saber se a pessoa mandou mensagem.
          </p>
        </section>
      </div>
    </>
  );
}
