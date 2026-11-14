"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sair, trocarUnidade } from "../acoes";
import { Icone } from "../Icone";

type Props = {
  admin: boolean;
  nome: string;
  iniciais: string;
  papel: string;
  unidade: { valor: string; rotulo: string };
  unidades: { id: number; nome: string }[];
  linkDivulgacao: string;
  rotuloLink: string;
  novos: number;
  retornos: number;
};

export default function Menu(p: Props) {
  const caminho = usePathname();
  const params = useSearchParams();
  const [copiado, setCopiado] = useState(false);
  const [mais, setMais] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const formRefMovel = useRef<HTMLFormElement>(null);
  const [indo, setIndo] = useState(false);

  // Barra de "carregando" no topo: liga no clique de um link do painel e desliga quando a tela troca.
  useEffect(() => setIndo(false), [caminho, params]);
  // Ação que volta para a mesma tela (ex.: trocar a unidade) não muda o endereço: desliga sozinha.
  useEffect(() => {
    if (!indo) return;
    const t = setTimeout(() => setIndo(false), 4000);
    return () => clearTimeout(t);
  }, [indo]);
  useEffect(() => {
    const aoClicar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || !a.href.startsWith(location.origin + "/admin")) return;
      if (a.href === location.href) return;
      setIndo(true);
    };
    const aoEnviar = () => setIndo(true);
    document.addEventListener("click", aoClicar);
    document.addEventListener("submit", aoEnviar);
    return () => {
      document.removeEventListener("click", aoClicar);
      document.removeEventListener("submit", aoEnviar);
    };
  }, []);

  const emRetornos = caminho === "/admin/leads" && params.get("retorno") === "hoje";
  const atual = (alvo: string) => {
    if (alvo === "retornos") return emRetornos;
    if (alvo === "/admin") return caminho === "/admin";
    if (alvo === "/admin/leads") return caminho.startsWith("/admin/leads") && !emRetornos;
    return caminho.startsWith(alvo);
  };
  const aria = (alvo: string) => (atual(alvo) ? ("page" as const) : undefined);
  const voltar = caminho + (params.toString() ? "?" + params.toString() : "");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(p.linkDivulgacao);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1600);
    } catch {}
  }

  const seletor = (ref: React.RefObject<HTMLFormElement | null>, id: string) =>
    p.admin ? (
      <form action={trocarUnidade} ref={ref} className="seletor">
        <input type="hidden" name="voltar" value={voltar} />
        <Icone nome="predio" tamanho={18} cor="#A6CE39" />
        <span className="seletor__texto">
          <small>Unidade</small>
          <b>{p.unidade.rotulo}</b>
        </span>
        <Icone nome="abaixo" tamanho={16} />
        <label htmlFor={id} className="oculto">
          Escolher unidade
        </label>
        <select id={id} name="unidade" defaultValue={p.unidade.valor} onChange={() => ref.current?.requestSubmit()}>
          <option value="">Todas as unidades</option>
          {p.unidades.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
          <option value="geral">Página geral</option>
        </select>
      </form>
    ) : (
      <div className="seletor seletor--fixo">
        <Icone nome="predio" tamanho={18} cor="#A6CE39" />
        <span className="seletor__texto">
          <small>Unidade</small>
          <b>{p.unidade.rotulo}</b>
        </span>
      </div>
    );

  return (
    <>
      <div className={`progresso${indo ? " progresso--ativo" : ""}`} aria-hidden="true" />
      {/* Computador e tablet */}
      <nav className="menu" aria-label="Menu do painel">
        <div className="menu__marca">
          <div className="marca-ph">PH</div>
          <div className="menu__nome ocultar">
            <b>Protein House</b>
            <span>Painel de revenda</span>
          </div>
        </div>
        <div className="ocultar">{seletor(formRef, "unidade-menu")}</div>

        <span className="secao">Dia a dia</span>
        <Link href="/admin" className="menu-item" title="Resumo" aria-current={aria("/admin")}>
          <Icone nome="resumo" />
          <span className="ocultar">Resumo</span>
        </Link>
        <Link href="/admin/leads" className="menu-item" title="Interessados" aria-current={aria("/admin/leads")}>
          <Icone nome="pessoas" />
          <span className="ocultar">Interessados</span>
          {p.novos > 0 && <span className="contador ocultar">{p.novos} {p.novos === 1 ? "novo" : "novos"}</span>}
        </Link>
        <Link href="/admin/leads?retorno=hoje&ver=lista" className="menu-item" title="Retornos de hoje" aria-current={aria("retornos")}>
          <Icone nome="calendario" />
          <span className="ocultar">Retornos de hoje</span>
          {p.retornos > 0 && (
            <>
              <span className="contador contador--laranja ocultar">{p.retornos}</span>
              <span className="ponto-rail" aria-hidden="true" />
            </>
          )}
        </Link>

        <span className="secao">Divulgação</span>
        <Link href="/admin/unidades" className="menu-item" title={p.admin ? "Unidades e links" : "Meu link"} aria-current={aria("/admin/unidades")}>
          <Icone nome="link" />
          <span className="ocultar">{p.admin ? "Unidades e links" : "Meu link"}</span>
        </Link>

        {p.admin && (
          <>
            <span className="secao">Equipe</span>
            <Link href="/admin/usuarios" className="menu-item" title="Acessos" aria-current={aria("/admin/usuarios")}>
              <Icone nome="cadeado" />
              <span className="ocultar">Acessos</span>
            </Link>
          </>
        )}

        <div className="menu__rodape">
          <div className="cartao-link ocultar">
            <span>{p.rotuloLink}</span>
            <button type="button" className="btn btn--lima btn--p" onClick={copiar}>
              <Icone nome="copiar" tamanho={16} />
              {copiado ? "Copiado!" : "Copiar link"}
            </button>
          </div>
          <div className="usuario">
            <div className="avatar" title={`${p.nome} · ${p.papel}`}>
              {p.iniciais}
            </div>
            <div className="usuario__texto ocultar">
              <b>{p.nome}</b>
              <span>{p.papel}</span>
            </div>
            <form action={sair}>
              <button type="submit" className="botao-icone" aria-label="Sair" title="Sair">
                <Icone nome="sair" tamanho={18} />
              </button>
            </form>
          </div>
        </div>
      </nav>

      {/* Celular: barra de cima */}
      <header className="topo-movel">
        <div className="marca-ph">PH</div>
        {seletor(formRefMovel, "unidade-topo")}
        <button type="button" className="botao-icone" aria-label={copiado ? "Link copiado" : "Copiar link de divulgação"} onClick={copiar}>
          <Icone nome={copiado ? "check" : "link"} tamanho={19} />
        </button>
      </header>

      {/* Celular: abas de baixo */}
      <nav className="abas-movel" aria-label="Menu">
        <Link href="/admin" aria-current={aria("/admin")}>
          <span>
            <Icone nome="resumo" />
          </span>
          Resumo
        </Link>
        <Link href="/admin/leads" aria-current={aria("/admin/leads")}>
          <span>
            <Icone nome="pessoas" />
          </span>
          Interessados
        </Link>
        <Link href="/admin/leads?retorno=hoje&ver=lista" aria-current={aria("retornos")}>
          <span>
            <Icone nome="calendario" />
          </span>
          Retornos
          {p.retornos > 0 && <span className="bolha">{p.retornos}</span>}
        </Link>
        <a
          href="#mais"
          aria-current={atual("/admin/unidades") || atual("/admin/usuarios") ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
            setMais(true);
          }}
        >
          <span>
            <Icone nome="mais" />
          </span>
          Mais
        </a>
      </nav>

      {mais && (
        <div className="menu-mais" role="dialog" aria-modal="true" aria-label="Mais opções" onClick={() => setMais(false)}>
          <div className="menu-mais__folha" onClick={(e) => e.stopPropagation()}>
            <Link href="/admin/unidades" onClick={() => setMais(false)}>
              <Icone nome="link" /> {p.admin ? "Unidades e links" : "Meu link"}
            </Link>
            {p.admin && (
              <Link href="/admin/usuarios" onClick={() => setMais(false)}>
                <Icone nome="cadeado" /> Acessos
              </Link>
            )}
            <form action={sair}>
              <button type="submit">
                <Icone nome="sair" /> Sair ({p.nome})
              </button>
            </form>
            <button type="button" onClick={() => setMais(false)} style={{ justifyContent: "center", color: "var(--suave)" }}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
