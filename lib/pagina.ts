import { readFile } from "node:fs/promises";
import path from "node:path";
import { siteUrl, type Unidade } from "./db";

let modelo: string | null = null;

async function lerModelo() {
  if (modelo && process.env.NODE_ENV === "production") return modelo;
  modelo = await readFile(path.join(process.cwd(), "templates", "revenda.html"), "utf8");
  return modelo;
}

export function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function json(obj: unknown) {
  return JSON.stringify(obj).replace(/</g, "\u003c");
}

export function pixelMeta(id: string) {
  if (!/^\d{5,20}$/.test(id)) return "";
  return `<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${id}');fbq('track','PageView');
</script>
<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1" alt=""></noscript>`;
}

/** Monta a página de revenda. Sem unidade = página geral. */
export async function montarPagina(unidade: Unidade | null) {
  const html = await lerModelo();
  const base = siteUrl();
  const nome = unidade?.nome || "POA";
  const cidade = unidade?.cidade?.trim();
  const url = unidade ? `${base}/revenda/${unidade.slug}` : `${base}/`;
  const dados = unidade
    ? { slug: unidade.slug, nome: unidade.nome, whatsapp: unidade.whatsapp }
    : { slug: null, nome: "POA", whatsapp: process.env.WHATSAPP_PADRAO || "" };

  const trocas: Record<string, string> = {
    "{{UNIDADE}}": esc(nome),
    "{{EM_CIDADE}}": cidade ? " em " + esc(cidade) : "",
    "{{URL}}": esc(url),
    "{{SITE_URL}}": esc(base),
    "{{PIXEL}}": pixelMeta(unidade?.meta_pixel_id || process.env.META_PIXEL_PADRAO || ""),
    "{{DADOS_UNIDADE}}": `<script>window.UNIDADE = ${json(dados)};</script>`,
  };
  return html.replace(/\{\{[A-Z_]+\}\}/g, (m) => trocas[m] ?? m);
}

export function respostaHtml(html: string, status = 200) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
