"use client";

import { useActionState } from "react";
import { entrar } from "../acoes";

export default function FormLogin() {
  const [erro, acao, enviando] = useActionState(entrar, null);
  return (
    <form action={acao}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h2 style={{ fontSize: 28 }}>Entrar</h2>
        <p className="sub" style={{ margin: 0 }}>
          Use o e-mail cadastrado pelo administrador.
        </p>
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <label className="campo">
        E-mail
        <input name="email" type="email" autoComplete="username" placeholder="voce@email.com" required />
      </label>
      <label className="campo">
        Senha
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      <button className="btn btn--grande" type="submit" disabled={enviando} style={{ fontSize: 16 }}>
        {enviando ? "Entrando…" : "Entrar no painel"}
      </button>
      <p className="miudo" style={{ margin: 0 }}>
        Esqueceu a senha? Peça para o administrador trocar em Acessos.
      </p>
    </form>
  );
}
