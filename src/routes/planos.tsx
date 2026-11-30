import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ClipboardList,
  FileSignature,
  FileText,
  FlaskConical,
  Info,
  MessageCircle,
  Minus,
  Network,
  Plus,
  Receipt,
  Sparkles,
  Stethoscope,
  UserRound,
  Users,
  Video,
  Workflow,
} from "lucide-react";

import { CampoCupom } from "@/components/contratacao/CampoCupom";
import { ChatSuporte } from "@/components/suporte/ChatSuporte";
import { previaCupomRemoto } from "@/lib/contratacao/api";
import { salvarPedido, type CupomDoPedido } from "@/lib/contratacao/pedido";
import {
  COPILOTO_ATIVO_DESCRICAO,
  COPILOTO_ATIVO_TITULO,
  DESCONTO_ANUAL,
  PRECO_COPILOTO_ATIVO_POR_CONSULTA,
  MAX_MEDICOS,
  MAX_SECRETARIAS,
  PERSONALIZADO,
  PLANOS_BASE,
  PLANO_PADRAO,
  PRECO_MEDICO_ADICIONAL,
  PRECO_SECRETARIA_ADICIONAL,
  TIERS_COPILOTO,
  TIERS_VIDEO,
  TIERS_WHATSAPP,
  TEXTO_TRANSCRICAO,
  WHATSAPP_COMERCIAL,
  configuracaoDoPlano,
  configuracaoIgualAncora,
  descontoPercentualDoPlano,
  formatarPreco,
  opcoesComPersonalizado,
  possuiItemPersonalizado,
  precoALaCarteDoPlano,
  precoAnualEquivalenteMensal,
  precoCopilotoAtivo,
  precoDaConfiguracao,
  type ConfiguracaoPlano,
  type PlanoBase,
  type PlanoBaseId,
} from "@/lib/plans/config";

