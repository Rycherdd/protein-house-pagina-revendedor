import { montarPagina, respostaHtml } from "@/lib/pagina";

// Página geral (sem unidade). Os contatos daqui aparecem como "Página geral" no painel.
export async function GET() {
  return respostaHtml(await montarPagina(null));
}
