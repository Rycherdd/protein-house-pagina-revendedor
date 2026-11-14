import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { linkUnidade, siteUrl, sql, type Unidade } from "@/lib/db";
import { criarUnidade } from "../../acoes";
import Copiar from "../../Copiar";
import Mensagem from "../../Mensagem";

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

  const unidades = await sql<Unidade[]>`select * from unidades order by ativo desc, nome`;

  return (
    <>
      <h1>Unidades e links</h1>
      <p className="sub">
        Cada unidade ganha o próprio endereço, com o WhatsApp e o Pixel dela. Use esse link nos anúncios da unidade.
      </p>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <section className="cartao">
        <h2>Nova unidade</h2>
        <form action={criarUnidade} className="linha">
          <label className="campo">
            Nome (aparece na página)
            <input name="nome" placeholder="Canoas" required />
          </label>
          <label className="campo">
            Endereço
            <input name="slug" placeholder="canoas" required pattern="[A-Za-z0-9\- ]+" />
          </label>
          <label className="campo">
            Cidade (título da página)
            <input name="cidade" placeholder="Canoas" />
          </label>
          <label className="campo">
            WhatsApp da unidade
            <input name="whatsapp" placeholder="51 99999-9999" required inputMode="tel" />
          </label>
          <label className="campo">
            Pixel do Meta (opcional)
            <input name="meta_pixel_id" placeholder="1234567890" inputMode="numeric" />
          </label>
          <button className="btn" type="submit">
            Criar unidade
          </button>
        </form>
        <p className="miudo">
          O endereço vira {siteUrl()}/revenda/<b>canoas</b>. Use só letras minúsculas, números e hífen.
        </p>
      </section>

      <section className="cartao">
        <h2>Unidades</h2>
        {unidades.length === 0 ? (
          <p className="vazio">Nenhuma unidade ainda. Crie a primeira acima.</p>
        ) : (
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Link da página</th>
                  <th>WhatsApp</th>
                  <th>Pixel</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {unidades.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.nome}</b> {!x.ativo && <span className="selo selo--inativo">inativa</span>}
                    </td>
                    <td style={{ minWidth: 280 }}>
                      <Copiar texto={linkUnidade(x.slug)} />
                    </td>
                    <td>{x.whatsapp}</td>
                    <td>{x.meta_pixel_id || <span className="miudo">—</span>}</td>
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
    </>
  );
}
