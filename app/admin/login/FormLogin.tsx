"use client";

import { useActionState } from "react";
import { entrar } from "../acoes";

export default function FormLogin() {
  const [erro, acao, enviando] = useActionState(entrar, null);
  return (
    <form action={acao}>
      <div>
        <h1>Painel de revenda</h1>
        <p className="sub" style={{ margin: 0 }}>Protein House</p>
      </div>
      {erro && <p className="erro" role="alert" style={{ margin: 0 }}>{erro}</p>}
      <label className="campo">
        E-mail
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label className="campo">
        Senha
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      <button className="btn" type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
