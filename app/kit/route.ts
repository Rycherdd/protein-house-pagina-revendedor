import { ehHostDoKit } from "@/lib/db";
import { escolhaDeCidade, kitNaoEncontrada, unidadesDoKit } from "@/lib/kit";
import { respostaHtml } from "@/lib/pagina";

// Raiz do site do Kit: uma cidade só → vai direto para ela; várias → escolha da cidade.
// A busca (?utm_source=…) segue junto para a origem do anúncio não se perder.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = ehHostDoKit(req.headers.get("host")) ? "" : "/kit";
  const unidades = await unidadesDoKit();
  if (unidades.length === 0) return respostaHtml(await kitNaoEncontrada(), 404);
  if (unidades.length === 1) {
    return new Response(null, { status: 307, headers: { Location: `${base}/${unidades[0].slug}${url.search}` } });
  }
  return respostaHtml(await escolhaDeCidade(unidades, base, url.search));
}
