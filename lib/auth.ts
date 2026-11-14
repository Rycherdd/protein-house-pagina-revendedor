import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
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
// cache(): o menu e a página pedem o usuário no mesmo clique, mas o banco é consultado uma vez só.
export const usuarioAtual = cache(async function usuarioAtual(): Promise<Usuario | null> {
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
});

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

/* ---------- Unidade escolhida no menu ---------- */

export const COOKIE_UNIDADE = "ph_unidade";

export type Selecao = {
  id: number | null; // null = todas (ou página geral, se geral = true)
  geral: boolean; // só a página geral (sem unidade)
  valor: string; // "" | "geral" | id, para formulários e filtros
  rotulo: string;
  slug: string | null;
};

/** Gerente: sempre a própria unidade. Admin: a que escolheu no menu (cookie). */
export const selecaoUnidade = cache(async function selecaoUnidade(u: Usuario): Promise<Selecao> {
  if (u.papel !== "admin") {
    return {
      id: u.unidade_id ?? -1,
      geral: false,
      valor: u.unidade_id ? String(u.unidade_id) : "",
      rotulo: u.unidade_nome ?? "Sem unidade",
      slug: u.unidade_slug,
    };
  }
  const v = (await cookies()).get(COOKIE_UNIDADE)?.value ?? "";
  if (v === "geral") return { id: null, geral: true, valor: "geral", rotulo: "Página geral", slug: null };
  const id = Number(v);
  if (id) {
    const [un] = await sql<{ nome: string; slug: string }[]>`select nome, slug from unidades where id = ${id}`;
    if (un) return { id, geral: false, valor: String(id), rotulo: un.nome, slug: un.slug };
  }
  return { id: null, geral: false, valor: "", rotulo: "Todas as unidades", slug: null };
});
