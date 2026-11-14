import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

function conectar() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada.");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return postgres(url, {
    ssl: local ? false : "require",
    max: 5,
    idle_timeout: 20,
    onnotice: () => {},
  });
}

// Reaproveita a conexão entre recarregamentos no modo dev e entre chamadas na Vercel.
export const sql = globalThis.__sql ?? (globalThis.__sql = conectar());

export type Unidade = {
  id: number;
  slug: string;
  nome: string;
  cidade: string;
  whatsapp: string;
  meta_pixel_id: string;
  ativo: boolean; // página de revenda no ar
  kit_ativo: boolean; // página do Kit Reset no ar
  kit_whatsapp: string;
  kit_mensagem: string;
  kit_preco: number;
  kit_area_entrega: string;
  kit_retirada: string;
  kit_prazo_entrega: string;
  instagram: string;
};

// Etapas do funil, na ordem do quadro.
export const STATUS = {
  novo: "Novo",
  em_conversa: "Em conversa",
  negociando: "Negociando",
  virou_revendedora: "Virou revendedora",
  nao_seguiu: "Não seguiu",
} as const;
export type Status = keyof typeof STATUS;

export function siteUrl() {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function linkUnidade(slug: string) {
  return siteUrl() + "/revenda/" + slug;
}

/** Endereço público do site oficial (Kit Reset), sem barra no fim. */
export function kitUrl() {
  return (process.env.KIT_URL || siteUrl() + "/kit").replace(/\/+$/, "");
}

export function linkKit(slug: string) {
  return kitUrl() + "/" + slug;
}

export { ehHostDoKit } from "./hosts";
