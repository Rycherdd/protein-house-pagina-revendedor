import { sql } from "@/lib/db";
import { idDaUnidade, lerCorpo, ok, ruim, texto } from "@/lib/registro";

export async function POST(req: Request) {
  const b = await lerCorpo(req);
  if (!b) return ruim();

  const nome = texto(b.nome, 120);
  const cidade = texto(b.cidade, 160);
  const whatsapp = texto(b.whatsapp, 40);
  if (nome.length < 2 || cidade.length < 2 || whatsapp.replace(/\D/g, "").length < 10) return ruim();

  const unidadeId = await idDaUnidade(b.unidade);

  // Mesmo WhatsApp na mesma unidade nos últimos 30 min: conta uma vez só (clique duplo, reenvio).
  const [repetido] = await sql`
    select 1 from leads
    where whatsapp = ${whatsapp} and unidade_id is not distinct from ${unidadeId}
      and criado_em > now() - interval '30 minutes'`;
  if (repetido) return ok();

  await sql`
    insert into leads (unidade_id, nome, cidade, whatsapp, momento, pacote,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid, pagina, referrer)
    values (${unidadeId}, ${nome}, ${cidade}, ${whatsapp}, ${texto(b.momento, 120)}, ${texto(b.pacote, 80)},
      ${texto(b.utm_source, 300)}, ${texto(b.utm_medium, 300)}, ${texto(b.utm_campaign, 300)},
      ${texto(b.utm_content, 300)}, ${texto(b.utm_term, 300)}, ${texto(b.fbclid, 300)}, ${texto(b.gclid, 300)},
      ${texto(b.pagina, 500)}, ${texto(b.referrer, 500)})`;
  return ok();
}
