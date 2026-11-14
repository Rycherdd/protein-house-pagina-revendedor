import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "./db";

export const COOKIE = "ph_sessao";
const DURACAO = 60 * 60 * 24 * 7; // 7 dias

function chave() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 20) throw new Error("AUTH_SECRET ausente ou curto demais (mínimo 20 caracteres).");
  return new TextEncoder().encode(s);
}

export async function criarSessao(usuarioId: number) {
  const token = await new SignJWT({ uid: usuarioId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(DURACAO + "s")
    .sign(chave());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

export type Usuario = {
  id: number;
  nome: string;
  email: string;
  papel: "admin" | "gerente";
  unidade_id: number | null;
  unidade_nome: string | null;
  unidade_slug: string | null;
};

/** Usuário logado, conferido no banco (se foi desativado, perde o acesso na hora). */
export async function usuarioAtual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave());
    const uid = Number(payload.uid);
    if (!uid) return null;
    const [u] = await sql<Usuario[]>`
      select u.id, u.nome, u.email, u.papel, u.unidade_id, un.nome as unidade_nome, un.slug as unidade_slug
      from usuarios u left join unidades un on un.id = u.unidade_id
      where u.id = ${uid} and u.ativo`;
    return u ?? null;
  } catch {
    return null;
  }
}

export async function exigirLogin() {
  const u = await usuarioAtual();
  if (!u) redirect("/admin/login");
  return u;
}

export async function exigirAdmin() {
  const u = await exigirLogin();
  if (u.papel !== "admin") redirect("/admin");
  return u;
}

/** Filtro de unidade: admin vê tudo (null), gerente só a própria. Gerente sem unidade não vê nada (-1). */
export function escopoUnidade(u: Usuario): number | null {
  if (u.papel === "admin") return null;
  return u.unidade_id ?? -1;
}
