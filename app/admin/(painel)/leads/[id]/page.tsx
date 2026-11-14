import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { STATUS } from "@/lib/db";
import { atividades, buscarLead, dataBR, dataCurta, iniciaisDe, linkWhatsLead, responsaveisPossiveis, situacaoRetorno } from "@/lib/leads";
import { adicionarNota, avancarEtapa, salvarFicha } from "../../../acoes";
import { Icone } from "../../../Icone";
import Mensagem from "../../../Mensagem";
import BotaoWhats from "./BotaoWhats";
import Retorno from "./Retorno";

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const FUNIL = ["novo", "em_conversa", "negociando", "virou_revendedora"] as const;
const PROXIMA: Record<string, string | undefined> = {
  novo: "em_conversa",
  em_conversa: "negociando",
  negociando: "virou_revendedora",
};
const ICONE: Record<string, string> = { nota: "nota", status: "direita", responsavel: "pessoa", retorno: "calendario", whatsapp: "whats" };

export default async function Ficha({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const u = await exigirLogin();
  const id = Number((await params).id);
  const sp = await searchParams;
  const l = id ? await buscarLead(u, id) : null;
  if (!l) notFound();

  const [historico, pessoas] = await Promise.all([atividades(l.id), responsaveisPossiveis(l.unidade_id)]);
  const primeiroNome = l.nome.split(/\s+/)[0];
  const mensagem = `Oi, ${primeiroNome}! Aqui é da Protein House${l.unidade_nome ? " " + l.unidade_nome : ""}. Vi que você se interessou pela revenda do Reset 5 Dias. Posso te explicar como funciona?`;
  const situacao = situacaoRetorno(l.proximo_contato);
  const proxima = PROXIMA[l.status];
  const posicao = FUNIL.indexOf(l.status as (typeof FUNIL)[number]);
  const encerrado = l.status === "nao_seguiu";

  return (
    <>
      <Link href="/admin/leads" className="voltar">
        <Icone nome="esquerda" tamanho={16} /> Interessados
      </Link>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      {situacao && situacao !== "futuro" && l.proximo_contato && (
        <p className={situacao === "atrasado" ? "erro" : "aviso"}>
          {situacao === "hoje" ? "Retorno marcado para hoje." : `Retorno atrasado: era para ${dataCurta(l.proximo_contato)}.`}
        </p>
      )}

      <section className="cartao ficha-topo">
        <div className="ficha-topo__linha">
          <span className="iniciais">{iniciaisDe(l.nome)}</span>
          <div className="ficha-topo__nome">
            <h1>{l.nome}</h1>
            <span className="sub" style={{ margin: 0 }}>
              {l.cidade} · {l.unidade_nome ? `Unidade ${l.unidade_nome}` : "Página geral"} · chegou em {dataBR(l.criado_em)}
            </span>
          </div>
          <div className="acoes">
            <BotaoWhats id={l.id} link={linkWhatsLead(l.whatsapp, mensagem)} />
            {proxima && (
              <form action={avancarEtapa}>
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="para" value={proxima} />
                <button className="btn btn--contorno btn--grande" type="submit">
                  {proxima === "virou_revendedora" ? "Virou revendedora" : `Avançar para ${STATUS[proxima as keyof typeof STATUS]}`}
                  <Icone nome="direita" tamanho={16} />
                </button>
              </form>
            )}
          </div>
        </div>

        {encerrado ? (
          <p className="miudo" style={{ margin: 0 }}>
            <span className="selo selo--nao_seguiu">Não seguiu</span> Esse interessado foi encerrado. Mude a etapa abaixo se a conversa voltar.
          </p>
        ) : (
          <ol className="passos" aria-label={`Etapa atual: ${STATUS[l.status]}`}>
            {FUNIL.map((e, i) => (
              <li key={e} className={i <= posicao ? "feito" : ""}>
                {STATUS[e]}
                {i === posicao ? " · atual" : ""}
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="ficha">
        <div className="ficha__lado">
          <section className="cartao">
            <h2>Próximo passo</h2>
            <form action={salvarFicha} className="form-ficha">
              <input type="hidden" name="id" value={l.id} />
              <Retorno inicial={l.proximo_contato ?? ""} />
              <label className="campo">
                Responsável
                <select name="responsavel_id" defaultValue={l.responsavel_id ?? ""}>
                  <option value="">Ninguém</option>
                  {pessoas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                      {p.id === u.id ? " (eu)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="campo">
                Etapa
                <select name="status" defaultValue={l.status}>
                  {Object.entries(STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn" type="submit">
                Salvar
              </button>
            </form>
          </section>

          <section className="cartao">
            <h2>Sobre a pessoa</h2>
            <dl className="dados">
              <dt>WhatsApp</dt>
              <dd>
                <b>{l.whatsapp}</b>
              </dd>
              <dt>Momento</dt>
              <dd>{l.momento || "—"}</dd>
              <dt>Interesse</dt>
              <dd>{l.pacote || "—"}</dd>
              <dt>Cidade</dt>
              <dd>{l.cidade}</dd>
            </dl>
          </section>

          <section className="cartao">
            <h2>De onde veio</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <span className="origem" style={{ fontSize: 13, padding: "5px 10px" }}>
                {l.utm_source || "direto"}
              </span>
              {l.utm_campaign && (
                <span className="origem" style={{ fontSize: 13, padding: "5px 10px" }}>
                  {l.utm_campaign}
                </span>
              )}
              {l.utm_content && (
                <span className="origem" style={{ fontSize: 13, padding: "5px 10px" }}>
                  {l.utm_content}
                </span>
              )}
              {l.utm_term && (
                <span className="origem" style={{ fontSize: 13, padding: "5px 10px" }}>
                  {l.utm_term}
                </span>
              )}
            </div>
            <span className="miudo">Origem · campanha · anúncio{l.utm_term ? " · posicionamento" : ""}</span>
          </section>
        </div>

        <section className="cartao ficha__historico">
          <h2>Histórico</h2>
          <form action={adicionarNota} className="nota-nova">
            <input type="hidden" name="id" value={l.id} />
            <label htmlFor="nota" className="oculto">
              Nova anotação
            </label>
            <textarea id="nota" name="texto" required placeholder="Como foi a conversa? Ex.: pediu para falar de novo na sexta, quer o Kit Inicial parcelado…" />
            <button className="btn btn--p" type="submit">
              Salvar anotação
            </button>
          </form>

          <ol className="linha-tempo">
            {historico.map((a) => (
              <li key={a.id} className={`evento evento--${a.tipo}`}>
                <span className="evento__icone">
                  <Icone nome={ICONE[a.tipo] ?? "nota"} tamanho={15} />
                </span>
                <div className="evento__corpo">
                  {a.tipo === "nota" ? <div className="evento__nota">{a.texto}</div> : <span>{a.texto}</span>}
                  <span className="miudo">
                    {a.usuario_nome ?? "Alguém"} · {dataBR(a.criado_em)}
                  </span>
                </div>
              </li>
            ))}
            {l.observacao && (
              <li className="evento evento--nota">
                <span className="evento__icone">
                  <Icone nome="nota" tamanho={15} />
                </span>
                <div className="evento__corpo">
                  <div className="evento__nota">{l.observacao}</div>
                  <span className="miudo">Anotação antiga</span>
                </div>
              </li>
            )}
            <li className="evento evento--inicio">
              <span className="evento__icone">
                <Icone nome="estrela" tamanho={15} />
              </span>
              <div className="evento__corpo">
                <span>Preencheu o formulário de revenda</span>
                <span className="miudo">
                  {l.utm_source ? `pelo ${l.utm_source} · ` : ""}
                  {dataBR(l.criado_em)}
                </span>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </>
  );
}
