export const PERIODOS = [
  { dias: 7, rotulo: "7 dias" },
  { dias: 30, rotulo: "30 dias" },
  { dias: 90, rotulo: "90 dias" },
  { dias: 0, rotulo: "Tudo" },
];

export function lerPeriodo(v: string | string[] | undefined, padrao = 30) {
  const bruto = Array.isArray(v) ? v[0] : v;
  if (bruto === undefined || bruto === "") return padrao;
  const n = Number(bruto);
  return PERIODOS.some((p) => p.dias === n) ? n : padrao;
}
