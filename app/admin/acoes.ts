"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { COOKIE_UNIDADE, criarSessao, encerrarSessao, escopoUnidade, exigirAdmin, exigirLogin } from "@/lib/auth";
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

/* ---------- Unidade escolhida no menu (admin) ---------- */

export async function trocarUnidade(f: FormData) {
  const u = await exigirLogin();
  const v = t(f, "unidade", 20);
  const voltar = t(f, "voltar", 300);
  if (u.papel === "admin") {
    const valor = v === "geral" || /^\d+$/.test(v) ? v : "";
    (await cookies()).set(COOKIE_UNIDADE, valor, { httpOnly: true, sameSite: "lax", path: "/admin", maxAge: 60 * 60 * 24 * 180 });
  }
  revalidatePath("/admin", "layout");
  redirect(voltar.startsWith("/admin") ? voltar : "/admin");
}

/* ---------- Interessados (CRM) ---------- */

async function leadPermitido(id: number) {
  const u = await exigirLogin();
  const escopo = escopoUnidade(u);
  const [l] = await sql<{ id: number; status: Status; unidade_id: number | null; responsavel_id: number | null; proximo_contato: string | null }[]>`
    select id, status, unidade_id, responsavel_id, to_char(proximo_contato, 'YYYY-MM-DD') as proximo_contato
    from leads where id = ${id} and (${escopo}::int is null or unidade_id = ${escopo})`;
  return { u, l: l ?? null };
}

async function registrar(leadId: number, usuarioId: number, tipo: string, texto: string) {
  await sql`insert into lead_atividades (lead_id, usuario_id, tipo, texto) values (${leadId}, ${usuarioId}, ${tipo}, ${texto})`;
}

function dataBRCurta(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** Arrastar no quadro. */
export async function moverLead(id: number, status: string) {
  if (!(status in STATUS)) return;
  const { u, l } = await leadPermitido(Number(id));
  if (!l || l.status === status) return;
  await sql`update leads set status = ${status}, atualizado_em = now() where id = ${l.id}`;
  await registrar(l.id, u.id, "status", `${STATUS[l.status]} → ${STATUS[status as Status]}`);
  revalidatePath("/admin", "layout");
}

/** Formulário da ficha: etapa, responsável e próximo contato. */
export async function salvarFicha(f: FormData) {
  const id = Number(f.get("id"));
  const { u, l } = await leadPermitido(id);
  const voltar = `/admin/leads/${id}`;
  if (!l) irCom("/admin/leads", "erro", "Interessado não encontrado.");

  const status = t(f, "status") as Status;
  const respId = Number(f.get("responsavel_id")) || null;
  const data = t(f, "proximo_contato", 10);
  const proximo = /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null;
  if (!(status in STATUS)) irCom(voltar, "erro", "Etapa inválida.");

  let respNome: string | null = null;
  if (respId) {
    const [r] = await sql<{ nome: string }[]>`
      select nome from usuarios where id = ${respId} and ativo and (papel = 'admin' or unidade_id = ${l.unidade_id})`;
    if (!r) irCom(voltar, "erro", "Essa pessoa não pode ser responsável por este interessado.");
    respNome = r.nome;
  }

  await sql`
    update leads set status = ${status}, responsavel_id = ${respId}, proximo_contato = ${proximo}::date, atualizado_em = now()
    where id = ${l.id}`;
  if (status !== l.status) await registrar(l.id, u.id, "status", `${STATUS[l.status]} → ${STATUS[status]}`);
  if (respId !== l.responsavel_id) await registrar(l.id, u.id, "responsavel", respNome ? `Responsável: ${respNome}` : "Sem responsável");
  if (proximo !== l.proximo_contato) {
    await registrar(l.id, u.id, "retorno", proximo ? `Próximo contato: ${dataBRCurta(proximo)}` : "Próximo contato removido");
  }
  revalidatePath("/admin", "layout");
  irCom(voltar, "ok", "Salvo.");
}

export async function adicionarNota(f: FormData) {
  const id = Number(f.get("id"));
  const texto = t(f, "texto", 4000);
  const { u, l } = await leadPermitido(id);
  if (!l) irCom("/admin/leads", "erro", "Interessado não encontrado.");
  if (!texto) irCom(`/admin/leads/${id}`, "erro", "Escreva a anotação antes de salvar.");
  await registrar(l.id, u.id, "nota", texto);
  await sql`update leads set atualizado_em = now() where id = ${l.id}`;
  revalidatePath(`/admin/leads/${id}`);
  redirect(`/admin/leads/${id}`);
}

/** Botão "Avançar para …" da ficha. */
export async function avancarEtapa(f: FormData) {
  const id = Number(f.get("id"));
  const para = t(f, "para");
  const { u, l } = await leadPermitido(id);
  if (!l) irCom("/admin/leads", "erro", "Interessado não encontrado.");
  if (!(para in STATUS) || para === l.status) redirect(`/admin/leads/${id}`);
  await sql`update leads set status = ${para}, atualizado_em = now() where id = ${l.id}`;
  await registrar(l.id, u.id, "status", `${STATUS[l.status]} → ${STATUS[para as Status]}`);
  revalidatePath("/admin", "layout");
  redirect(`/admin/leads/${id}`);
}

/** Chamado quando alguém da equipe abre a conversa no WhatsApp pela ficha. */
export async function registrarWhatsapp(id: number) {
  const { u, l } = await leadPermitido(Number(id));
  if (!l) return;
  await registrar(l.id, u.id, "whatsapp", "Abriu conversa no WhatsApp");
  await sql`update leads set atualizado_em = now() where id = ${l.id}`;
  revalidatePath(`/admin/leads/${l.id}`);
}

/* ---------- Unidades (só admin) ---------- */

function dadosUnidade(f: FormData) {
  const slug = t(f, "slug", 60).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  const fone = (campo: string) => {
    const n = t(f, campo, 30).replace(/\D/g, "");
    return n.length === 10 || n.length === 11 ? "55" + n : n;
  };
  const whatsapp = fone("whatsapp");
  const preco = Number(t(f, "kit_preco", 12).split(",")[0].replace(/\D/g, ""));
  return {
    slug,
    nome: t(f, "nome", 60),
    cidade: t(f, "cidade", 80),
    whatsapp,
    meta_pixel_id: t(f, "meta_pixel_id", 30).replace(/\D/g, ""),
    ativo: f.get("ativo") === "on",
    // Página do Kit Reset
    kit_ativo: f.get("kit_ativo") === "on",
    kit_whatsapp: fone("kit_whatsapp"),
    kit_mensagem: t(f, "kit_mensagem", 300),
    kit_preco: Number.isFinite(preco) && preco > 0 ? preco : 50,
    kit_area_entrega: t(f, "kit_area_entrega", 120),
    kit_retirada: t(f, "kit_retirada", 120),
    kit_prazo_entrega: t(f, "kit_prazo_entrega", 120),
    instagram: t(f, "instagram", 60).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, ""),
  };
}

