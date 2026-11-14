import { sql } from "./db";

export function texto(v: unknown, max: number) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function lerCorpo(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const t = await req.text();
    if (t.length > 10_000) return null;
    const o = JSON.parse(t);
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
}

export async function idDaUnidade(slug: unknown): Promise<number | null> {
  if (typeof slug !== "string" || !slug) return null;
  const [u] = await sql<{ id: number }[]>`select id from unidades where slug = ${slug.slice(0, 80)}`;
  return u?.id ?? null;
}

export const ok = () => new Response(null, { status: 204 });
export const ruim = () => new Response(null, { status: 400 });
