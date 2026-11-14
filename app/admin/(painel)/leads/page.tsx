import Link from "next/link";
import { escopoUnidade, exigirLogin, selecaoUnidade } from "@/lib/auth";
import { STATUS } from "@/lib/db";
import { buscarLeads, contarRetornosHoje, dataCurta, iniciaisDe, linkWhatsLead, situacaoRetorno, tempoDesde } from "@/lib/leads";
import { Icone } from "../../Icone";
import Mensagem from "../../Mensagem";
import { PERIODOS, lerPeriodo } from "../../periodo";
import Quadro, { type Cartao } from "./Quadro";

const LIMITE = 500;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function textoRetorno(data: string | null) {
  const s = situacaoRetorno(data);
  if (!s || !data) return null;
  return {
    situacao: s,
    texto: s === "hoje" ? "Retornar hoje" : s === "atrasado" ? `Atrasado · ${dataCurta(data)}` : `Retornar ${dataCurta(data)}`,
  };
}

export default async function Leads({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const u = await exigirLogin();
  const sp = await searchParams;
  const escopo = escopoUnidade(u);
  const sel = await selecaoUnidade(u);
  const ver = um(sp.ver) === "lista" ? "lista" : "quadro";
  const resp = um(sp.responsavel);
  const retorno = um(sp.retorno);
  const status = ver === "lista" ? um(sp.status) : "";
  const dias = lerPeriodo(sp.dias, ver === "quadro" ? 90 : 30);
  const busca = um(sp.busca).trim().slice(0, 80);

  const [leads, retornosHoje] = await Promise.all([
    buscarLeads(
    {
      escopo,
      unidade: escopo === null ? sel.valor : "",
      status,
      dias: retorno === "hoje" ? 0 : dias,
      busca,
      responsavel: resp === "eu" ? String(u.id) : resp,
      retorno,
    },
      LIMITE,
    ),
    contarRetornosHoje(escopo === null ? sel.id : escopo, escopo === null && sel.geral),
  ]);

  // Monta links que mudam um filtro e mantêm os outros.
  const base: Record<string, string> = { ver, responsavel: resp, retorno, status, dias: String(dias), busca };
  const com = (mudar: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...mudar })) if (v) q.set(k, v);
    return "/admin/leads?" + q.toString();
  };
  const csv = com({}).replace("/admin/leads?", "/admin/leads.csv?") + (escopo === null && sel.valor ? `&unidade=${sel.valor}` : "");

  const cartoes: Cartao[] = leads.map((l) => ({
    id: l.id,
    nome: l.nome,
    iniciais: iniciaisDe(l.nome),
    cidade: l.cidade,
    status: l.status,
    unidade: l.unidade_nome,
    origem: l.utm_source || "direto",
    quando: tempoDesde(l.criado_em),
    retorno: textoRetorno(l.proximo_contato),
    responsavel: l.responsavel_nome,
    whats: linkWhatsLead(l.whatsapp),
  }));

  const titulo = retorno === "hoje" ? "Retornos de hoje" : "Interessados";
  const descricao =
    retorno === "hoje"
      ? "Quem está com retorno marcado para hoje ou atrasado."
      : `${leads.length} ${leads.length === 1 ? "pessoa" : "pessoas"} ${dias ? `nos últimos ${dias} dias` : "no total"}${
          ver === "quadro" ? " · arraste os cartões entre as etapas" : ""
        }`;

  return (
    <>
      <header className="cabecalho">
        <div>
          <h1>{titulo}</h1>
          <p className="sub">{descricao}</p>
        </div>
        <div className="acoes">
          <nav className="segmentos" aria-label="Visualização">
            <Link href={com({ ver: "quadro", status: "" })} aria-current={ver === "quadro" ? "true" : undefined}>
              <Icone nome="quadro" tamanho={16} /> Quadro
            </Link>
            <Link href={com({ ver: "lista" })} aria-current={ver === "lista" ? "true" : undefined}>
              <Icone nome="lista" tamanho={16} /> Lista
            </Link>
          </nav>
          <a className="btn btn--claro" href={csv}>
            <Icone nome="baixar" tamanho={16} /> Planilha
          </a>
        </div>
      </header>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <div className="pilulas">
        <form className="busca" method="get" role="search">
          {Object.entries(base).map(([k, v]) => (k !== "busca" && v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
          <Icone nome="busca" tamanho={18} cor="#5E6B63" />
          <label htmlFor="busca" className="oculto">
            Buscar
          </label>
          <input id="busca" type="search" name="busca" defaultValue={busca} placeholder="Buscar por nome, WhatsApp ou cidade" />
        </form>
        <Link className="pilula" href={com({ responsavel: resp === "eu" ? "" : "eu" })} aria-pressed={resp === "eu"}>
          Comigo
        </Link>
        <Link className="pilula" href={com({ responsavel: resp === "ninguem" ? "" : "ninguem" })} aria-pressed={resp === "ninguem"}>
          Sem responsável
        </Link>
        <Link className="pilula" href={com({ retorno: retorno === "hoje" ? "" : "hoje" })} aria-pressed={retorno === "hoje"}>
          {retorno !== "hoje" && retornosHoje > 0 && <span className="pilula__ponto" />}
          Retornos de hoje · {retornosHoje}
        </Link>
        {retorno !== "hoje" && (
          <span className="pilula" style={{ gap: 4 }}>
            {PERIODOS.map((p, i) => (
              <span key={p.dias}>
                {i > 0 && <span className="miudo"> · </span>}
                {p.dias === dias ? <b>{p.rotulo}</b> : <Link href={com({ dias: String(p.dias) })}>{p.rotulo}</Link>}
              </span>
            ))}
          </span>
        )}
        {ver === "lista" && status && (
          <Link className="pilula" href={com({ status: "" })} aria-pressed="true">
            {STATUS[status as keyof typeof STATUS]} ✕
          </Link>
        )}
      </div>

      {leads.length === LIMITE && <p className="aviso">Mostrando os {LIMITE} mais recentes. Use os filtros ou baixe a planilha para ver todos.</p>}

      {ver === "quadro" ? (
        <Quadro etapas={Object.entries(STATUS).map(([chave, nome]) => ({ chave, nome }))} cartoes={cartoes} mostrarUnidade={escopo === null && !sel.id} />
      ) : leads.length === 0 ? (
        <p className="vazio">Ninguém com esses filtros.</p>
      ) : (
        <section className="cartao" style={{ padding: "8px 24px" }}>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Pessoa</th>
                  <th>Etapa</th>
                  <th>Retorno</th>
                  <th>Responsável</th>
                  <th>Origem</th>
                  <th>Chegou</th>
                  <th>
                    <span className="oculto">WhatsApp</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => {
                  const r = textoRetorno(l.proximo_contato);
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link href={`/admin/leads/${l.id}`} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "inherit" }}>
                          <span className="iniciais iniciais--neutra" style={{ width: 34, height: 34, fontSize: 12.5 }}>
                            {iniciaisDe(l.nome)}
                          </span>
                          <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                            <b>{l.nome}</b>
                            <span className="miudo">
                              {l.cidade}
                              {escopo === null && !sel.id ? ` · ${l.unidade_nome ?? "Página geral"}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <span className={`selo selo--${l.status}`}>{STATUS[l.status]}</span>
                      </td>
                      <td>{r ? <span className={`retorno retorno--${r.situacao}`}>{r.texto}</span> : <span className="miudo">—</span>}</td>
                      <td>{l.responsavel_nome ?? <span className="miudo">—</span>}</td>
                      <td>
                        <span className="origem">{l.utm_source || "direto"}</span>
                        {l.utm_campaign && <div className="miudo">{l.utm_campaign}</div>}
                      </td>
                      <td className="miudo" style={{ whiteSpace: "nowrap" }}>
                        {tempoDesde(l.criado_em)}
                      </td>
                      <td>
                        <a className="botao-whats" href={linkWhatsLead(l.whatsapp)} target="_blank" rel="noopener" aria-label={`Chamar ${l.nome} no WhatsApp`}>
                          <Icone nome="whats" tamanho={18} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
