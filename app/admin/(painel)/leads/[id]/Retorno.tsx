"use client";

import { useState } from "react";

function hoje() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function somar(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

function proximaSegunda(iso: string) {
  const d = new Date(iso + "T12:00:00");
  const falta = ((8 - d.getDay()) % 7) || 7;
  return somar(iso, falta);
}

/** Campo "Retornar em" com atalhos: Amanhã, Em 3 dias, Próxima segunda. */
export default function Retorno({ inicial }: { inicial: string }) {
  const [data, setData] = useState(inicial);
  const h = hoje();
  const atalhos = [
    { rotulo: "Amanhã", valor: somar(h, 1) },
    { rotulo: "Em 3 dias", valor: somar(h, 3) },
    { rotulo: "Próx. segunda", valor: proximaSegunda(h) },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label htmlFor="proximo" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--rotulo)" }}>
        Retornar em
      </label>
      <div className="atalhos">
        {atalhos.map((a) => (
          <button key={a.rotulo} type="button" aria-pressed={data === a.valor} onClick={() => setData(a.valor)}>
            {a.rotulo}
          </button>
        ))}
        {data && (
          <button type="button" onClick={() => setData("")}>
            Sem retorno
          </button>
        )}
      </div>
      <input id="proximo" type="date" name="proximo_contato" value={data} onChange={(e) => setData(e.target.value)} />
    </div>
  );
}
