import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediCopilot | Prontuário eletrônico com IA para médicos" },
      { name: "description", content: "Prontuário eletrônico com copiloto de consulta por IA, agenda, receitas com assinatura digital ICP-Brasil e atendimento pelo WhatsApp para médicos e clínicas." },
      { property: "og:title", content: "MediCopilot | Prontuário eletrônico com IA para médicos" },
      { property: "og:description", content: "Prontuário eletrônico com copiloto de consulta por IA, agenda, receitas com assinatura digital ICP-Brasil e atendimento pelo WhatsApp para médicos e clínicas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    // Mantém ?code= / #access_token= do link de confirmação de e-mail, senão o
    // app abre deslogado e a conta nova não passa pela tela de planos.
    window.location.replace(`/medicopilot.html${window.location.search}${window.location.hash}`);
  }, []);

  return null;
}
