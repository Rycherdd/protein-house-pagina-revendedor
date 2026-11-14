import { sql } from "@/lib/db";
import { lerCorpo, ok, ruim, texto } from "@/lib/registro";

// Visitas e cliques das páginas do Kit e da revenda. Público (as páginas chamam sem login).
// Robôs são ignorados; o IP não é guardado; o visitante é só um identificador aleatório.

const TIPOS = new Set([
  "visita", "click_whatsapp", "click_instagram", "video_play", "select_forma_de_tomar",
  "feedback_carrossel", "open_faq", "scroll_50", "scroll_90", "envio_formulario",
]);
const ROBOS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|postman/i;

function dispositivo(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "celular";
  return "computador";
}

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || ROBOS.test(ua)) return ok();
  const b = await lerCorpo(req);
  if (!b) return ruim();

  const pagina = b.pagina === "revenda" ? "revenda" : "kit";
  const tipo = texto(b.tipo, 40);
  if (!TIPOS.has(tipo)) return ruim();
  const slug = texto(b.unidade, 60);

  // Unidade desconhecida: na revenda vale a página geral (sem unidade); no kit, ignora.
  let unidadeId: number | null = null;
  if (slug) {
    const [u] = await sql<{ id: number }[]>`select id from unidades where slug = ${slug}`;
    if (!u) return ok();
    unidadeId = u.id;
  } else if (pagina === "kit") {
    return ok();
  }

  await sql`
    insert into eventos (unidade_id, pagina, tipo, botao, detalhe, utm_source, utm_medium, utm_campaign, utm_content,
                         visitante_id, sessao_id, dispositivo)
    values (${unidadeId}, ${pagina}, ${tipo}, ${texto(b.botao, 40)}, ${texto(b.detalhe, 200)},
            ${texto(b.utmSource ?? b.utm_source, 300)}, ${texto(b.utmMedium ?? b.utm_medium, 300)},
            ${texto(b.utmCampaign ?? b.utm_campaign, 300)}, ${texto(b.utmContent ?? b.utm_content, 300)},
            ${texto(b.visitanteId, 64)}, ${texto(b.sessaoId, 64)}, ${dispositivo(ua)})`;
  return ok();
}
