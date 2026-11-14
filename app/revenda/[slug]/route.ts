import { sql, type Unidade } from "@/lib/db";
import { montarPagina, respostaHtml } from "@/lib/pagina";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [unidade] = await sql<Unidade[]>`
    select * from unidades where slug = ${slug.toLowerCase()} and ativo`;
  if (!unidade) {
    return new Response(null, { status: 307, headers: { Location: "/" } });
  }
  return respostaHtml(await montarPagina(unidade));
}
