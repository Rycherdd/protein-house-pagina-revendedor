import { sql } from "@/lib/db";
import { idDaUnidade, lerCorpo, ok, ruim, texto } from "@/lib/registro";

// Rota antiga: páginas guardadas em cache ainda podem chamar. Grava como evento da revenda.
export async function POST(req: Request) {
  const b = await lerCorpo(req);
  if (!b) return ruim();
  await sql`
    insert into eventos (unidade_id, pagina, tipo, botao, utm_source, utm_campaign, utm_content)
    values (${await idDaUnidade(b.unidade)}, 'revenda', 'click_whatsapp', ${texto(b.botao, 40)},
      ${texto(b.utm_source, 300)}, ${texto(b.utm_campaign, 300)}, ${texto(b.utm_content, 300)})`;
  return ok();
}
