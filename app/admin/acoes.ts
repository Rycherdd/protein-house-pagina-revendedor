"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { criarSessao, encerrarSessao, escopoUnidade, exigirAdmin, exigirLogin } from "@/lib/auth";
import { sql, STATUS, type Status } from "@/lib/db";

const t = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

function irCom(caminho: string, chave: "ok" | "erro", msg: string): never {
  const sep = caminho.includes("?") ? "&" : "?";
  redirect(caminho + sep + chave + "=" + encodeURIComponent(msg));
}

/* ---------- Login ---------- */

export async function entrar(_estado: string | null, f: FormData): Promise<string | null> {
  const email = t(f, "email").toLowerCase();
  const senha = String(f.get("senha") ?? "");
  const [u] = await sql<{ id: number; senha_hash: string }[]>`
    select id, senha_hash from usuarios where email = ${email} and ativo`;
  // Compara mesmo sem usuário, para não revelar quais e-mails existem pelo tempo de resposta.
  const hash = u?.senha_hash ?? "$2b$10$1v3Htr6N8r5oY1Stl0pRqOmWwgovOtgxEMYtc0m9yvmr7IcM4V0sy";
  const certo = await bcrypt.compare(senha, hash);
  if (!u || !certo) return "E-mail ou senha incorretos.";
  await criarSessao(u.id);
  redirect("/admin");
}

export async function sair() {
  await encerrarSessao();
  redirect("/admin/login");
}

/* ---------- Leads ---------- */

export async function atualizarLead(f: FormData) {
  const u = await exigirLogin();
  const id = Number(f.get("id"));
  const status = t(f, "status") as Status;
  const observacao = t(f, "observacao", 2000);
  const voltar = t(f, "voltar", 500) || "/admin/leads";
  if (!id || !(status in STATUS)) irCom(voltar, "erro", "Dados inválidos.");
  const escopo = escopoUnidade(u);
  await sql`
    update leads set status = ${status}, observacao = ${observacao}
    where id = ${id} and (${escopo}::int is null or unidade_id = ${escopo})`;
  revalidatePath("/admin");
  redirect(voltar);
}

/* ---------- Unidades (só admin) ---------- */

function dadosUnidade(f: FormData) {
  const slug = t(f, "slug", 60).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  let whatsapp = t(f, "whatsapp", 30).replace(/\D/g, "");
  if (whatsapp.length === 10 || whatsapp.length === 11) whatsapp = "55" + whatsapp;
  return {
    slug,
    nome: t(f, "nome", 60),
    cidade: t(f, "cidade", 80),
    whatsapp,
    meta_pixel_id: t(f, "meta_pixel_id", 30).replace(/\D/g, ""),
    ativo: f.get("ativo") === "on",
  };
}

function validarUnidade(d: ReturnType<typeof dadosUnidade>) {
  if (!d.slug) return "Preencha o endereço (ex.: canoas).";
  if (!d.nome) return "Preencha o nome da unidade.";
  if (!/^55\d{10,11}$/.test(d.whatsapp)) return "WhatsApp inválido. Use DDD + número, ex.: 51 99999-9999.";
  return null;
}

export async function criarUnidade(f: FormData) {
  await exigirAdmin();
  const d = dadosUnidade(f);
  const erro = validarUnidade(d);
  if (erro) irCom("/admin/unidades", "erro", erro);
  const [existe] = await sql`select 1 from unidades where slug = ${d.slug}`;
  if (existe) irCom("/admin/unidades", "erro", `Já existe uma unidade com o endereço "${d.slug}".`);
  const [nova] = await sql<{ id: number }[]>`
    insert into unidades (slug, nome, cidade, whatsapp, meta_pixel_id, ativo)
    values (${d.slug}, ${d.nome}, ${d.cidade}, ${d.whatsapp}, ${d.meta_pixel_id}, true)
    returning id`;
  revalidatePath("/admin", "layout");
  irCom(`/admin/unidades/${nova.id}`, "ok", "Unidade criada. O link já está no ar.");
}

export async function salvarUnidade(f: FormData) {
  await exigirAdmin();
  const id = Number(f.get("id"));
  const d = dadosUnidade(f);
  const erro = validarUnidade(d);
  if (erro) irCom(`/admin/unidades/${id}`, "erro", erro);
  const [outra] = await sql`select 1 from unidades where slug = ${d.slug} and id <> ${id}`;
  if (outra) irCom(`/admin/unidades/${id}`, "erro", `O endereço "${d.slug}" já é de outra unidade.`);
  await sql`
    update unidades set slug = ${d.slug}, nome = ${d.nome}, cidade = ${d.cidade}, whatsapp = ${d.whatsapp},
      meta_pixel_id = ${d.meta_pixel_id}, ativo = ${d.ativo}
    where id = ${id}`;
  revalidatePath("/admin", "layout");
  irCom(`/admin/unidades/${id}`, "ok", "Alterações salvas.");
}

/* ---------- Usuários (só admin) ---------- */

export async function criarUsuario(f: FormData) {
  await exigirAdmin();
  const nome = t(f, "nome", 80);
  const email = t(f, "email", 120).toLowerCase();
  const senha = String(f.get("senha") ?? "");
  const papel = t(f, "papel") === "admin" ? "admin" : "gerente";
  const unidadeId = Number(f.get("unidade_id")) || null;
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) irCom("/admin/usuarios", "erro", "Preencha nome e um e-mail válido.");
  if (senha.length < 8) irCom("/admin/usuarios", "erro", "A senha precisa ter pelo menos 8 caracteres.");
  if (papel === "gerente" && !unidadeId) irCom("/admin/usuarios", "erro", "Escolha a unidade do gerente.");
  const [existe] = await sql`select 1 from usuarios where email = ${email}`;
  if (existe) irCom("/admin/usuarios", "erro", "Já existe um usuário com esse e-mail.");
  await sql`
    insert into usuarios (nome, email, senha_hash, papel, unidade_id)
    values (${nome}, ${email}, ${await bcrypt.hash(senha, 10)}, ${papel}, ${papel === "gerente" ? unidadeId : null})`;
  revalidatePath("/admin/usuarios");
  irCom("/admin/usuarios", "ok", `Acesso criado para ${email}. Passe a senha para a pessoa por um canal seguro.`);
}

export async function alternarUsuario(f: FormData) {
  const eu = await exigirAdmin();
  const id = Number(f.get("id"));
  if (id === eu.id) irCom("/admin/usuarios", "erro", "Você não pode desativar o seu próprio acesso.");
  await sql`update usuarios set ativo = not ativo where id = ${id}`;
  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

export async function trocarSenha(f: FormData) {
  await exigirAdmin();
  const id = Number(f.get("id"));
  const senha = String(f.get("senha") ?? "");
  if (senha.length < 8) irCom("/admin/usuarios", "erro", "A nova senha precisa ter pelo menos 8 caracteres.");
  await sql`update usuarios set senha_hash = ${await bcrypt.hash(senha, 10)} where id = ${id}`;
  irCom("/admin/usuarios", "ok", "Senha alterada.");
}
