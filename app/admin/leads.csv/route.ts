import { escopoUnidade, usuarioAtual } from "@/lib/auth";
import { STATUS } from "@/lib/db";
import { buscarLeads, dataBR } from "@/lib/leads";

function celula(v: unknown) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmulas ao abrir no Excel
  return '"' + s.replace(/"/g, '""') + '"';
}

export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u) return new Response("Faça login.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const escopo = escopoUnidade(u);
  const dias = Number(sp.get("dias"));
  const leads = await buscarLeads(
    {
      escopo,
      unidade: escopo === null ? sp.get("unidade") ?? "" : "",
      status: sp.get("status") ?? "",
      dias: [0, 7, 30, 90].includes(dias) ? dias : sp.get("ver") === "lista" ? 30 : 90,
      busca: (sp.get("busca") ?? "").slice(0, 80),
      responsavel: sp.get("responsavel") === "eu" ? String(u.id) : sp.get("responsavel") ?? "",
      retorno: sp.get("retorno") ?? "",
    },
    50000,
  );

  const cab = [
    "Data", "Nome", "WhatsApp", "Cidade", "Momento", "Pacote", "Unidade", "Etapa", "Responsável", "Próximo contato", "Anotação antiga",
    "utm_source", "utm_medium", "utm_campaign", "utm_content",
  ];
  const linhas = leads.map((l) =>
    [
      dataBR(l.criado_em), l.nome, l.whatsapp, l.cidade, l.momento, l.pacote, l.unidade_nome ?? "Página geral",
      STATUS[l.status], l.responsavel_nome ?? "", l.proximo_contato ?? "", l.observacao, l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content,
    ]
      .map(celula)
      .join(";"),
  );
  const csv = "﻿" + [cab.map(celula).join(";"), ...linhas].join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="interessados-revenda.csv"',
      "Cache-Control": "no-store",
    },
  });
}
