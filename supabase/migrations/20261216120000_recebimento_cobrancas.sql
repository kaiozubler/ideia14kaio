-- RECEBIMENTO ONLINE — Fase 2: cobranças de pacientes
-- A clínica gera, na própria conta Asaas, a cobrança de um lançamento do
-- Faturamento (link de pagamento + QR Code PIX) e envia ao paciente pelo
-- WhatsApp ou mostra para ele pagar na hora. O webhook da clínica dá a baixa
-- no lançamento (lancamentos_financeiros continua o livro único).
--
-- Momentos de envio automático (Configurações › Serviços e pagamentos):
-- ao agendar, na chegada e ao finalizar o atendimento. Sem eles, a cobrança
-- só é gerada quando alguém pede (botão "Link de pagamento").

-- ---------- preferências de envio (na conta da clínica) ----------
ALTER TABLE public.recebimento_asaas_contas ADD COLUMN IF NOT EXISTS auto_agendamento boolean not null default false;

ALTER TABLE public.recebimento_asaas_contas ADD COLUMN IF NOT EXISTS auto_chegada boolean not null default false;

ALTER TABLE public.recebimento_asaas_contas ADD COLUMN IF NOT EXISTS auto_finalizacao boolean not null default false;

-- Dias até o vencimento da cobrança (0 = vence hoje).
ALTER TABLE public.recebimento_asaas_contas ADD COLUMN IF NOT EXISTS vencimento_dias integer not null default 3;

ALTER TABLE public.recebimento_asaas_contas DROP CONSTRAINT IF EXISTS recebimento_asaas_vencimento_dias_check;

ALTER TABLE public.recebimento_asaas_contas ADD CONSTRAINT recebimento_asaas_vencimento_dias_check CHECK (vencimento_dias between 0 and 30);

-- ---------- cliente do Asaas por paciente ----------
-- O Asaas exige um "customer" (nome + CPF) por cobrança; guardado por conta
-- e ambiente porque trocar de chave muda o cadastro de clientes.
CREATE TABLE IF NOT EXISTS public.recebimento_asaas_clientes (
  clinica_id uuid not null references auth.users(id) on delete cascade,
  ambiente text not null check (ambiente in ('sandbox', 'production')),
  conta_cpf_cnpj text not null default '',
  paciente_id uuid not null references public.pacientes(paciente_id) on delete cascade,
  asaas_customer_id text not null,
  created_at timestamptz not null default now(),
  primary key (clinica_id, ambiente, conta_cpf_cnpj, paciente_id)
);

REVOKE ALL ON public.recebimento_asaas_clientes FROM anon, authenticated;

GRANT ALL ON public.recebimento_asaas_clientes TO service_role;

ALTER TABLE public.recebimento_asaas_clientes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recebimento_asaas_clientes server only" ON public.recebimento_asaas_clientes;

CREATE POLICY "recebimento_asaas_clientes server only" ON public.recebimento_asaas_clientes FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- ---------- cobranças geradas no Asaas ----------
CREATE TABLE IF NOT EXISTS public.recebimento_cobrancas (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references auth.users(id) on delete cascade,
  lancamento_id uuid references public.lancamentos_financeiros(id) on delete set null,
  paciente_id uuid references public.pacientes(paciente_id) on delete set null,
  agendamento_id uuid references public.agendamentos(id) on delete set null,
  ambiente text not null check (ambiente in ('sandbox', 'production')),
  asaas_payment_id text not null,
  asaas_customer_id text not null,
  valor numeric(14,2) not null check (valor > 0),
  vencimento date not null,
  -- status do Asaas (PENDING, RECEIVED, CONFIRMED, OVERDUE, REFUNDED, DELETED...)
  status text not null default 'PENDING',
  forma_pagamento text,
  invoice_url text not null,
  pix_copia_cola text,
  pago_em timestamptz,
  momento text not null default 'manual' check (momento in ('manual', 'agendamento', 'chegada', 'finalizacao')),
  criado_por uuid,
  enviado_whatsapp_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinica_id, asaas_payment_id)
);

-- Uma cobrança viva por lançamento: gerar de novo reaproveita a mesma.
CREATE UNIQUE INDEX IF NOT EXISTS recebimento_cobrancas_lancamento_viva_uidx ON public.recebimento_cobrancas (lancamento_id)
  WHERE lancamento_id IS NOT NULL AND status NOT IN ('DELETED', 'REFUNDED');

CREATE INDEX IF NOT EXISTS recebimento_cobrancas_clinica_idx ON public.recebimento_cobrancas (clinica_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_recebimento_cobrancas_updated ON public.recebimento_cobrancas;

CREATE TRIGGER trg_recebimento_cobrancas_updated BEFORE UPDATE ON public.recebimento_cobrancas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

REVOKE ALL ON public.recebimento_cobrancas FROM anon, authenticated;

GRANT ALL ON public.recebimento_cobrancas TO service_role;

ALTER TABLE public.recebimento_cobrancas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recebimento_cobrancas server only" ON public.recebimento_cobrancas;

CREATE POLICY "recebimento_cobrancas server only" ON public.recebimento_cobrancas FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- ---------- cobrança lançada ao agendar ----------
-- Ao agendar ainda não existe card (atendimento_fluxo). O lançamento criado
-- para o link de pagamento guarda o agendamento, e o card que nascer dele
-- reaproveita esse lançamento em vez de lançar o produto padrão de novo.
ALTER TABLE public.lancamentos_financeiros ADD COLUMN IF NOT EXISTS agendamento_id uuid references public.agendamentos(id) on delete set null;

CREATE INDEX IF NOT EXISTS lancamentos_financeiros_agendamento_idx ON public.lancamentos_financeiros (agendamento_id) WHERE agendamento_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.atendimento_fluxo_cobranca_padrao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.servicos_produtos;
  lanc uuid;
BEGIN
  IF NEW.lancamento_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.agendamento_id IS NOT NULL THEN
    SELECT l.id INTO lanc
    FROM public.lancamentos_financeiros l
    WHERE l.agendamento_id = NEW.agendamento_id AND l.user_id = NEW.id_medico
    ORDER BY l.created_at DESC
    LIMIT 1;
    IF lanc IS NOT NULL THEN
      NEW.lancamento_id := lanc;
      RETURN NEW;
    END IF;
  END IF;
  SELECT * INTO p FROM public.servicos_produtos WHERE user_id = NEW.id_medico AND padrao AND ativo LIMIT 1;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.lancamentos_financeiros (
    user_id, tipo, origem, natureza, descricao, paciente_id, paciente_nome, medico, especialidade,
    data, vencimento, valor, valor_bruto, desconto, produto_id, pago, status, etiqueta, agendamento_id
  ) VALUES (
    NEW.id_medico, 'Receita', 'consulta', 'Consulta', p.nome || ' — ' || coalesce(NEW.paciente_nome, 'Paciente'),
    NEW.paciente_id, NEW.paciente_nome, NEW.medico, NEW.especialidade,
    current_date, current_date, p.valor, p.valor, 0, p.id, false, 'A receber', 'A receber', NEW.agendamento_id
  ) RETURNING id INTO lanc;
  NEW.lancamento_id := lanc;
  RETURN NEW;
END;
$$;
