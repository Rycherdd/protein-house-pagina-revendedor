import type { Unidade } from "@/lib/db";

// Campos do cadastro da unidade, usados em "Nova unidade" e na edição.
export default function CamposUnidade({ u }: { u?: Unidade }) {
  const novo = !u;
  return (
    <>
      <fieldset className="grupo">
        <legend>Unidade</legend>
        <div className="campos">
          <label className="campo">
            Nome (aparece nas páginas)
            <input name="nome" placeholder="Canoas" required defaultValue={u?.nome} />
          </label>
          <label className="campo">
            Endereço
            <input name="slug" placeholder="canoas" required defaultValue={u?.slug} />
          </label>
          <label className="campo">
            Cidade (títulos das páginas)
            <input name="cidade" placeholder="Canoas" defaultValue={u?.cidade} />
          </label>
          <label className="campo">
            WhatsApp da unidade
            <input name="whatsapp" placeholder="51 99999-9999" required inputMode="tel" defaultValue={u?.whatsapp} />
          </label>
          <label className="campo">
            Pixel do Meta (opcional)
            <input name="meta_pixel_id" placeholder="1234567890" inputMode="numeric" defaultValue={u?.meta_pixel_id} />
          </label>
          <label className="campo">
            Instagram (opcional)
            <input name="instagram" placeholder="proteinhouse.canoas" defaultValue={u?.instagram} />
          </label>
        </div>
      </fieldset>

      <fieldset className="grupo">
        <legend>Páginas no ar</legend>
        <label className="marcar">
          <input type="checkbox" name="ativo" defaultChecked={novo || u.ativo} />
          <span>
            <b>Página de revenda</b>
            <span className="miudo">Para quem quer revender o Reset</span>
          </span>
        </label>
        <label className="marcar">
          <input type="checkbox" name="kit_ativo" defaultChecked={novo || u.kit_ativo} />
          <span>
            <b>Página do Kit Reset</b>
            <span className="miudo">Para quem quer comprar o kit (site oficial)</span>
          </span>
        </label>
      </fieldset>

      <fieldset className="grupo">
        <legend>Dados do Kit Reset</legend>
        <div className="campos">
          <label className="campo">
            Preço do kit (R$)
            <input name="kit_preco" inputMode="numeric" placeholder="50" defaultValue={u?.kit_preco ?? 50} />
          </label>
          <label className="campo">
            WhatsApp de pedidos (opcional)
            <input name="kit_whatsapp" inputMode="tel" placeholder="em branco = o da unidade" defaultValue={u?.kit_whatsapp} />
          </label>
          <label className="campo">
            Área de entrega
            <input name="kit_area_entrega" placeholder="Canoas e região" defaultValue={u?.kit_area_entrega} />
          </label>
          <label className="campo">
            Retirada
            <input name="kit_retirada" placeholder="combinada pelo WhatsApp" defaultValue={u?.kit_retirada} />
          </label>
          <label className="campo">
            Prazo de entrega
            <input name="kit_prazo_entrega" placeholder="combinado na hora do pedido" defaultValue={u?.kit_prazo_entrega} />
          </label>
          <label className="campo campo--largo">
            Mensagem que chega no WhatsApp (opcional)
            <input name="kit_mensagem" placeholder="Oi! Vim pelo site e quero garantir o meu Kit Reset 🌿" defaultValue={u?.kit_mensagem} />
          </label>
        </div>
        <p className="miudo" style={{ margin: "10px 0 0" }}>
          Campos em branco usam o texto padrão mostrado em cinza.
        </p>
      </fieldset>
    </>
  );
}
