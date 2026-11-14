"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { moverLead } from "../../acoes";
import { Icone } from "../../Icone";

export type Cartao = {
  id: number;
  nome: string;
  iniciais: string;
  cidade: string;
  status: string;
  unidade: string | null;
  origem: string;
  quando: string;
  retorno: { texto: string; situacao: "atrasado" | "hoje" | "futuro" } | null;
  responsavel: string | null;
  whats: string;
};

const PONTO: Record<string, string> = {
  novo: "#9AAFA2",
  em_conversa: "#3E7556",
  negociando: "#7C3AED",
  virou_revendedora: "#A6CE39",
  nao_seguiu: "#C9C2B1",
};

export default function Quadro({
  etapas,
  cartoes,
  mostrarUnidade,
}: {
  etapas: { chave: string; nome: string }[];
  cartoes: Cartao[];
  mostrarUnidade: boolean;
}) {
  const router = useRouter();
  const [itens, setItens] = useState(cartoes);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [aba, setAba] = useState(() => {
    // No celular abre na primeira etapa que tem alguém.
    const primeira = etapas.find((e) => cartoes.some((c) => c.status === e.chave));
    return primeira?.chave ?? etapas[0]?.chave;
  });
  const [, iniciar] = useTransition();

  useEffect(() => setItens(cartoes), [cartoes]);

  function soltar(etapa: string, idDoEvento: string) {
    const id = Number(idDoEvento) || arrastando;
    setArrastando(null);
    setSobre(null);
    if (id == null) return;
    const atual = itens.find((c) => c.id === id);
    if (!atual || atual.status === etapa) return;
    setItens((xs) => xs.map((c) => (c.id === id ? { ...c, status: etapa } : c))); // aparece na hora
    iniciar(async () => {
      await moverLead(id, etapa);
      router.refresh();
    });
  }

  return (
    <>
      <div className="etapas-movel" role="tablist" aria-label="Etapas">
        {etapas.map((e) => (
          <button key={e.chave} type="button" role="tab" aria-selected={aba === e.chave} onClick={() => setAba(e.chave)}>
            {e.nome} · {itens.filter((c) => c.status === e.chave).length}
          </button>
        ))}
      </div>

      <div className="quadro">
        {etapas.map((e) => {
          const daEtapa = itens.filter((c) => c.status === e.chave);
          return (
            <section
              key={e.chave}
              className={`coluna${sobre === e.chave ? " coluna--sobre" : ""}${aba === e.chave ? " coluna--ativa" : ""}`}
              onDragOver={(ev) => {
                ev.preventDefault();
                setSobre(e.chave);
              }}
              onDragLeave={() => setSobre((s) => (s === e.chave ? null : s))}
              onDrop={(ev) => {
                ev.preventDefault();
                soltar(e.chave, ev.dataTransfer.getData("text/plain"));
              }}
              aria-label={`${e.nome}: ${daEtapa.length}`}
            >
              <header className="coluna__topo">
                <span className="coluna__ponto" style={{ background: PONTO[e.chave] }} />
                <b>{e.nome}</b>
                <span className="coluna__conta">{daEtapa.length}</span>
              </header>
              {daEtapa.length === 0 && <p className="coluna__vazia">Arraste um cartão para cá</p>}
              {daEtapa.map((c) => (
                <article
                  key={c.id}
                  className={`cartao-lead${arrastando === c.id ? " cartao-lead--arrastando" : ""}`}
                  draggable
                  onDragStart={(ev) => {
                    ev.dataTransfer.effectAllowed = "move";
                    ev.dataTransfer.setData("text/plain", String(c.id));
                    setArrastando(c.id);
                  }}
                  onDragEnd={() => {
                    setArrastando(null);
                    setSobre(null);
                  }}
                >
                  <div className="cartao-lead__topo">
                    <span className="iniciais iniciais--neutra">{c.iniciais}</span>
                    <Link href={`/admin/leads/${c.id}`} className="cartao-lead__nome" draggable={false}>
                      <b>{c.nome}</b>
                      <span>
                        {c.cidade}
                        {mostrarUnidade && c.unidade ? ` · ${c.unidade}` : ""}
                      </span>
                    </Link>
                    <a className="botao-whats" href={c.whats} target="_blank" rel="noopener" aria-label={`Chamar ${c.nome} no WhatsApp`} draggable={false}>
                      <Icone nome="whats" tamanho={17} />
                    </a>
                  </div>
                  <div className="cartao-lead__tags">
                    <span className="origem">{c.origem}</span>
                    {c.retorno && <span className={`retorno retorno--${c.retorno.situacao}`}>{c.retorno.texto}</span>}
                  </div>
                  <div className="cartao-lead__rodape">
                    <span>{c.quando}</span>
                    <span>
                      <Icone nome="pessoa" tamanho={13} />
                      {c.responsavel ?? "Ninguém"}
                    </span>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
