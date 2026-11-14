import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { linkUnidade, sql, type Unidade } from "@/lib/db";
import { salvarUnidade } from "../../../acoes";
import Copiar from "../../../Copiar";
import Mensagem from "../../../Mensagem";
import GeradorLink from "./GeradorLink";

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Parâmetros dinâmicos do Meta Ads: o próprio Meta troca pelo nome da campanha e do anúncio.
const PARAMS_META =
  "utm_source=facebook&utm_medium=pago&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{placement}}";
const PARAMS_GOOGLE = "utm_source=google&utm_medium=pago&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}";

export default async function EditarUnidade({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const u = await exigirLogin();
  const id = Number((await params).id);
  const sp = await searchParams;
  if (u.papel !== "admin" && u.unidade_id !== id) redirect("/admin");

  const [x] = await sql<Unidade[]>`select * from unidades where id = ${id}`;
  if (!x) notFound();
  const link = linkUnidade(x.slug);
  const admin = u.papel === "admin";

  return (
    <>
      {admin && (
        <p className="miudo">
          <Link href="/admin/unidades">← Unidades</Link>
        </p>
      )}
      <h1>{x.nome}</h1>
      <p className="sub">
        {x.ativo ? "Página no ar." : "Unidade inativa: o link leva para a página geral."}{" "}
        <a href={link} target="_blank" rel="noopener">
          Abrir a página
        </a>
      </p>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      <section className="cartao">
        <h2>Link da página</h2>
        <Copiar texto={link} />
      </section>

      <section className="cartao">
        <h2>Para anúncios no Meta (Instagram e Facebook)</h2>
        <p className="miudo" style={{ marginTop: 0 }}>
          No anúncio, coloque o link acima em <b>URL do site</b> e cole isto em <b>Parâmetros de URL</b>. O Meta preenche
          o nome da campanha e do anúncio sozinho, e o painel mostra de qual anúncio veio cada interessado.
        </p>
        <Copiar texto={PARAMS_META} />
      </section>

      <section className="cartao">
        <h2>Para anúncios no Google</h2>
        <p className="miudo" style={{ marginTop: 0 }}>
          Cole em <b>Sufixo do URL final</b> da campanha.
        </p>
        <Copiar texto={PARAMS_GOOGLE} />
      </section>

      <section className="cartao">
        <h2>Montar um link específico</h2>
        <p className="miudo" style={{ marginTop: 0 }}>
          Para bio do Instagram, status do WhatsApp, panfleto com QR Code, parceria etc.
        </p>
        <GeradorLink base={link} />
      </section>

      {admin && (
        <section className="cartao">
          <h2>Dados da unidade</h2>
          <form action={salvarUnidade} className="linha">
            <input type="hidden" name="id" value={x.id} />
            <label className="campo">
              Nome (aparece na página)
              <input name="nome" defaultValue={x.nome} required />
            </label>
            <label className="campo">
              Endereço
              <input name="slug" defaultValue={x.slug} required />
            </label>
            <label className="campo">
              Cidade (título da página)
              <input name="cidade" defaultValue={x.cidade} />
            </label>
            <label className="campo">
              WhatsApp
              <input name="whatsapp" defaultValue={x.whatsapp} required inputMode="tel" />
            </label>
            <label className="campo">
              Pixel do Meta
              <input name="meta_pixel_id" defaultValue={x.meta_pixel_id} inputMode="numeric" />
            </label>
            <label className="campo" style={{ alignSelf: "center", display: "flex", gap: 6 }}>
              <input type="checkbox" name="ativo" defaultChecked={x.ativo} /> Página no ar
            </label>
            <button className="btn" type="submit">
              Salvar
            </button>
          </form>
          <p className="miudo">
            Atenção: mudar o endereço quebra o link antigo, incluindo os anúncios que já usam ele.
          </p>
        </section>
      )}
    </>
  );
}
