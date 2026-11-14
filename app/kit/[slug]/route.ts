import { kitNaoEncontrada, paginaDoKit, unidadeDoKit } from "@/lib/kit";
import { respostaHtml } from "@/lib/pagina";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const unidade = /^[a-z0-9-]{1,60}$/i.test(slug) ? await unidadeDoKit(slug) : null;
  if (!unidade) return respostaHtml(await kitNaoEncontrada(), 404);
  return respostaHtml(await paginaDoKit(unidade));
}
