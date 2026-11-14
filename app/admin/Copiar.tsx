"use client";

import { useState } from "react";

export default function Copiar({ texto }: { texto: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <div className="link-copia">
      <code>{texto}</code>
      <button
        type="button"
        className="btn btn--p btn--claro"
        onClick={async () => {
          try { await navigator.clipboard.writeText(texto); setFeito(true); setTimeout(() => setFeito(false), 1500); } catch {}
        }}
      >
        {feito ? "Copiado!" : "Copiar"}
      </button>
    </div>
  );
}
