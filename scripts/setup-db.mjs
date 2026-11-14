// Cria as tabelas e o primeiro admin. Pode rodar de novo: não apaga nada.
//
// Uso:
//   DATABASE_URL=... ADMIN_EMAIL=... ADMIN_SENHA=... npm run db:setup
//   railway run -s Postgres node scripts/setup-db.mjs --email voce@email.com   (pergunta a senha)
import { readFileSync } from "node:fs";
import readline from "node:readline";
import postgres from "postgres";
import bcrypt from "bcryptjs";

// Fora da Railway só a URL pública funciona.
const url = process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL;
if (!url) { console.error("Falta DATABASE_URL."); process.exit(1); }

const arg = (nome) => {
  const i = process.argv.indexOf("--" + nome);
  return i > -1 ? process.argv[i + 1] : undefined;
};

function perguntarSenha(texto) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let mostrando = true;
    rl._writeToOutput = (s) => { if (mostrando) rl.output.write(s); };
    rl.question(texto, (resposta) => { rl.close(); process.stdout.write("\n"); resolve(resposta); });
    mostrando = false; // a partir daqui, o que for digitado não aparece na tela
  });
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { ssl: local ? false : "require", max: 1, onnotice: () => {} });

try {
  await sql.unsafe(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Tabelas prontas.");

  const email = (arg("email") || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  let senha = process.env.ADMIN_SENHA || "";
  if (email && !senha && process.stdin.isTTY) {
    senha = await perguntarSenha(`Crie a senha do painel para ${email} (mín. 8 caracteres, não aparece na tela): `);
    const confirma = await perguntarSenha("Digite a senha de novo: ");
    if (senha !== confirma) throw new Error("As senhas não conferem. Rode de novo.");
  }
  if (email && senha) {
    if (senha.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
    const hash = await bcrypt.hash(senha, 10);
    await sql`
      insert into usuarios (nome, email, senha_hash, papel)
      values ('Admin', ${email}, ${hash}, 'admin')
      on conflict (email) do update set senha_hash = excluded.senha_hash, papel = 'admin', ativo = true`;
    console.log("Admin pronto: " + email);
  } else {
    console.log("Nenhum admin criado (informe --email ou ADMIN_EMAIL).");
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
