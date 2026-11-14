import "../admin.css";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import FormLogin from "./FormLogin";

export default async function Login() {
  if (await usuarioAtual()) redirect("/admin");
  return (
    <main className="login">
      <FormLogin />
    </main>
  );
}