export const Route = createFileRoute("/planos")({
  ssr: false,
  // `origem=cadastro` chega do app logo depois que a conta é criada: a conta
  // nasce no FREE, então o card dele aparece como o plano atual, já marcado.
  validateSearch: (search: Record<string, unknown>): { origem?: "cadastro" } =>
    search.origem === "cadastro" ? { origem: "cadastro" } : {},
  head: () => ({
    meta: [
      { title: "Planos e preços do MediCopilot | Prontuário com IA para médicos" },
      {
        name: "description",
        content:
          "Planos do MediCopilot para médicos e clínicas: prontuário com IA, copiloto de consulta, receitas assinadas digitalmente e WhatsApp. Escolha um plano ou monte o seu.",
      },
      { property: "og:title", content: "Planos e preços do MediCopilot | Prontuário com IA para médicos" },
      {
        property: "og:description",
        content: "Planos do MediCopilot para médicos e clínicas: prontuário com IA, copiloto de consulta, receitas assinadas digitalmente e WhatsApp. Escolha um plano ou monte o seu.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaginaPlanos,
});

type RecursoItem = {
  icon: React.ComponentType<{ className?: string }>;
  titulo: string;
  descricao: string;
};

type CategoriaRecursos = {
  categoria: string;
  itens: RecursoItem[];
};

// Levantamento a partir do que já existe no produto (módulos em public/*.js,
// public/medicopilot.html e as automações em src/routes/api) — resumido em
// linguagem comercial pra quem nunca usou o sistema.
const RECURSOS: CategoriaRecursos[] = [
  {
    categoria: "Atendimento",
    itens: [
      {
        icon: Calendar,
        titulo: "Agenda",
        descricao: "Agendamento online, lembretes automáticos, encaixes e bloqueios de horário.",
      },
      {
        icon: FileText,
        titulo: "Prontuário eletrônico",
        descricao: "Histórico completo do paciente, evolução clínica e anexos em um só lugar.",
      },
      {
        icon: Bot,
        titulo: "Copiloto de IA",
        descricao: "Sugestões clínicas em tempo real e organização automática do prontuário durante a consulta.",
      },
      {
        icon: Video,
        titulo: "Telemedicina",
        descricao: "Videochamada integrada ao sistema, sem precisar de outro aplicativo.",
      },
    ],
  },
  {
    categoria: "Documentos médicos",
    itens: [
      {
        icon: FileSignature,
        titulo: "Receitas, atestados e encaminhamentos",
        descricao: "Emissão rápida, incluindo receita de controle especial, com assinatura digital válida (ICP-Brasil).",
      },
      {
        icon: ClipboardList,
        titulo: "LME",
        descricao: "Laudo para medicamentos especiais preenchido com apoio de IA, seguindo os protocolos do SUS.",
      },
      {
        icon: FlaskConical,
        titulo: "Solicitação de exames",
        descricao: "Emissão rápida, com sugestão de exames por IA a partir do quadro clínico.",
      },
    ],
  },
  {
    categoria: "Relacionamento com o paciente",
    itens: [
      {
        icon: MessageCircle,
        titulo: "WhatsApp automatizado",
        descricao: "Confirmação de consulta, lembretes e um assistente de IA que resolve dúvidas administrativas do paciente pelo WhatsApp — sem dar orientação clínica, que continua sendo só com o médico.",
      },
      {
        icon: Workflow,
        titulo: "Protocolos assistenciais",
        descricao: "Fluxos clínicos padronizados e personalizáveis, pra sua equipe seguir sempre o mesmo processo.",
      },
      {
        icon: ClipboardList,
        titulo: "Questionários",
        descricao: "Formulários clínicos (pré-consulta, triagem) enviados e respondidos automaticamente.",
      },
      {
        icon: Network,
        titulo: "Mapa familiar",
        descricao: "Genograma visual da família do paciente, montado com apoio de IA.",
      },
    ],
  },
  {
    categoria: "Gestão da clínica",
    itens: [
      {
        icon: BookOpen,
        titulo: "Base de conhecimento própria",
        descricao: "Você alimenta com seus protocolos e a IA passa a usar esse conteúdo nas respostas.",
      },
      {
        icon: Users,
        titulo: "Equipe",
        descricao: "Múltiplos médicos e secretárias, com permissões por perfil.",
      },
      {
        icon: Receipt,
        titulo: "Faturamento",
        descricao: "Cobranças, nota fiscal eletrônica e boletos, tudo integrado ao sistema.",
      },
    ],
  },
];

type Ciclo = "mensal" | "anual";

type SugestaoPlano = {
  alvo: (typeof PLANOS_BASE)[number];
  direcao: "menor" | "maior";
  /** preço do alvo (no ciclo atual) menos o preço atual exibido — positivo = alvo é mais caro. */
  diferenca: number;
  beneficios?: string[];
  aoConfirmar: () => void;
  aoContinuar: () => void;
};

/** O que o plano `alvo` tem de sobra em relação à configuração `atual`, em texto pronto pra lista. */
function listarBeneficiosExtras(atual: ConfiguracaoPlano, alvo: (typeof PLANOS_BASE)[number]): string[] {
  const itens: string[] = [];
  if (alvo.medicos > atual.medicos) {
    const diff = alvo.medicos - atual.medicos;
    itens.push(`+${diff} médico${diff > 1 ? "s" : ""}`);
  }
  if (alvo.secretarias > atual.secretarias) {
    const diff = alvo.secretarias - atual.secretarias;
    itens.push(`+${diff} usuário${diff > 1 ? "s" : ""} de gestão`);
  }
  if (alvo.copilotoAtivo === "incluido" && !atual.copilotoAtivo) {
    itens.push(`${COPILOTO_ATIVO_TITULO} incluído`);
  }
  if (atual.copiloto !== PERSONALIZADO && alvo.copiloto > atual.copiloto) {
    itens.push(`+${(alvo.copiloto - atual.copiloto).toLocaleString("pt-BR")} consultas de Copiloto`);
  }
  if (atual.whatsapp !== PERSONALIZADO && alvo.whatsapp > atual.whatsapp) {
    itens.push(`+${(alvo.whatsapp - atual.whatsapp).toLocaleString("pt-BR")} conversas de WhatsApp`);
  }
  if (atual.video !== PERSONALIZADO) {
    if (atual.video === 0 && alvo.video > 0) {
      itens.push(`Vídeo incluído (${alvo.video.toLocaleString("pt-BR")} min)`);
    } else if (alvo.video > atual.video) {
      itens.push(`+${(alvo.video - atual.video).toLocaleString("pt-BR")} min de vídeo`);
    }
  }
  return itens;
}

/** Plano de entrada, fora de PLANOS_BASE porque não passa por contratação nem tem preço no servidor. */
const ITENS_GRATUITO_INCLUIDOS = ["Receitas", "Atestados"];
const ITENS_GRATUITO_FORA = [
  "Prontuário, agenda e pacientes",
  "Copiloto de IA e transcrição",
  "WhatsApp, vídeo e equipe",
];
const URL_APP = "/medicopilot.html";

function PaginaPlanos() {
  const navigate = useNavigate();
  const { origem } = Route.useSearch();
  const vemDoCadastro = origem === "cadastro";
  const [gratuitoSelecionado, setGratuitoSelecionado] = useState(vemDoCadastro);

  const [ancoraId, setAncoraId] = useState<PlanoBaseId>("pro");
  const [config, setConfig] = useState<ConfiguracaoPlano>(
    configuracaoDoPlano(PLANOS_BASE.find((p) => p.id === "pro") ?? PLANO_PADRAO),
  );
  const [ciclo, setCiclo] = useState<Ciclo>("mensal");
  const [jaEscolheu, setJaEscolheu] = useState(!vemDoCadastro);
  const [rolado, setRolado] = useState(false);
  const [modal, setModal] = useState<SugestaoPlano | null>(null);

  const configuradorRef = useRef<HTMLDivElement>(null);
  const recursosRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function aoRolar() {
      setRolado(window.scrollY > 140);
    }
    aoRolar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => window.removeEventListener("scroll", aoRolar);
  }, []);

  const ancora = PLANOS_BASE.find((p) => p.id === ancoraId) ?? PLANO_PADRAO;
  const ajustado = !configuracaoIgualAncora(config, ancora);
  const precisaCotacao = possuiItemPersonalizado(config);
  const indiceAncora = PLANOS_BASE.findIndex((p) => p.id === ancoraId);
  const planoProximo = indiceAncora >= 0 && indiceAncora < PLANOS_BASE.length - 1 ? PLANOS_BASE[indiceAncora + 1] : null;
  const planoAnterior = indiceAncora > 0 ? PLANOS_BASE[indiceAncora - 1] : null;

  const precoMensal = precoDaConfiguracao(config, ancora);
  const precoExibido = ciclo === "anual" ? precoAnualEquivalenteMensal(precoMensal) : precoMensal;

  // Cupom: conferido no servidor contra o plano montado aqui; ao mudar plano,
  // franquias ou ciclo, é conferido de novo (e sai, com aviso, se não valer mais).
  // Também chega por link: /planos?cupom=PRO20.
  const [cupom, setCupom] = useState<CupomDoPedido | undefined>();
  const [avisoCupom, setAvisoCupom] = useState<string | null>(null);
  const codigoCupom = useRef<string | null>(null);
  useEffect(() => {
    const doLink = new URLSearchParams(window.location.search).get("cupom")?.trim();
    if (doLink) codigoCupom.current = doLink.toUpperCase();
  }, []);
  useEffect(() => {
    const codigo = codigoCupom.current;
    if (!codigo || possuiItemPersonalizado(config)) return;
    let cancelado = false;
    const t = setTimeout(async () => {
      const r = await previaCupomRemoto({ plano: ancoraId, config, ciclo }, codigo);
      if (cancelado) return;
      if ("erro" in r) {
        codigoCupom.current = null;
        setCupom(undefined);
        setAvisoCupom(`O cupom ${codigo} saiu: ${r.erro}`);
      } else {
        setCupom(r.cupom ?? undefined);
      }
    }, 350);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [ancoraId, config, ciclo]);

  function trocarCupom(novo: CupomDoPedido | null) {
    codigoCupom.current = novo?.codigo ?? null;
    setAvisoCupom(null);
    setCupom(novo ?? undefined);
  }

  const cupomValendo = cupom && !possuiItemPersonalizado(config) ? cupom : undefined;
  const precoComCupom =
    cupomValendo && cupomValendo.descontoMensal > 0
      ? ciclo === "anual"
        ? precoAnualEquivalenteMensal(cupomValendo.precoMensalComDesconto)
        : cupomValendo.precoMensalComDesconto
      : null;

  function precoDoPlanoExibido(plano: (typeof PLANOS_BASE)[number]): number {
    return ciclo === "anual" ? precoAnualEquivalenteMensal(plano.precoMensal) : plano.precoMensal;
  }

  function escolherPlanoPronto(id: PlanoBaseId) {
    const plano = PLANOS_BASE.find((p) => p.id === id);
    if (!plano) return;
    setAncoraId(id);
    setConfig(configuracaoDoPlano(plano));
    setGratuitoSelecionado(false);
    setJaEscolheu(true);
    setModal(null);
    // Rola até o detalhamento da configuração escolhida.
    requestAnimationFrame(() => {
      configuradorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function atualizarConfig(mudanca: Partial<ConfiguracaoPlano>) {
    setGratuitoSelecionado(false);
    setJaEscolheu(true);
    const novo = { ...config, ...mudanca };
    setConfig(novo);
    avaliarSugestaoDeUpgrade(novo);
  }

  /**
   * Depois de qualquer mudança (equipe OU franquia): existe algum plano acima do atual que já
   * cobre essa configuração inteira (mesmo ou mais em cada item) por um preço de pacote igual ou
   * menor que o que sairia à la carte? Se sim, sugere migrar — é sempre um negócio melhor.
   */
  function avaliarSugestaoDeUpgrade(novoConfig: ConfiguracaoPlano) {
    if (possuiItemPersonalizado(novoConfig)) return;
    const precoALaCarteAtual = precoDaConfiguracao(novoConfig, ancora);
    const candidato = PLANOS_BASE.slice(indiceAncora + 1).find(
      (p) =>
        p.medicos >= novoConfig.medicos &&
        p.secretarias >= novoConfig.secretarias &&
        p.copiloto >= novoConfig.copiloto &&
        p.whatsapp >= novoConfig.whatsapp &&
        p.video >= novoConfig.video &&
        // Não sugere um plano em que o Copiloto ativo deixaria de vir incluído.
        (!novoConfig.copilotoAtivo || p.copilotoAtivo === "incluido") &&
        p.precoMensal <= precoALaCarteAtual,
    );
    if (!candidato) return;
    const beneficios = listarBeneficiosExtras(novoConfig, candidato);
    setModal({
      alvo: candidato,
      direcao: "maior",
      diferenca: precoDoPlanoExibido(candidato) - (ciclo === "anual" ? precoAnualEquivalenteMensal(precoALaCarteAtual) : precoALaCarteAtual),
      beneficios: beneficios.length > 0 ? beneficios : undefined,
      aoConfirmar: () => escolherPlanoPronto(candidato.id),
      aoContinuar: () => setModal(null),
    });
  }

  /** Chip de franquia abaixo do mínimo do plano atual: bloqueia e sugere o plano anterior, que já cobre esse valor de fábrica. */
  function sugerirPlanoInferior() {
    if (!planoAnterior) return;
    setModal({
      alvo: planoAnterior,
      direcao: "menor",
      diferenca: precoExibido - precoDoPlanoExibido(planoAnterior),
      aoConfirmar: () => escolherPlanoPronto(planoAnterior.id),
      aoContinuar: () => setModal(null),
    });
  }

  function irParaPagamento() {
    if (!precisaCotacao && planoProximo) {
      const beneficios = listarBeneficiosExtras(config, planoProximo);
      // Quem já tem o Copiloto ativo continua com ele no plano de cima
      // (no Enterprise ele entra como adicional e o preço já considera isso).
      const novoConfig: ConfiguracaoPlano = {
        ...configuracaoDoPlano(planoProximo),
        ...(config.copilotoAtivo && planoProximo.copilotoAtivo !== "indisponivel" ? { copilotoAtivo: true } : {}),
      };
      const precoAlvo = precoDaConfiguracao(novoConfig, planoProximo);
      const precoAlvoExibido = ciclo === "anual" ? precoAnualEquivalenteMensal(precoAlvo) : precoAlvo;
      if (beneficios.length > 0) {
        setModal({
          alvo: planoProximo,
          direcao: "maior",
          diferenca: precoAlvoExibido - precoExibido,
          beneficios,
          aoConfirmar: () => {
            // O cupom vai junto e é conferido de novo para o plano novo em "Confirme seu plano".
            salvarPedido({ plano: planoProximo.id, config: novoConfig, ciclo, cupom: cupomValendo });
            setAncoraId(planoProximo.id);
            setConfig(novoConfig);
            setModal(null);
            navigate({ to: "/contratacao/confirmar" });
          },
          aoContinuar: () => {
            setModal(null);
            confirmarPagamento();
          },
        });
        return;
      }
    }
    confirmarPagamento();
  }

  function confirmarPagamento() {
    salvarPedido({ plano: ancora.id, config, ciclo, cupom: cupomValendo });
    navigate({ to: "/contratacao/confirmar" });
  }

  const resumoWhatsApp = useMemo(() => {
    const texto = [
      precisaCotacao
        ? `Olá! Quero uma cotação personalizada do MediCopilot.`
        : `Olá! Quero contratar o MediCopilot.`,
      `Plano: ${ancora.nome}${ajustado ? " (personalizado)" : ""}`,
      `Médicos: ${config.medicos}`,
      `Secretárias/Gestão: ${config.secretarias}`,
      `Copiloto IA: ${config.copiloto === PERSONALIZADO ? "personalizado (sob consulta)" : `${config.copiloto} consultas`}`,
      `${COPILOTO_ATIVO_TITULO}: ${resumoCopilotoAtivo(ancora, config)}`,
      `WhatsApp: ${config.whatsapp === PERSONALIZADO ? "personalizado (sob consulta)" : `${config.whatsapp} conversas`}`,
      `Vídeo: ${
        config.video === PERSONALIZADO
          ? "personalizado (sob consulta)"
          : config.video
            ? `${config.video} minutos`
            : "não incluído"
      }`,
      `Ciclo: ${ciclo === "anual" ? "anual" : "mensal"}`,
      precisaCotacao ? `Total: sob consulta` : `Total estimado: ${formatarPreco(precoExibido)}/mês`,
    ].join("\n");
    return `https://wa.me/${WHATSAPP_COMERCIAL}?text=${encodeURIComponent(texto)}`;
  }, [ancora, ajustado, config, ciclo, precoExibido, precisaCotacao]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[linear-gradient(135deg,#eef8f1_0%,#f3f1fb_45%,#fdf6ec_100%)]">
      <Blobs />

      {/* Balãozinho flutuante com o toggle mensal/anual, some no topo até rolar a tela */}
      <div
        className={[
          "fixed inset-x-0 top-4 z-40 flex justify-center transition-all duration-300",
          rolado ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0",
        ].join(" ")}
      >
        <div className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/95 p-1 shadow-lg shadow-slate-300/40 backdrop-blur-xl">
          <CicloButton ativo={ciclo === "mensal"} onClick={() => setCiclo("mensal")}>
            Mensal
          </CicloButton>
          <CicloButton ativo={ciclo === "anual"} onClick={() => setCiclo("anual")}>
            Anual
            <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              -{Math.round(DESCONTO_ANUAL * 100)}%
            </span>
          </CicloButton>
        </div>
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pb-44 pt-14 md:px-8 md:pt-20">
        {/* Cabeçalho */}
        <div className="mx-auto max-w-2xl text-center">
          {vemDoCadastro && (
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" /> Conta criada
            </span>
          )}
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
            {vemDoCadastro ? "Você está no plano FREE" : "Escolha o plano ideal para sua clínica"}
          </h1>
          <p className="mt-3 text-slate-500">
            {vemDoCadastro
              ? "Nele você cria receitas e atestados. Quer o sistema completo? Escolha um plano abaixo — ou continue no FREE e mude quando quiser."
              : "Comece com o essencial e personalize conforme sua necessidade."}
          </p>

          <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/60 p-1 shadow-sm backdrop-blur-xl">
            <CicloButton ativo={ciclo === "mensal"} onClick={() => setCiclo("mensal")}>
              Pagamento mensal
            </CicloButton>
            <CicloButton ativo={ciclo === "anual"} onClick={() => setCiclo("anual")}>
              Pagamento anual
              <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                -{Math.round(DESCONTO_ANUAL * 100)}%
              </span>
            </CicloButton>
          </div>
        </div>

        {/* Planos prontos */}
        <div className="mt-14">
          <p className="mb-5 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
            Escolha como começar
          </p>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <CartaoGratuito
              atual={vemDoCadastro}
              selecionado={gratuitoSelecionado}
              onEscolher={() => window.location.assign(vemDoCadastro ? URL_APP : `${URL_APP}?cadastro=1`)}
            />
            {PLANOS_BASE.map((plano, indice) => {
              const ativo = !gratuitoSelecionado && ancoraId === plano.id;
              const planoComparacao = indice > 0 ? PLANOS_BASE[indice - 1] : plano;
              const preco =
                ciclo === "anual" ? precoAnualEquivalenteMensal(plano.precoMensal) : plano.precoMensal;
              const descontoPct = descontoPercentualDoPlano(plano, planoComparacao);
              const precoALaCarte =
                ciclo === "anual"
                  ? precoAnualEquivalenteMensal(precoALaCarteDoPlano(plano, planoComparacao))
                  : precoALaCarteDoPlano(plano, planoComparacao);
              return (
                <div
                  key={plano.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => escolherPlanoPronto(plano.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      escolherPlanoPronto(plano.id);
                    }
                  }}
                  style={{ borderRadius: "32px" }}
                  className={[
                    "relative flex cursor-pointer flex-col p-7 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-2xl",
                    plano.destaque
                      ? "border-2 border-emerald-300/80 bg-white/70 shadow-xl shadow-emerald-200/40"
                      : "border border-white/80 bg-white/60 shadow-xl shadow-slate-200/40",
                    ativo ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent" : "",
                  ].join(" ")}
                >
                  {plano.destaque && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow">
                      Mais escolhido
                    </span>
                  )}

                  <h3 className="text-lg font-bold text-slate-800">{plano.nome}</h3>
                  <p className="mt-1 text-sm text-slate-500">{plano.descricao}</p>

                  <div className="mt-5">
                    {plano.personalizavel && (
                      <span className="text-xs font-medium text-slate-400">a partir de</span>
                    )}
                    {descontoPct > 0.01 && (
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-sm text-slate-400 line-through">{formatarPreco(precoALaCarte)}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          -{Math.round(descontoPct * 100)}% vs. plano {planoComparacao.nome}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold text-slate-800">{formatarPreco(preco)}</span>
                      <span className="text-sm text-slate-400">/mês</span>
                    </div>
                  </div>

                  <ul className="mt-5 flex-1 space-y-2 text-sm text-slate-600">
                    <ItemPlano>
                      {plano.medicos} médico{plano.medicos > 1 ? "s" : ""}
                    </ItemPlano>
                    <ItemPlano>
                      {plano.secretarias} usuário{plano.secretarias > 1 ? "s" : ""} de gestão
                    </ItemPlano>
                    <ItemPlano>{plano.copiloto} consultas de Copiloto</ItemPlano>
                    <ItemPlano icone={plano.copilotoAtivo === "indisponivel" ? "neutro" : "ok"}>
                      {textoCopilotoAtivoNoCartao(plano)} <DicaInfo texto={COPILOTO_ATIVO_DESCRICAO} />
                    </ItemPlano>
                    <ItemPlano>{TEXTO_TRANSCRICAO[plano.transcricao]}</ItemPlano>
                    <ItemPlano>{plano.whatsapp.toLocaleString("pt-BR")} conversas de WhatsApp</ItemPlano>
                    <ItemPlano>
                      {plano.video ? `${plano.video.toLocaleString("pt-BR")} min de vídeo` : "Vídeo não incluído"}
                    </ItemPlano>
                  </ul>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      escolherPlanoPronto(plano.id);
                    }}
                    className={[
                      "mt-6 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors",
                      plano.destaque
                        ? "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white hover:from-emerald-600 hover:to-emerald-700"
                        : "bg-slate-800 text-white hover:bg-slate-900",
                    ].join(" ")}
                  >
                    {plano.personalizavel ? "Personalizar" : `Escolher ${plano.nome}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex justify-center">
            <button
              onClick={() => recursosRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/70 px-5 py-2.5 text-sm font-semibold text-slate-600 backdrop-blur-xl transition-colors hover:bg-white"
            >
              Entenda o que o MediCopilot oferece
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Monte seu plano + resumo */}
        <div ref={configuradorRef} className="mt-14 scroll-mt-6 grid gap-6 lg:grid-cols-3 lg:items-start">
          <div className="space-y-6 lg:col-span-2">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 text-emerald-600">
                <Sparkles className="h-4 w-4" />
                <span className="text-sm font-semibold">
                  {ajustado ? `${ancora.nome}, do seu jeito` : "Monte seu próprio plano"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Precisa de mais usuários ou mais consumo? Ajuste conforme a realidade da sua clínica —
                cada mudança soma (ou desconta) do valor mensal na hora.
              </p>
            </div>

            <SectionCard icon={Users} accent="emerald" titulo="Sua equipe">
              <ContadorLinha
                icon={Stethoscope}
                titulo="Médicos"
                subtitulo="Usuários que atendem pacientes"
                valor={config.medicos}
                min={ancora.medicos}
                max={MAX_MEDICOS}
                onChange={(v) => atualizarConfig({ medicos: v })}
              />
              <ContadorLinha
                icon={UserRound}
                titulo="Secretárias / Gestão"
                subtitulo="Usuários administrativos"
                valor={config.secretarias}
                min={ancora.secretarias}
                max={MAX_SECRETARIAS}
                onChange={(v) => atualizarConfig({ secretarias: v })}
              />
              <p className="pt-1 text-xs text-slate-400">
                Médico adicional: +{formatarPreco(PRECO_MEDICO_ADICIONAL)}/mês · Secretária adicional: +
                {formatarPreco(PRECO_SECRETARIA_ADICIONAL)}/mês
              </p>
            </SectionCard>

            <SectionCard
              icon={Bot}
              accent="violet"
              titulo="Copiloto IA"
              subtitulo="Sugestões clínicas, organização do prontuário, comandos durante a consulta e geração de condutas."
            >
              <SeletorTier
                opcoes={opcoesComPersonalizado(TIERS_COPILOTO, !!ancora.personalizavel)}
                valor={config.copiloto}
                accent="violet"
                sufixo="consultas"
                minimoIncluido={ancora.copiloto}
                onChange={(v) => atualizarConfig({ copiloto: v })}
                onAbaixoDoMinimo={sugerirPlanoInferior}
              />
              <BlocoCopilotoAtivo
                plano={ancora}
                ligado={!!config.copilotoAtivo}
                consultas={config.copiloto}
                onChange={(v) => atualizarConfig({ copilotoAtivo: v })}
              />
            </SectionCard>

            <SectionCard
              icon={MessageCircle}
              accent="sky"
              titulo="WhatsApp"
              subtitulo="Atendimento, confirmações, mensagens automáticas e comunicação com pacientes."
            >
              <SeletorTier
                opcoes={opcoesComPersonalizado(TIERS_WHATSAPP, !!ancora.personalizavel)}
                valor={config.whatsapp}
                accent="sky"
                sufixo="conversas"
                minimoIncluido={ancora.whatsapp}
                onChange={(v) => atualizarConfig({ whatsapp: v })}
                onAbaixoDoMinimo={sugerirPlanoInferior}
              />
            </SectionCard>

            <SectionCard icon={Video} accent="amber" titulo="Vídeo" subtitulo="Teleconsultas diretamente pelo sistema.">
              <SeletorTier
                opcoes={opcoesComPersonalizado(TIERS_VIDEO, !!ancora.personalizavel)}
                valor={config.video}
                accent="amber"
                sufixo="min"
                minimoIncluido={ancora.video}
                onChange={(v) => atualizarConfig({ video: v })}
                onAbaixoDoMinimo={sugerirPlanoInferior}
              />
            </SectionCard>

            <div
              style={{ borderRadius: "28px" }}
              className="border border-white/80 bg-white/50 p-6 backdrop-blur-xl"
            >
              <h4 className="text-sm font-bold text-slate-800">Como funcionam seus créditos?</h4>
              <div className="mt-3 space-y-2 text-sm text-slate-500">
                <p>
                  <span className="font-semibold text-slate-700">Copiloto IA</span> — cada consulta ao
                  Copiloto utiliza 1 crédito da sua franquia.
                </p>
                <p>
                  <span className="font-semibold text-slate-700">WhatsApp</span> — suas conversas são
                  contabilizadas dentro da franquia contratada.
                </p>
                <p>
                  <span className="font-semibold text-slate-700">Vídeo</span> — os minutos usados são
                  descontados da franquia mensal.
                </p>
                <p className="text-xs text-slate-400">Você recebe novos créditos a cada renovação do plano.</p>
              </div>
            </div>
          </div>

          {/* Resumo */}
          <div
            style={{ borderRadius: "32px" }}
            className="border border-white/80 bg-white/70 p-6 shadow-xl shadow-slate-200/50 backdrop-blur-xl lg:sticky lg:top-6"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {gratuitoSelecionado ? "Sugestão para você" : "Seu plano"}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <h3 className="text-xl font-bold text-slate-800">{ancora.nome}</h3>
              {ajustado && (
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">
                  personalizado
                </span>
              )}
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <LinhaResumo label={`${config.medicos} médico${config.medicos > 1 ? "s" : ""}`} />
              <LinhaResumo
                label={`${config.secretarias} secretária${config.secretarias !== 1 ? "s" : ""} / gestão`}
              />
              <LinhaResumo
                label={`Copiloto · ${config.copiloto === PERSONALIZADO ? "personalizado (sob consulta)" : `${config.copiloto} consultas`}`}
              />
              <LinhaResumo label={`${COPILOTO_ATIVO_TITULO} · ${resumoCopilotoAtivo(ancora, config)}`} />
              <LinhaResumo
                label={`WhatsApp · ${config.whatsapp === PERSONALIZADO ? "personalizado (sob consulta)" : `${config.whatsapp.toLocaleString("pt-BR")} conversas`}`}
              />
              <LinhaResumo
                label={`Vídeo · ${
                  config.video === PERSONALIZADO
                    ? "personalizado (sob consulta)"
                    : config.video
                      ? `${config.video.toLocaleString("pt-BR")} min`
                      : "não incluído"
                }`}
              />
            </div>

            <div className="my-5 h-px bg-slate-200/70" />

            {precisaCotacao ? (
              <>
                <p className="text-xs text-slate-400">Total</p>
                <p className="text-2xl font-bold text-slate-800">Sob consulta</p>
                <p className="mt-1 text-xs text-slate-400">
                  Um ou mais itens foi marcado como personalizado — nosso time monta o valor com você.
                </p>
              </>
            ) : (
              <>
                <p className="text-xs text-slate-400">
                  Total {ciclo === "anual" ? "mensal (cobrado anual)" : "mensal"}
                </p>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  {precoComCupom !== null && (
                    <span className="text-base text-slate-400 line-through">{formatarPreco(precoExibido)}</span>
                  )}
                  <span className="text-3xl font-bold text-slate-800">
                    {formatarPreco(precoComCupom ?? precoExibido)}
                  </span>
                  <span className="text-sm text-slate-400">/mês</span>
                </div>
                {precoComCupom !== null && cupomValendo?.meses != null && (
                  <p className="mt-1 text-xs text-slate-500">
                    Por {cupomValendo.meses === 1 ? "1 mês" : `${cupomValendo.meses} meses`}, depois{" "}
                    {formatarPreco(precoExibido)}/mês
                  </p>
                )}
                {ciclo === "anual" && precoComCupom === null && (
                  <p className="mt-1 text-xs text-emerald-600">
                    {formatarPreco(precoExibido * 12)}/ano · economia de {Math.round(DESCONTO_ANUAL * 100)}%
                  </p>
                )}

                <div className="mt-4 space-y-2">
                  <CampoCupom
                    sempreAberto
                    cupom={cupomValendo}
                    onChange={trocarCupom}
                    aplicar={async (codigo) =>
                      codigo === null
                        ? { cupom: null }
                        : previaCupomRemoto({ plano: ancoraId, config, ciclo }, codigo)
                    }
                  />
                  {avisoCupom && <p className="text-xs text-amber-700">{avisoCupom}</p>}
                </div>
              </>
            )}

            {precisaCotacao ? (
              <a
                href={resumoWhatsApp}
                target="_blank"
                rel="noreferrer"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition-colors hover:from-emerald-600 hover:to-emerald-700"
              >
                Falar com nosso especialista
              </a>
            ) : (
              <>
                <button
                  onClick={irParaPagamento}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition-colors hover:from-emerald-600 hover:to-emerald-700"
                >
                  Ir para pagamento
                </button>
                <a
                  href={resumoWhatsApp}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100/80"
                >
                  Falar no WhatsApp
                </a>
              </>
            )}

            <p className="mt-3 text-center text-xs text-slate-400">
              {precisaCotacao
                ? "Itens personalizados entram em uma cotação com nosso time."
                : "Pagamento recorrente no cartão de crédito. Você pode alterar seu plano depois."}
            </p>
          </div>
        </div>

        {/* Tudo que o MediCopilot oferece */}
        <div ref={recursosRef} className="mt-20 scroll-mt-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-800 md:text-3xl">
              O que o MediCopilot oferece
            </h2>
            <p className="mt-3 text-slate-500">
              Um sistema só pra sua clínica: agenda, prontuário, documentos médicos, telemedicina e
              cobrança — com um Copiloto de IA e automações de WhatsApp cuidando do trabalho repetitivo
              em cada etapa.
            </p>
          </div>

          <div
            style={{ borderRadius: "32px" }}
            className="mt-8 overflow-hidden border border-white/80 bg-white/60 shadow-xl shadow-slate-200/40 backdrop-blur-xl"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <tbody>
                  {RECURSOS.map((grupo) => (
                    <Fragment key={grupo.categoria}>
                      <tr>
                        <td colSpan={2} className="bg-slate-50/80 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                          {grupo.categoria}
                        </td>
                      </tr>
                      {grupo.itens.map((item) => (
                        <tr key={item.titulo} className="border-t border-slate-100">
                          <td className="w-56 px-6 py-4 align-top">
                            <div className="flex items-center gap-2.5">
                              <div
                                style={{ borderRadius: "10px" }}
                                className="flex h-8 w-8 shrink-0 items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-600"
                              >
                                <item.icon className="h-4 w-4 text-white" />
                              </div>
                              <span className="text-sm font-bold text-slate-800">{item.titulo}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 align-top text-sm text-slate-500">{item.descricao}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Balão flutuante — aparece assim que a pessoa começa a escolher/ajustar */}
      <div
        className={[
          "pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 transition-all duration-300",
          jaEscolheu ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
        ].join(" ")}
      >
        <div
          aria-hidden={!jaEscolheu}
          className={`${jaEscolheu ? "pointer-events-auto" : "invisible"} flex items-center gap-4 rounded-full border border-white/80 bg-white/80 py-2.5 pl-6 pr-2.5 shadow-2xl shadow-slate-300/50 backdrop-blur-xl`}
        >
          <div className="text-sm">
            {precisaCotacao ? (
              <span className="font-bold text-slate-800">Sob consulta</span>
            ) : (
              <>
                {precoComCupom !== null && (
                  <span className="mr-1.5 text-slate-400 line-through">{formatarPreco(precoExibido)}</span>
                )}
                <span className="font-bold text-slate-800">{formatarPreco(precoComCupom ?? precoExibido)}</span>
                <span className="text-slate-400">/mês</span>
              </>
            )}
          </div>
          {precisaCotacao ? (
            <a
              href={resumoWhatsApp}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:from-emerald-600 hover:to-emerald-700"
            >
              Falar com nosso especialista
              <ArrowRight className="h-4 w-4" />
            </a>
          ) : (
            <button
              onClick={irParaPagamento}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:from-emerald-600 hover:to-emerald-700"
            >
              Ir para pagamento
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <ChatSuporte />

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm"
          onClick={modal.aoContinuar}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ borderRadius: "28px" }}
            className="w-full max-w-sm border border-white/80 bg-white/95 p-6 shadow-2xl backdrop-blur-xl"
          >
            <h3 className="text-lg font-bold text-slate-800">
              {modal.direcao === "menor"
                ? `Isso já é o plano ${modal.alvo.nome}`
                : modal.diferenca > 0
                  ? `Por mais ${formatarPreco(modal.diferenca)}/mês você tem mais`
                  : `O plano ${modal.alvo.nome} sai mais em conta`}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {modal.direcao === "menor"
                ? `Essa configuração já é exatamente o plano ${modal.alvo.nome}, por ${formatarPreco(precoDoPlanoExibido(modal.alvo))}/mês — sem precisar montar à la carte. Quer trocar pra ele?`
                : modal.beneficios && modal.beneficios.length > 0
                  ? `Migrando para o ${modal.alvo.nome} você garante:`
                  : `O plano ${modal.alvo.nome} já cobre exatamente essa configuração, de fábrica, por ${modal.diferenca > 0 ? "menos" : "um valor igual ou menor"}.`}
            </p>
            {modal.beneficios && modal.beneficios.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                {modal.beneficios.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={modal.aoConfirmar}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:from-emerald-600 hover:to-emerald-700"
              >
                Trocar para {modal.alvo.nome}
              </button>
              <button
                onClick={modal.aoContinuar}
                className="w-full rounded-2xl px-4 py-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100"
              >
                {modal.direcao === "menor" ? "Manter como está" : "Continuar sem trocar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subcomponentes
// ---------------------------------------------------------------------------

function CartaoGratuito({
  atual,
  selecionado,
  onEscolher,
}: {
  atual: boolean;
  selecionado: boolean;
  onEscolher: () => void;
}) {
  return (
    <div
      style={{ borderRadius: "32px" }}
      aria-current={atual ? "true" : undefined}
      className={[
        "relative flex flex-col p-7 backdrop-blur-xl",
        "border border-white/80 bg-white/60 shadow-xl shadow-slate-200/40",
        selecionado ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent" : "",
      ].join(" ")}
    >
      {atual && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-white shadow">
          Seu plano atual
        </span>
      )}

      <h3 className="text-lg font-bold text-slate-800">FREE</h3>
      <p className="mt-1 text-sm text-slate-500">Apenas criação de receitas e atestados.</p>

      <div className="mt-5">
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-slate-800">{formatarPreco(0)}</span>
          <span className="text-sm text-slate-400">/mês</span>
        </div>
        <span className="text-xs font-medium text-slate-400">sem cartão, sem prazo</span>
      </div>

      <ul className="mt-5 flex-1 space-y-2 text-sm text-slate-600">
        {ITENS_GRATUITO_INCLUIDOS.map((item) => (
          <ItemPlano key={item}>{item}</ItemPlano>
        ))}
        {ITENS_GRATUITO_FORA.map((item) => (
          <ItemPlano key={item} icone="neutro">
            <span className="text-slate-400">{item}</span>
          </ItemPlano>
        ))}
      </ul>

      <button
        onClick={onEscolher}
        className={[
          "mt-6 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors",
          atual
            ? "border border-slate-200 bg-white/80 text-slate-700 hover:bg-white"
            : "bg-slate-800 text-white hover:bg-slate-900",
        ].join(" ")}
      >
        {atual ? "Continuar no FREE" : "Começar grátis"}
      </button>
    </div>
  );
}

function Blobs() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-emerald-200 opacity-60 blur-3xl" />
      <div className="absolute -right-24 top-40 h-96 w-96 rounded-full bg-violet-200 opacity-60 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-amber-200 opacity-50 blur-3xl" />
    </div>
  );
}

function CicloButton({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "flex items-center rounded-full px-4 py-2 text-sm font-medium transition-colors",
        ativo ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function ItemPlano({ children, icone = "ok" }: { children: React.ReactNode; icone?: "ok" | "neutro" }) {
  return (
    <li className="flex items-start gap-2">
      {icone === "ok" ? (
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
      ) : (
        <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
      )}
      <span>{children}</span>
    </li>
  );
}

/** "i" que abre a explicação ao tocar (funciona no celular, onde não há hover). */
function DicaInfo({ texto }: { texto: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <span className="relative inline-block align-middle">
      <button
        type="button"
        aria-label="O que é isso?"
        aria-expanded={aberta}
        title={texto}
        onClick={(e) => {
          e.stopPropagation();
          setAberta((v) => !v);
        }}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:text-violet-600"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {aberta && (
        <span
          role="note"
          className="absolute left-1/2 top-5 z-20 block w-64 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-normal leading-relaxed text-slate-600 shadow-lg"
        >
          {texto}
        </span>
      )}
    </span>
  );
}

function textoCopilotoAtivoNoCartao(plano: PlanoBase) {
  if (plano.copilotoAtivo === "incluido") return `${COPILOTO_ATIVO_TITULO} incluído`;
  if (plano.copilotoAtivo === "opcional")
    return `${COPILOTO_ATIVO_TITULO} opcional (+${formatarPreco(precoCopilotoAtivo(plano.copiloto))}/mês)`;
  return "Copiloto reativo (responde quando o médico pede)";
}

function resumoCopilotoAtivo(plano: PlanoBase, config: ConfiguracaoPlano) {
  if (plano.copilotoAtivo === "incluido") return "incluído";
  if (plano.copilotoAtivo === "indisponivel") return "não incluído (Copiloto reativo)";
  if (!config.copilotoAtivo) return "não contratado";
  return config.copiloto === PERSONALIZADO
    ? "adicional (sob consulta)"
    : `adicional +${formatarPreco(precoCopilotoAtivo(config.copiloto))}/mês`;
}

function BlocoCopilotoAtivo({
  plano,
  ligado,
  consultas,
  onChange,
}: {
  plano: PlanoBase;
  ligado: boolean;
  consultas: number;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/60 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-800">{COPILOTO_ATIVO_TITULO}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{COPILOTO_ATIVO_DESCRICAO}</p>
        </div>
        {plano.copilotoAtivo === "opcional" && (
          <input
            type="checkbox"
            role="switch"
            aria-label={`Adicionar ${COPILOTO_ATIVO_TITULO}`}
            checked={ligado}
            onChange={(e) => onChange(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
          />
        )}
      </div>
      <p className="mt-2 text-xs font-semibold text-violet-700">
        {plano.copilotoAtivo === "incluido"
          ? "Incluído no plano Pro."
          : plano.copilotoAtivo === "indisponivel"
            ? "Disponível no plano Pro ou como adicional no Enterprise."
            : consultas === PERSONALIZADO
              ? "Adicional sob consulta para franquia personalizada."
              : `Adicional: +${formatarPreco(precoCopilotoAtivo(consultas))}/mês (${formatarPreco(PRECO_COPILOTO_ATIVO_POR_CONSULTA)} por consulta da franquia).`}
      </p>
    </div>
  );
}

const ACCENTS = {
  emerald: "from-emerald-400 to-emerald-600",
  violet: "from-violet-400 to-violet-600",
  amber: "from-amber-400 to-orange-500",
  sky: "from-sky-400 to-blue-500",
} as const;

const ACCENT_SOLID = {
  emerald: "bg-emerald-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  sky: "bg-sky-500",
} as const;

type Accent = keyof typeof ACCENTS;

function SectionCard({
  icon: Icon,
  accent,
  titulo,
  subtitulo,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  accent: Accent;
  titulo: string;
  subtitulo?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ borderRadius: "32px" }}
      className="border border-white/80 bg-white/60 p-6 shadow-xl shadow-slate-200/40 backdrop-blur-xl md:p-8"
    >
      <div className="flex items-start gap-3">
        <div
          style={{ borderRadius: "18px" }}
          className={`flex h-12 w-12 shrink-0 items-center justify-center bg-gradient-to-br ${ACCENTS[accent]}`}
        >
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-800">{titulo}</h3>
          {subtitulo && <p className="mt-0.5 text-sm text-slate-500">{subtitulo}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function ContadorLinha({
  icon: Icon,
  titulo,
  subtitulo,
  valor,
  min,
  max,
  onChange,
}: {
  icon: React.ComponentType<{ className?: string }>;
  titulo: string;
  subtitulo: string;
  valor: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200/60 py-4 last:border-0">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-slate-400" />
        <div>
          <p className="text-sm font-semibold text-slate-700">{titulo}</p>
          <p className="text-xs text-slate-400">{subtitulo}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onChange(Math.max(min, valor - 1))}
          disabled={valor <= min}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-30"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-6 text-center text-sm font-bold text-slate-800">{valor}</span>
        <button
          onClick={() => onChange(Math.min(max, valor + 1))}
          disabled={valor >= max}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function SeletorTier({
  opcoes,
  valor,
  accent,
  sufixo,
  onChange,
  minimoIncluido,
  onAbaixoDoMinimo,
}: {
  opcoes: { quantidade: number; preco: number; label?: string }[];
  valor: number;
  accent: Accent;
  sufixo: string;
  onChange: (v: number) => void;
  /** Quantidade mínima já incluída no plano atual — opções abaixo disso ficam apagadas. */
  minimoIncluido?: number;
  /** Chamado ao clicar numa opção apagada, no lugar de onChange. */
  onAbaixoDoMinimo?: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {opcoes.map((opcao) => {
        const ativo = opcao.quantidade === valor;
        const abaixoDoMinimo =
          minimoIncluido !== undefined && opcao.quantidade !== PERSONALIZADO && opcao.quantidade < minimoIncluido;
        return (
          <button
            key={opcao.quantidade}
            onClick={() => (abaixoDoMinimo ? onAbaixoDoMinimo?.() : onChange(opcao.quantidade))}
            className={[
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              ativo
                ? `${ACCENT_SOLID[accent]} text-white shadow-sm`
                : abaixoDoMinimo
                  ? "border border-slate-100 bg-slate-50 text-slate-300 hover:bg-slate-50"
                  : "border border-slate-200 bg-white/70 text-slate-600 hover:bg-white",
            ].join(" ")}
          >
            {opcao.label ?? `${opcao.quantidade.toLocaleString("pt-BR")} ${sufixo}`}
          </button>
        );
      })}
    </div>
  );
}

function LinhaResumo({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
    </div>
  );
}
