import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { exigirLogin } from "@/lib/auth";
import { linkKit, linkUnidade, sql, type Unidade } from "@/lib/db";
import { salvarUnidade } from "../../../acoes";
import Copiar from "../../../Copiar";
import { Icone } from "../../../Icone";
import Mensagem from "../../../Mensagem";
import CamposUnidade from "../CamposUnidade";
import GeradorLink from "./GeradorLink";

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Parâmetros dinâmicos: o próprio Meta/Google troca pelo nome da campanha e do anúncio.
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
  const admin = u.papel === "admin";
  const paginas = [
    ...(x.ativo ? [{ rotulo: "Página de revenda", base: linkUnidade(x.slug) }] : []),
    ...(x.kit_ativo ? [{ rotulo: "Página do Kit Reset", base: linkKit(x.slug) }] : []),
  ];

  return (
    <>
      {admin && (
        <Link href="/admin/unidades" className="voltar">
          <Icone nome="esquerda" tamanho={16} /> Unidades
        </Link>
      )}
      <header className="cabecalho">
        <div>
          <h1>{x.nome}</h1>
          <p className="sub">
            {paginas.length === 0
              ? "As duas páginas estão desligadas."
              : `${paginas.map((p) => p.rotulo.replace("Página ", "")).join(" e ")} no ar.`}
          </p>
        </div>
      </header>
      <Mensagem ok={um(sp.ok)} erro={um(sp.erro)} />

      {paginas.length > 0 && (
        <div className="duas">
          {paginas.map((p) => (
            <section className="cartao" key={p.base}>
              <div className="cartao__topo">
                <h2>{p.rotulo}</h2>
                <a href={p.base} target="_blank" rel="noopener" style={{ fontWeight: 700, fontSize: 14, textDecoration: "none" }}>
                  Abrir
                </a>
              </div>
              <Copiar texto={p.base} />
            </section>
          ))}
        </div>
      )}

      {paginas.length > 0 && (
        <>
          <section className="cartao">
            <h2>Anúncios no Meta (Instagram e Facebook)</h2>
            <p className="miudo" style={{ marginTop: 0 }}>
              No anúncio, coloque o link da página acima em <b>URL do site</b> e cole isto em <b>Parâmetros de URL</b>. Vale para as duas páginas: o Meta preenche o nome da
              campanha e do anúncio sozinho, e o painel mostra de qual anúncio veio cada visita, clique e interessado.
            </p>
            <Copiar texto={PARAMS_META} />
          </section>

          <section className="cartao">
            <h2>Anúncios no Google</h2>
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
            <GeradorLink paginas={paginas} />
          </section>
        </>
      )}

      {admin && (
        <section className="cartao">
          <h2>Dados da unidade</h2>
          <form action={salvarUnidade} className="form-unidade">
            <input type="hidden" name="id" value={x.id} />
            <CamposUnidade u={x} />
            <div>
              <button className="btn" type="submit">
                Salvar
              </button>
            </div>
          </form>
          <p className="miudo">Atenção: mudar o endereço quebra os links antigos das duas páginas, incluindo os anúncios que já usam eles.</p>
        </section>
      )}
    </>
  );
}
