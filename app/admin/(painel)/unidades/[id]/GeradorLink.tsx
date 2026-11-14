"use client";

import { useState } from "react";
import Copiar from "../../../Copiar";

const ORIGENS = ["instagram", "facebook", "whatsapp", "google", "tiktok", "qrcode", "indicacao"];

function limpar(t: string) {
  return t.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-");
}

export default function GeradorLink({ paginas }: { paginas: { rotulo: string; base: string }[] }) {
  const [pagina, setPagina] = useState(0);
  const [origem, setOrigem] = useState("instagram");
  const [campanha, setCampanha] = useState("");
  const [conteudo, setConteudo] = useState("");

  const p = new URLSearchParams();
  if (origem) p.set("utm_source", limpar(origem));
  if (campanha) p.set("utm_campaign", limpar(campanha));
  if (conteudo) p.set("utm_content", limpar(conteudo));
  const base = paginas.at(pagina)?.base ?? "";
  const link = base + (p.toString() ? "?" + p.toString() : "");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="linha" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
        {paginas.length > 1 && (
          <label className="campo">
            Página
            <select value={pagina} onChange={(e) => setPagina(Number(e.target.value))}>
              {paginas.map((x, i) => (
                <option key={x.base} value={i}>
                  {x.rotulo}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="campo">
          Origem
          <input list="origens" value={origem} onChange={(e) => setOrigem(e.target.value)} />
          <datalist id="origens">
            {ORIGENS.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </label>
        <label className="campo">
          Campanha
          <input value={campanha} onChange={(e) => setCampanha(e.target.value)} placeholder="ex.: novembro" />
        </label>
        <label className="campo">
          Detalhe
          <input value={conteudo} onChange={(e) => setConteudo(e.target.value)} placeholder="ex.: bio, stories-1" />
        </label>
      </div>
      <Copiar texto={link} />
    </div>
  );
}
