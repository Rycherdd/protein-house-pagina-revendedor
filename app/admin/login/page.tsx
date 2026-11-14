import "../admin.css";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import FormLogin from "./FormLogin";

export default async function Login() {
  if (await usuarioAtual()) redirect("/admin");
  return (
    <main className="login">
      <section className="login__marca">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="marca-ph">PH</div>
          <b style={{ fontFamily: "var(--titulo)", fontWeight: 800, fontSize: 19 }}>Protein House</b>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h1>
            Cada interessada
            <br />
            <em>no lugar certo.</em>
          </h1>
          <p>Acompanhe quem quer revender o Reset, marque retornos e veja quais anúncios trazem mais revendedoras.</p>
        </div>
        <span style={{ fontSize: 13.5, color: "#B9CBBF" }}>Painel interno · acesso só para a equipe</span>
      </section>
      <section className="login__form">
        <FormLogin />
      </section>
    </main>
  );
}
