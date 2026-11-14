import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { linkKit, linkUnidade, sql, type Unidade } from "@/lib/db";
import { criarUnidade } from "../../acoes";
import Copiar from "../../Copiar";
import Mensagem from "../../Mensagem";
import CamposUnidade from "./CamposUnidade";

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Unidades({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const u = await exigirLogin();
  const sp = await searchParams;

  // Gerente vai direto para a página da própria unidade.
  if (u.papel !== "admin") {
    if (u.unidade_id) redirect(`/admin/unidades/${u.unidade_id}`);
    return <p className="aviso">Seu acesso ainda não está ligado a nenhuma unidade.</p>;
  }

  const unidades = await sql<Unidade[]>`select * from unidades order by (ativo or kit_ativo) desc, nome`;

  return (
    <>
      <header className="cabecalho">
        <div>
          <h1>Unidades e links</h1>
          <p className="sub">Cada unidade gera a página de revenda e a página do Kit Reset, com o WhatsApp e o Pixel dela.</p>
        </div>
      </header>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <section className="cartao">
        <h2>Unidades</h2>
        {unidades.length === 0 ? (
          <p className="vazio">Nenhuma unidade ainda. Crie a primeira abaixo.</p>
        ) : (
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Página de revenda</th>
                  <th>Página do Kit Reset</th>
                  <th>
                    <span className="oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {unidades.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.nome}</b>
                      <div className="miudo">{x.whatsapp}</div>
                    </td>
                    <td style={{ minWidth: 260 }}>
                      {x.ativo ? <Copiar texto={linkUnidade(x.slug)} /> : <span className="selo selo--inativo">desligada</span>}
                    </td>
                    <td style={{ minWidth: 260 }}>
                      {x.kit_ativo ? <Copiar texto={linkKit(x.slug)} /> : <span className="selo selo--inativo">desligada</span>}
                    </td>
                    <td>
                      <Link className="btn btn--p btn--claro" href={`/admin/unidades/${x.id}`}>
                        Editar e links de anúncio
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cartao">
        <h2>Nova unidade</h2>
        <form action={criarUnidade} className="form-unidade">
          <CamposUnidade />
          <div>
            <button className="btn" type="submit">
              Criar unidade e páginas
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
