import Link from "next/link";
import { exigirLogin, selecaoUnidade } from "@/lib/auth";
import { STATUS, sql } from "@/lib/db";
import { dataCurta, iniciaisDe, linkWhatsLead, situacaoRetorno } from "@/lib/leads";
import { Icone } from "../Icone";
import { PERIODOS, lerPeriodo } from "../periodo";

type PorUnidade = { id: number | null; nome: string; visitas: number; cliques: number; leads: number; revend: number };
type Origem = { pagina: string; origem: string; campanha: string; anuncio: string; visitas: number; cliques: number; forms: number; revend: number };

const COR_ETAPA: Record<string, string> = {
  novo: "#C9D6CD",
  em_conversa: "#7FA38C",
  negociando: "#3E7556",
  virou_revendedora: "#A6CE39",
  nao_seguiu: "#D9D3C4",
};
const PAGINAS = [
  { valor: "", rotulo: "Tudo" },
  { valor: "kit", rotulo: "Kit Reset" },
  { valor: "revenda", rotulo: "Revenda" },
];

function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%`.replace(".", ",") : "—");

export default async function Resumo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirLogin();
  const sel = await selecaoUnidade(u);
  const sp = await searchParams;
  const dias = lerPeriodo(sp.dias);
  const pagina = sp.pagina === "kit" || sp.pagina === "revenda" ? sp.pagina : "";
  const comRevenda = pagina !== "kit";
  const link = (mudar: Record<string, string | number>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ dias, pagina, ...mudar })) if (v !== "" && v !== undefined) q.set(k, String(v));
    return "/admin?" + q.toString();
  };

  // Filtros reaproveitados: unidade escolhida, período e página (kit / revenda).
  const unidadeOk = (col: string) =>
    sql`(${sel.id}::int is null or ${sql(col)} = ${sel.id}) and (not ${sel.geral}::boolean or ${sql(col)} is null)`;
  const noPeriodo = sql`(${dias}::int = 0 or criado_em > now() - make_interval(days => ${dias}::int))`;
  const daPagina = sql`(${pagina}::text = '' or pagina = ${pagina})`;
  const hojeSP = sql`(now() at time zone 'America/Sao_Paulo')::date`;

  const pKpi = sql<
    { visitas: number; visitantes: number; cliques: number; total: number; anterior: number; revend: number; retornos: number; atrasados: number }[]
  >`
    select
      (select count(*)::int from eventos where ${unidadeOk("unidade_id")} and ${noPeriodo} and ${daPagina} and tipo = 'visita') as visitas,
      (select count(distinct nullif(visitante_id, ''))::int from eventos where ${unidadeOk("unidade_id")} and ${noPeriodo} and ${daPagina} and tipo = 'visita') as visitantes,
      (select count(*)::int from eventos where ${unidadeOk("unidade_id")} and ${noPeriodo} and ${daPagina} and tipo = 'click_whatsapp') as cliques,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${noPeriodo}) as total,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${dias}::int > 0
         and criado_em <= now() - make_interval(days => ${dias}::int)
         and criado_em > now() - make_interval(days => ${dias * 2}::int)) as anterior,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and ${noPeriodo} and status = 'virou_revendedora') as revend,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and proximo_contato <= ${hojeSP}
         and status not in ('virou_revendedora', 'nao_seguiu')) as retornos,
      (select count(*)::int from leads where ${unidadeOk("unidade_id")} and proximo_contato < ${hojeSP}
         and status not in ('virou_revendedora', 'nao_seguiu')) as atrasados`;

  const pFunil = sql<{ status: string; n: number }[]>`
    select status, count(*)::int as n from leads where ${unidadeOk("unidade_id")} and ${noPeriodo} group by status`;
  const pRetornos = sql<{ id: number; nome: string; whatsapp: string; status: keyof typeof STATUS; unidade: string | null; pacote: string; proximo: string }[]>`
    select l.id, l.nome, l.whatsapp, l.status, un.nome as unidade, l.pacote, to_char(l.proximo_contato, 'YYYY-MM-DD') as proximo
    from leads l left join unidades un on un.id = l.unidade_id
    where ${unidadeOk("l.unidade_id")} and l.proximo_contato <= ${hojeSP} and l.status not in ('virou_revendedora', 'nao_seguiu')
    order by l.proximo_contato asc, l.id limit 6`;

  // De onde vêm os resultados: origem × campanha × anúncio, com visitas, cliques e formulários.
  const pOrigens = sql<Origem[]>`
    with ev as (
      select pagina, coalesce(nullif(utm_source, ''), 'direto') as origem, coalesce(nullif(utm_campaign, ''), '—') as campanha,
             coalesce(nullif(utm_content, ''), '—') as anuncio,
             count(*) filter (where tipo = 'visita')::int as visitas, count(*) filter (where tipo = 'click_whatsapp')::int as cliques
      from eventos where ${unidadeOk("unidade_id")} and ${noPeriodo} and ${daPagina}
      group by 1, 2, 3, 4
    ), ld as (
      select 'revenda'::text as pagina, coalesce(nullif(utm_source, ''), 'direto') as origem, coalesce(nullif(utm_campaign, ''), '—') as campanha,
             coalesce(nullif(utm_content, ''), '—') as anuncio,
             count(*)::int as forms, count(*) filter (where status = 'virou_revendedora')::int as revend
      from leads where ${unidadeOk("unidade_id")} and ${noPeriodo} and ${pagina}::text <> 'kit'
      group by 1, 2, 3, 4
    )
    select pagina, origem, campanha, anuncio,
           coalesce(visitas, 0) as visitas, coalesce(cliques, 0) as cliques, coalesce(forms, 0) as forms, coalesce(revend, 0) as revend
    from ev full join ld using (pagina, origem, campanha, anuncio)
    order by coalesce(cliques, 0) + coalesce(forms, 0) desc, coalesce(visitas, 0) desc
    limit 12`;

  const mostrarUnidades = u.papel === "admin" && sel.id === null && !sel.geral;
  const pUnidades = mostrarUnidades
    ? sql<PorUnidade[]>`
        with ev as (
          select unidade_id, count(*) filter (where tipo = 'visita')::int as visitas, count(*) filter (where tipo = 'click_whatsapp')::int as cliques
          from eventos where ${noPeriodo} and ${daPagina} group by unidade_id
        ), ld as (
          select unidade_id, count(*)::int as leads, count(*) filter (where status = 'virou_revendedora')::int as revend
          from leads where ${noPeriodo} and ${pagina}::text <> 'kit' group by unidade_id
        )
        select * from (
          select u.id, u.nome, coalesce(ev.visitas, 0) as visitas, coalesce(ev.cliques, 0) as cliques,
                 coalesce(ld.leads, 0) as leads, coalesce(ld.revend, 0) as revend
          from unidades u left join ev on ev.unidade_id = u.id left join ld on ld.unidade_id = u.id
          union all
          select null, 'Página geral (revenda)', coalesce((select visitas from ev where unidade_id is null), 0),
                 coalesce((select cliques from ev where unidade_id is null), 0),
                 coalesce((select leads from ld where unidade_id is null), 0), coalesce((select revend from ld where unidade_id is null), 0)
          where ${pagina}::text <> 'kit'
        ) t order by cliques + leads desc, visitas desc, nome`
    : Promise.resolve([] as PorUnidade[]);

  // Todas as consultas saem juntas: o tempo da página é o da mais lenta, não a soma.
  const [[kpi], funilBruto, retornos, origens, porUnidade] = await Promise.all([pKpi, pFunil, pRetornos, pOrigens, pUnidades]);
  const porEtapa = Object.fromEntries(funilBruto.map((f) => [f.status, f.n]));
  const maiorEtapa = Math.max(1, ...funilBruto.map((f) => f.n));

  const conversao = kpi.total ? Math.round((kpi.revend / kpi.total) * 100) : 0;
  const diferenca = kpi.total - kpi.anterior;
  const rotuloPeriodo = dias ? `nos últimos ${dias} dias` : "desde o início";
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const primeiroNome = u.nome.split(/\s+/)[0];
  const nomePagina = pagina === "kit" ? "do Kit Reset" : pagina === "revenda" ? "da revenda" : "das duas páginas";

  return (
    <>
      <header className="cabecalho">
        <div>
          <span className="cabecalho__data">{hoje.charAt(0).toUpperCase() + hoje.slice(1)}</span>
          <h1>
            {saudacao()}, {primeiroNome}
          </h1>
        </div>
        <div className="acoes">
          <nav className="segmentos" aria-label="Página">
            {PAGINAS.map((p) => (
              <Link key={p.valor} href={link({ pagina: p.valor })} aria-current={p.valor === pagina ? "true" : undefined}>
                {p.rotulo}
              </Link>
            ))}
          </nav>
          <nav className="segmentos" aria-label="Período">
            {PERIODOS.map((p) => (
              <Link key={p.dias} href={link({ dias: p.dias })} aria-current={p.dias === dias ? "true" : undefined}>
                {p.rotulo}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {u.papel === "gerente" && !u.unidade_id && (
        <p className="aviso">Seu acesso ainda não está ligado a nenhuma unidade. Peça ao administrador para vincular.</p>
      )}

      <section className="kpis" aria-label="Números do período">
        {comRevenda ? (
          <Link href="/admin/leads?retorno=hoje&ver=lista" className="kpi kpi--destaque">
            <span className="kpi__rotulo">
              Retornos para hoje <Icone nome="direita" tamanho={18} cor="#A6CE39" />
            </span>
            <span className="kpi__numero">{kpi.retornos}</span>
            <span className="kpi__nota">
              {kpi.atrasados ? `${kpi.atrasados} ${kpi.atrasados === 1 ? "está atrasado" : "estão atrasados"}` : "nenhum atrasado"}
            </span>
          </Link>
        ) : (
          <div className="kpi kpi--destaque">
            <span className="kpi__rotulo">Pedidos pelo WhatsApp</span>
            <span className="kpi__numero">{kpi.cliques}</span>
            <span className="kpi__nota">cliques no botão de pedido {rotuloPeriodo}</span>
          </div>
        )}
        <div className="kpi">
          <span className="kpi__rotulo">Visitas</span>
          <span className="kpi__numero">{kpi.visitas}</span>
          <span className="kpi__nota">
            {kpi.visitantes} {kpi.visitantes === 1 ? "pessoa" : "pessoas"} {nomePagina}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi__rotulo">{comRevenda ? "Cliques no WhatsApp" : "Taxa de pedido"}</span>
          <span className="kpi__numero">{comRevenda ? kpi.cliques : pct(kpi.cliques, kpi.visitas)}</span>
          <span className="kpi__nota">
            {comRevenda ? `${pct(kpi.cliques, kpi.visitas)} das visitas` : "das visitas clicaram para pedir"}
          </span>
        </div>
        {comRevenda && (
          <div className="kpi">
            <span className="kpi__rotulo">Interessados em revender</span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span className="kpi__numero">{kpi.total}</span>
              {kpi.total > 0 && <span className="etiqueta-lima">{conversao}% viraram revendedoras</span>}
            </span>
            <span className={`kpi__nota${dias > 0 && diferenca > 0 ? " kpi__nota--boa" : ""}`}>
              {dias > 0 ? `${diferenca > 0 ? "+" : ""}${diferenca} em relação aos ${dias} dias anteriores` : "desde o início"}
            </span>
          </div>
        )}
      </section>

      <section className="cartao">
        <div className="cartao__topo">
          <h2>De onde vêm os resultados</h2>
          <span className="miudo">{rotuloPeriodo}</span>
        </div>
        {origens.length === 0 ? (
          <p className="vazio">Nenhuma visita {rotuloPeriodo}.</p>
        ) : (
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  {pagina === "" && <th>Página</th>}
                  <th>Origem</th>
                  <th>Campanha</th>
                  <th>Anúncio</th>
                  <th className="num">Visitas</th>
                  <th className="num">WhatsApp</th>
                  <th className="num">Taxa</th>
                  {comRevenda && <th className="num">Interessados</th>}
                  {comRevenda && <th className="num">Revendedoras</th>}
                </tr>
              </thead>
              <tbody>
                {origens.map((o, i) => (
                  <tr key={i}>
                    {pagina === "" && (
                      <td>
                        <span className={`selo ${o.pagina === "kit" ? "selo--virou_revendedora" : "selo--em_conversa"}`}>
                          {o.pagina === "kit" ? "Kit" : "Revenda"}
                        </span>
                      </td>
                    )}
                    <td>
                      <span className="origem">{o.origem}</span>
                    </td>
                    <td>{o.campanha}</td>
                    <td className="miudo">{o.anuncio}</td>
                    <td className="num">{o.visitas}</td>
                    <td className="num">{o.cliques}</td>
                    <td className="num">{pct(o.cliques + o.forms, o.visitas)}</td>
                    {comRevenda && <td className="num">{o.pagina === "revenda" ? o.forms : ""}</td>}
                    {comRevenda && (
                      <td className="num" style={{ fontWeight: 700, color: "var(--ok)" }}>
                        {o.pagina === "revenda" ? o.revend : ""}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="miudo" style={{ marginBottom: 0 }}>
          Taxa = quem clicou no WhatsApp{comRevenda ? " ou preencheu o formulário" : ""} dividido pelas visitas. Coloque mais verba onde a taxa e o volume são altos.
        </p>
      </section>

      {comRevenda && (
        <div className="duas">
          <section className="cartao">
            <div className="cartao__topo">
              <h2>Funil da revenda</h2>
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
                        <span>{[r.unidade ?? "Página geral", STATUS[r.status], r.pacote].filter(Boolean).join(" · ")}</span>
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
      )}

      {mostrarUnidades && (
        <section className="cartao">
          <h2>Por unidade</h2>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th className="num">Visitas</th>
                  <th className="num">WhatsApp</th>
                  <th className="num">Taxa</th>
                  {comRevenda && <th className="num">Interessados</th>}
                  {comRevenda && <th className="num">Revendedoras</th>}
                </tr>
              </thead>
              <tbody>
                {porUnidade.map((l) => (
                  <tr key={l.id ?? "geral"}>
                    <td>
                      <b>{l.nome}</b>
                    </td>
                    <td className="num">{l.visitas}</td>
                    <td className="num">{l.cliques}</td>
                    <td className="num">{pct(l.cliques + (comRevenda ? l.leads : 0), l.visitas)}</td>
                    {comRevenda && <td className="num">{l.leads}</td>}
                    {comRevenda && (
                      <td className="num" style={{ fontWeight: 700, color: "var(--ok)" }}>
                        {l.revend}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
