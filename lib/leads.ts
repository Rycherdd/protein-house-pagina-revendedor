import { sql, STATUS } from "./db";

export type FiltroLeads = {
  escopo: number | null; // unidade obrigatória do gerente (null = admin)
  unidade: string; // "" = todas, "geral" = sem unidade, ou id
  status: string;
  dias: number;
  busca: string;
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
  unidade_nome: string | null;
};

export async function buscarLeads(f: FiltroLeads, limite: number) {
  const geral = f.unidade === "geral";
  const unidadeId = !geral && f.unidade ? Number(f.unidade) || -1 : null;
  const status = f.status in STATUS ? f.status : null;
  const busca = f.busca ? "%" + f.busca.replace(/[%_\\]/g, (m) => "\\" + m) + "%" : null;
  return sql<Lead[]>`
    select l.id, l.criado_em, l.nome, l.cidade, l.whatsapp, l.momento, l.pacote, l.status, l.observacao,
           l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, u.nome as unidade_nome
    from leads l left join unidades u on u.id = l.unidade_id
    where (${f.escopo}::int is null or l.unidade_id = ${f.escopo})
      and (${unidadeId}::int is null or l.unidade_id = ${unidadeId})
      and (not ${geral}::boolean or l.unidade_id is null)
      and (${status}::text is null or l.status = ${status})
      and (${f.dias}::int = 0 or l.criado_em > now() - make_interval(days => ${f.dias}::int))
      and (${busca}::text is null or l.nome ilike ${busca} or l.whatsapp ilike ${busca} or l.cidade ilike ${busca})
    order by l.criado_em desc
    limit ${limite}`;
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

export function linkWhatsLead(numero: string) {
  let n = numero.replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  return "https://wa.me/" + n;
}
