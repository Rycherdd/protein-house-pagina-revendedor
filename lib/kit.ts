import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql, type Unidade } from "./db";
import { esc, json, pixelMeta } from "./pagina";

// Páginas do Kit Reset: os modelos ficam em templates/kit*.html, o CSS/JS/imagens em public/kit/.

const cache = new Map<string, string>();

async function modelo(nome: "kit" | "kit-cidades" | "kit-404") {
  const emCache = cache.get(nome);
  if (emCache && process.env.NODE_ENV === "production") return emCache;
  const html = await readFile(path.join(process.cwd(), "templates", `${nome}.html`), "utf8");
  cache.set(nome, html);
  return html;
}

function preencher(html: string, texto: Record<string, string>, bruto: Record<string, string> = {}) {
  return html.replace(/\{\{(\w+)\}\}/g, (marca, chave: string) => {
    if (chave in bruto) return bruto[chave];
    if (chave in texto) return esc(texto[chave]);
    return marca;
  });
}

const MENSAGEM_PADRAO = "Oi! Vim pelo site e quero garantir o meu Kit Reset 🌿";

export async function unidadesDoKit() {
  return sql<Unidade[]>`select * from unidades where kit_ativo order by cidade, nome`;
}

export async function unidadeDoKit(slug: string) {
  const [u] = await sql<Unidade[]>`select * from unidades where slug = ${slug.toLowerCase()} and kit_ativo`;
  return u ?? null;
}

export async function paginaDoKit(u: Unidade) {
  const cidade = u.cidade || u.nome;
  const instagram = u.instagram.replace(/^@/, "").trim();
  return preencher(
    await modelo("kit"),
    {
      nome: u.nome,
      cidade,
      preco: String(u.kit_preco),
      areaEntrega: u.kit_area_entrega || `${cidade} e região`,
      retirada: u.kit_retirada || "combinada pelo WhatsApp",
      prazoEntrega: u.kit_prazo_entrega || "combinado na hora do pedido",
      instagramUrl: instagram ? `https://www.instagram.com/${instagram}/` : "https://www.instagram.com/",
    },
    {
      pixel: pixelMeta(u.meta_pixel_id),
      // O que o /kit/script.js precisa saber sobre a unidade.
      unidadeJson: json({
        slug: u.slug,
        whatsapp: u.kit_whatsapp || u.whatsapp,
        mensagem: u.kit_mensagem || MENSAGEM_PADRAO,
        preco: u.kit_preco,
      }),
    },
  );
}

/** Lista de cidades. `base` = "" no domínio do Kit, "/kit" nos outros; `busca` mantém as UTMs do anúncio. */
export async function escolhaDeCidade(unidades: Unidade[], base: string, busca: string) {
  const lista = unidades
    .map(
      (u) =>
        `<li><a class="unit" href="${esc(`${base}/${u.slug}${busca}`)}"><span class="unit__city">${esc(u.cidade || u.nome)}</span><span class="unit__name">Protein House ${esc(u.nome)}</span></a></li>`,
    )
    .join("\n          ");
  return preencher(await modelo("kit-cidades"), {}, { lista });
}

export async function kitNaoEncontrada() {
  return modelo("kit-404");
}
