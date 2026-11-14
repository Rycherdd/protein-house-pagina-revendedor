// Sem dependências: também roda no middleware.

/** Domínios que abrem o site do Kit Reset na raiz (ex.: proteinhouseoficial.com.br). Lista em KIT_HOSTS. */
export function ehHostDoKit(host: string | null) {
  const lista = (process.env.KIT_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return !!host && lista.includes(host.toLowerCase().split(":")[0]);
}
