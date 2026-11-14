import type { Usuario } from "./auth";
import { escopoUnidade } from "./auth";
import { sql, STATUS } from "./db";

export type FiltroLeads = {
  escopo: number | null; // unidade obrigatória do gerente (null = admin)
  unidade: string; // "" = todas, "geral" = sem unidade, ou id
  status: string;
  dias: number;
  busca: string;
  responsavel?: string; // "" = todos, "eu" = id do usuário logado já resolvido, "ninguem", ou id
  retorno?: string; // "" | "hoje" (vence hoje ou atrasado) | "agendado"
};

export type Lead = {
  id: number;
  criado_em: Date;
  nome: string;
  cidade: string;
  whatsapp: string;
  momento: string;
  pacote: string;
  status: keyof typeof STATUS;
  observacao: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  unidade_id: number | null;
  unidade_nome: string | null;
  proximo_contato: string | null; // AAAA-MM-DD
  responsavel_id: number | null;
  responsavel_nome: string | null;
  atualizado_em: Date;
};

const HOJE = sql`(now() at time zone 'America/Sao_Paulo')::date`;

export async function buscarLeads(f: FiltroLeads, limite: number) {
  const geral = f.unidade === "geral";
  const unidadeId = !geral && f.unidade ? Number(f.unidade) || -1 : null;
  const status = f.status in STATUS ? f.status : null;
  const busca = f.busca ? "%" + f.busca.replace(/[%_\\]/g, (m) => "\\" + m) + "%" : null;
  const semResp = f.responsavel === "ninguem";
  const respId = f.responsavel && !semResp ? Number(f.responsavel) || -1 : null;
  const retornoHoje = f.retorno === "hoje";
  const retornoAgendado = f.retorno === "agendado";
  return sql<Lead[]>`
    select l.id, l.criado_em, l.nome, l.cidade, l.whatsapp, l.momento, l.pacote, l.status, l.observacao,
           l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term,
           l.unidade_id, u.nome as unidade_nome,
           to_char(l.proximo_contato, 'YYYY-MM-DD') as proximo_contato,
           l.responsavel_id, r.nome as responsavel_nome, l.atualizado_em
    from leads l
    left join unidades u on u.id = l.unidade_id
    left join usuarios r on r.id = l.responsavel_id
    where (${f.escopo}::int is null or l.unidade_id = ${f.escopo})
      and (${unidadeId}::int is null or l.unidade_id = ${unidadeId})
      and (not ${geral}::boolean or l.unidade_id is null)
      and (${status}::text is null or l.status = ${status})
      and (${f.dias}::int = 0 or l.criado_em > now() - make_interval(days => ${f.dias}::int))
      and (${busca}::text is null or l.nome ilike ${busca} or l.whatsapp ilike ${busca} or l.cidade ilike ${busca})
      and (not ${semResp}::boolean or l.responsavel_id is null)
      and (${respId}::int is null or l.responsavel_id = ${respId})
      and (not ${retornoHoje}::boolean or (l.proximo_contato is not null and l.proximo_contato <= ${HOJE}
           and l.status not in ('virou_revendedora', 'nao_seguiu')))
      and (not ${retornoAgendado}::boolean or l.proximo_contato is not null)
    order by ${retornoHoje || retornoAgendado ? sql`l.proximo_contato asc,` : sql``} l.criado_em desc
    limit ${limite}`;
}

/** Um interessado, só se o usuário puder ver (gerente: só da própria unidade). */
export async function buscarLead(u: Usuario, id: number) {
  const escopo = escopoUnidade(u);
  const [l] = await sql<Lead[]>`
    select l.id, l.criado_em, l.nome, l.cidade, l.whatsapp, l.momento, l.pacote, l.status, l.observacao,
           l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term,
           l.unidade_id, u.nome as unidade_nome,
           to_char(l.proximo_contato, 'YYYY-MM-DD') as proximo_contato,
           l.responsavel_id, r.nome as responsavel_nome, l.atualizado_em
    from leads l
    left join unidades u on u.id = l.unidade_id
    left join usuarios r on r.id = l.responsavel_id
    where l.id = ${id} and (${escopo}::int is null or l.unidade_id = ${escopo})`;
  return l ?? null;
}

export type Atividade = {
  id: number;
  tipo: "nota" | "status" | "responsavel" | "retorno" | "whatsapp";
  texto: string;
  criado_em: Date;
  usuario_nome: string | null;
};

export function atividades(leadId: number) {
  return sql<Atividade[]>`
    select a.id, a.tipo, a.texto, a.criado_em, us.nome as usuario_nome
    from lead_atividades a left join usuarios us on us.id = a.usuario_id
    where a.lead_id = ${leadId}
    order by a.criado_em desc, a.id desc`;
}

/** Quem pode ser responsável: admins e gerentes da unidade do interessado. */
export function responsaveisPossiveis(unidadeId: number | null) {
  return sql<{ id: number; nome: string }[]>`
    select id, nome from usuarios
    where ativo and (papel = 'admin' or unidade_id = ${unidadeId})
    order by nome`;
}

/** Retornos de hoje ou atrasados. `geral` = só os da página geral (sem unidade). */
export async function contarRetornosHoje(unidadeId: number | null, geral = false) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from leads
    where proximo_contato is not null and proximo_contato <= ${HOJE}
      and status not in ('virou_revendedora', 'nao_seguiu')
      and (${unidadeId}::int is null or unidade_id = ${unidadeId})
      and (not ${geral}::boolean or unidade_id is null)`;
  return r.n;
}

/** Hoje em São Paulo, AAAA-MM-DD. */
export function hojeSP() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** Situação do próximo contato: atrasado, hoje ou futuro. */
export function situacaoRetorno(data: string | null): "atrasado" | "hoje" | "futuro" | null {
  if (!data) return null;
  const h = hojeSP();
  return data < h ? "atrasado" : data === h ? "hoje" : "futuro";
}

export function dataCurta(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}${a !== hojeSP().slice(0, 4) ? "/" + a.slice(2) : ""}`;
}

export function dataBR(d: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

/** "há 3 dias", "há 2 h", "agora". */
export function tempoDesde(d: Date) {
  const min = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? "ontem" : `há ${dias} dias`;
}

export function numeroWhats(numero: string) {
  let n = numero.replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  return n;
}

export function linkWhatsLead(numero: string, mensagem?: string) {
  return "https://wa.me/" + numeroWhats(numero) + (mensagem ? "?text=" + encodeURIComponent(mensagem) : "");
}

export function iniciaisDe(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}
