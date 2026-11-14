import { escopoUnidade, exigirLogin } from "@/lib/auth";
import { sql, STATUS } from "@/lib/db";
import { buscarLeads, dataBR, linkWhatsLead } from "@/lib/leads";
import { atualizarLead } from "../../acoes";
import Mensagem from "../../Mensagem";
import { PERIODOS, lerPeriodo } from "../../periodo";

const LIMITE = 300;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Leads({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const u = await exigirLogin();
  const sp = await searchParams;
  const escopo = escopoUnidade(u);
  const filtro = {
    escopo,
    unidade: escopo === null ? um(sp.unidade) : "",
    status: um(sp.status),
    dias: lerPeriodo(sp.dias, 30),
    busca: um(sp.busca).trim().slice(0, 80),
  };
  const leads = await buscarLeads(filtro, LIMITE);
  const unidades =
    escopo === null ? await sql<{ id: number; nome: string }[]>`select id, nome from unidades order by nome` : [];

  const qs = new URLSearchParams();
  if (filtro.unidade) qs.set("unidade", filtro.unidade);
  if (filtro.status) qs.set("status", filtro.status);
  qs.set("dias", String(filtro.dias));
  if (filtro.busca) qs.set("busca", filtro.busca);
  const voltar = "/admin/leads?" + qs.toString();

  return (
    <>
      <h1>Interessados</h1>
      <p className="sub">Quem preencheu o formulário de revenda. Atualize o status conforme a conversa anda.</p>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <form className="linha cartao" method="get">
        {escopo === null && (
          <label className="campo">
            Unidade
            <select name="unidade" defaultValue={filtro.unidade}>
              <option value="">Todas</option>
              <option value="geral">Página geral</option>
              {unidades.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="campo">
          Status
          <select name="status" defaultValue={filtro.status}>
            <option value="">Todos</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          Período
          <select name="dias" defaultValue={String(filtro.dias)}>
            {PERIODOS.map((p) => (
              <option key={p.dias} value={p.dias}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          Buscar
          <input name="busca" defaultValue={filtro.busca} placeholder="nome, WhatsApp ou cidade" />
        </label>
        <button className="btn" type="submit">
          Filtrar
        </button>
        <a className="btn btn--claro" href={"/admin/leads.csv?" + qs.toString()}>
          Baixar planilha (CSV)
        </a>
      </form>

      <p className="miudo">
        {leads.length} {leads.length === 1 ? "interessado" : "interessados"}
        {leads.length === LIMITE && ` (mostrando os ${LIMITE} mais recentes; baixe a planilha para ver todos)`}
      </p>

      {leads.length === 0 ? (
        <p className="vazio">Nenhum interessado com esses filtros.</p>
      ) : (
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Quando</th>
                <th>Pessoa</th>
                <th>Momento</th>
                {escopo === null && <th>Unidade</th>}
                <th>Anúncio</th>
                <th>Status e anotações</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{dataBR(l.criado_em)}</td>
                  <td>
                    <b>{l.nome}</b>
                    <div>
                      <a href={linkWhatsLead(l.whatsapp)} target="_blank" rel="noopener">
                        {l.whatsapp}
                      </a>
                    </div>
                    <div className="miudo">{l.cidade}</div>
                  </td>
                  <td>
                    {l.momento}
                    {l.pacote && <div className="miudo">Interesse: {l.pacote}</div>}
                  </td>
                  {escopo === null && <td>{l.unidade_nome ?? <span className="miudo">Página geral</span>}</td>}
                  <td className="miudo">
                    {l.utm_source || "direto"}
                    {l.utm_campaign && <div>{l.utm_campaign}</div>}
                    {l.utm_content && <div>{l.utm_content}</div>}
                  </td>
                  <td style={{ minWidth: 220 }}>
                    <form action={atualizarLead} style={{ display: "grid", gap: 6 }}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="voltar" value={voltar} />
                      <span>
                        <span className={`selo selo--${l.status}`}>{STATUS[l.status]}</span>
                      </span>
                      <select name="status" defaultValue={l.status} aria-label="Status">
                        {Object.entries(STATUS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <textarea
                        name="observacao"
                        defaultValue={l.observacao}
                        placeholder="Anotações"
                        aria-label="Anotações"
                      />
                      <button className="btn btn--p" type="submit">
                        Salvar
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
