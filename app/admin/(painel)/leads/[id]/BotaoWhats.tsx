"use client";

import { useRouter } from "next/navigation";
import { registrarWhatsapp } from "../../../acoes";
import { Icone } from "../../../Icone";

export default function BotaoWhats({ id, link }: { id: number; link: string }) {
  const router = useRouter();
  return (
    <a
      className="btn btn--whats btn--grande"
      href={link}
      target="_blank"
      rel="noopener"
      onClick={() => {
        // O link abre normalmente; o registro no histórico vai em paralelo.
        registrarWhatsapp(id).then(() => router.refresh()).catch(() => {});
      }}
    >
      <Icone nome="whats" />
      Chamar no WhatsApp
    </a>
  );
}
