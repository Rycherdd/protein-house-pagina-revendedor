import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { alternarUsuario, criarUsuario, trocarSenha } from "../../acoes";
import Mensagem from "../../Mensagem";

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

type Linha = {
  id: number;
  nome: string;
  email: string;
  papel: "admin" | "gerente";
  ativo: boolean;
  unidade_nome: string | null;
};

export default async function Usuarios({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const eu = await exigirAdmin();
  const sp = await searchParams;
  const usuarios = await sql<Linha[]>`
    select u.id, u.nome, u.email, u.papel, u.ativo, un.nome as unidade_nome
    from usuarios u left join unidades un on un.id = u.unidade_id
    order by u.ativo desc, u.papel, u.nome`;
  const unidades = await sql<{ id: number; nome: string }[]>`select id, nome from unidades order by nome`;

  return (
    <>
      <h1>Acessos</h1>
      <p className="sub">Gerentes veem só os interessados e o link da própria unidade. Admins veem tudo.</p>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <section className="cartao">
        <h2>Novo acesso</h2>
        {unidades.length === 0 && <p className="aviso">Crie uma unidade antes de cadastrar gerentes.</p>}
        <form action={criarUsuario} className="linha">
          <label className="campo">
            Nome
            <input name="nome" required />
          </label>
          <label className="campo">
            E-mail
            <input name="email" type="email" required />
          </label>
          <label className="campo">
            Senha inicial
            <input name="senha" type="text" minLength={8} required autoComplete="new-password" />
          </label>
          <label className="campo">
            Tipo
            <select name="papel" defaultValue="gerente">
              <option value="gerente">Gerente de unidade</option>
              <option value="admin">Admin (vê tudo)</option>
            </select>
          </label>
          <label className="campo">
            Unidade (gerente)
            <select name="unidade_id" defaultValue="">
              <option value="">—</option>
              {unidades.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
          <button className="btn" type="submit">
            Criar acesso
          </button>
        </form>
      </section>

      <section className="cartao">
        <h2>Quem tem acesso</h2>
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Pessoa</th>
                <th>Tipo</th>
                <th>Situação</th>
                <th>Nova senha</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.nome}</b>
                    <div className="miudo">{x.email}</div>
                  </td>
                  <td>{x.papel === "admin" ? "Admin" : `Gerente · ${x.unidade_nome ?? "sem unidade"}`}</td>
                  <td>{x.ativo ? "Ativo" : <span className="selo selo--inativo">desativado</span>}</td>
                  <td>
                    <form action={trocarSenha} style={{ display: "flex", gap: 6 }}>
                      <input type="hidden" name="id" value={x.id} />
                      <input
                        name="senha"
                        type="text"
                        minLength={8}
                        placeholder="mín. 8 caracteres"
                        aria-label={`Nova senha para ${x.nome}`}
                        autoComplete="new-password"
                        required
                      />
                      <button className="btn btn--p btn--claro" type="submit">
                        Trocar
                      </button>
                    </form>
                  </td>
                  <td>
                    {x.id !== eu.id && (
                      <form action={alternarUsuario}>
                        <input type="hidden" name="id" value={x.id} />
                        <button className="btn btn--p btn--claro" type="submit">
                          {x.ativo ? "Desativar" : "Reativar"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