function validarUnidade(d: ReturnType<typeof dadosUnidade>) {
  if (!d.slug) return "Preencha o endereço (ex.: canoas).";
  if (!d.nome) return "Preencha o nome da unidade.";
  if (!/^55\d{10,11}$/.test(d.whatsapp)) return "WhatsApp inválido. Use DDD + número, ex.: 51 99999-9999.";
  if (d.kit_whatsapp && !/^55\d{10,11}$/.test(d.kit_whatsapp)) return "WhatsApp de pedidos do Kit inválido. Use DDD + número, ou deixe em branco.";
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
    insert into unidades (slug, nome, cidade, whatsapp, meta_pixel_id, ativo, kit_ativo, kit_whatsapp, kit_mensagem,
      kit_preco, kit_area_entrega, kit_retirada, kit_prazo_entrega, instagram)
    values (${d.slug}, ${d.nome}, ${d.cidade}, ${d.whatsapp}, ${d.meta_pixel_id}, ${d.ativo}, ${d.kit_ativo}, ${d.kit_whatsapp},
      ${d.kit_mensagem}, ${d.kit_preco}, ${d.kit_area_entrega}, ${d.kit_retirada}, ${d.kit_prazo_entrega}, ${d.instagram})
    returning id`;
  revalidatePath("/admin", "layout");
  const paginas = [d.ativo && "revenda", d.kit_ativo && "Kit Reset"].filter(Boolean).join(" e ");
  irCom(`/admin/unidades/${nova.id}`, "ok", paginas ? `Unidade criada. Páginas de ${paginas} no ar.` : "Unidade criada, com as páginas desligadas.");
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
      meta_pixel_id = ${d.meta_pixel_id}, ativo = ${d.ativo}, kit_ativo = ${d.kit_ativo}, kit_whatsapp = ${d.kit_whatsapp},
      kit_mensagem = ${d.kit_mensagem}, kit_preco = ${d.kit_preco}, kit_area_entrega = ${d.kit_area_entrega},
      kit_retirada = ${d.kit_retirada}, kit_prazo_entrega = ${d.kit_prazo_entrega}, instagram = ${d.instagram}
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
