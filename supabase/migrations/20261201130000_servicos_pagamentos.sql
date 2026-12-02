-- SERVIÇOS E PAGAMENTOS (Configurações › Serviços e pagamentos)
-- Produtos/serviços da clínica com preço e desconto máximo; cobranças do
-- atendimento continuam sendo lançamentos de receita (origem = 'consulta') em
-- lancamentos_financeiros, agora com produto, desconto e observação; etapas do
-- kanban podem exigir pagamento para o card avançar.

-- ---------- produtos ----------
CREATE TABLE IF NOT EXISTS public.servicos_produtos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.clinica_id() references auth.users(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 80),
  descricao text check (descricao is null or length(descricao) <= 500),
  valor numeric(14,2) not null default 0 check (valor >= 0),
  -- desconto máximo: null = sem limite; 'percentual' (0–100) ou 'valor' (R$)
  desconto_max numeric(14,2) check (desconto_max is null or desconto_max >= 0),
  desconto_max_tipo text not null default 'percentual' check (desconto_max_tipo in ('percentual', 'valor')),
  ativo boolean not null default true,
  -- produto padrão: todo atendimento gera esta cobrança e os demais produtos
  -- deixam de ser oferecidos
  padrao boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint servicos_produtos_padrao_ativo check (not padrao or ativo),
  constraint servicos_produtos_desconto_pct check (desconto_max_tipo <> 'percentual' or desconto_max is null or desconto_max <= 100)
);

CREATE INDEX IF NOT EXISTS servicos_produtos_user_idx ON public.servicos_produtos (user_id, ativo, nome);

CREATE UNIQUE INDEX IF NOT EXISTS servicos_produtos_padrao_uidx ON public.servicos_produtos (user_id) WHERE padrao;

DROP TRIGGER IF EXISTS trg_servicos_produtos_updated ON public.servicos_produtos;

CREATE TRIGGER trg_servicos_produtos_updated BEFORE UPDATE ON public.servicos_produtos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.servicos_produtos TO authenticated;

GRANT ALL ON public.servicos_produtos TO service_role;

ALTER TABLE public.servicos_produtos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Medico gerencia seus produtos" ON public.servicos_produtos;

CREATE POLICY "Medico gerencia seus produtos" ON public.servicos_produtos FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- A secretária lança cobranças e o kanban mostra o valor do produto padrão.
DROP POLICY IF EXISTS "Equipe le os produtos da clinica" ON public.servicos_produtos;

CREATE POLICY "Equipe le os produtos da clinica" ON public.servicos_produtos FOR SELECT TO authenticated
  USING (user_id = (SELECT public.clinica_id()));

-- ---------- cobrança (lançamento) ----------
ALTER TABLE public.lancamentos_financeiros ADD COLUMN IF NOT EXISTS produto_id uuid references public.servicos_produtos(id) on delete set null;

ALTER TABLE public.lancamentos_financeiros ADD COLUMN IF NOT EXISTS valor_bruto numeric(14,2);

ALTER TABLE public.lancamentos_financeiros ADD COLUMN IF NOT EXISTS desconto numeric(14,2) not null default 0;

ALTER TABLE public.lancamentos_financeiros ADD COLUMN IF NOT EXISTS observacao_pagamento text;

-- Cobrança de produto: preço, desconto e valor final conferidos no banco,
-- porque a secretária também grava lançamentos e o limite de desconto não
-- pode depender da tela.
CREATE OR REPLACE FUNCTION public.lancamento_produto_validar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.servicos_produtos;
  limite numeric;
BEGIN
  IF NEW.produto_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.produto_id IS NOT DISTINCT FROM OLD.produto_id
     AND NEW.valor IS NOT DISTINCT FROM OLD.valor
     AND NEW.valor_bruto IS NOT DISTINCT FROM OLD.valor_bruto
     AND NEW.desconto IS NOT DISTINCT FROM OLD.desconto THEN
    RETURN NEW;
  END IF;
  SELECT * INTO p FROM public.servicos_produtos WHERE id = NEW.produto_id AND user_id = NEW.user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'produto_invalido' USING ERRCODE = 'P0001';
  END IF;
  NEW.valor_bruto := p.valor;
  NEW.desconto := coalesce(NEW.desconto, 0);
  IF NEW.desconto < 0 OR NEW.desconto > p.valor THEN
    RAISE EXCEPTION 'desconto_invalido' USING ERRCODE = 'P0001';
  END IF;
  IF p.desconto_max IS NOT NULL THEN
    limite := CASE WHEN p.desconto_max_tipo = 'percentual' THEN round(p.valor * p.desconto_max / 100, 2) ELSE p.desconto_max END;
    IF NEW.desconto > limite THEN
      RAISE EXCEPTION 'desconto_acima_do_maximo' USING ERRCODE = 'P0001', DETAIL = limite::text;
    END IF;
  END IF;
  NEW.valor := p.valor - NEW.desconto;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lancamento_produto_validar ON public.lancamentos_financeiros;

CREATE TRIGGER trg_lancamento_produto_validar BEFORE INSERT OR UPDATE ON public.lancamentos_financeiros
  FOR EACH ROW EXECUTE FUNCTION public.lancamento_produto_validar();

-- ---------- etapa que exige pagamento ----------
ALTER TABLE public.atendimento_etapas ADD COLUMN IF NOT EXISTS exige_pagamento boolean not null default false;

-- O card não passa de uma etapa que exige pagamento sem a cobrança paga;
-- voltar para etapas anteriores continua livre. Conferido no banco porque
-- recepção, enfermagem e consultório movem cards de computadores diferentes.
CREATE OR REPLACE FUNCTION public.atendimento_fluxo_trava_pagamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e_de public.atendimento_etapas;
  ordem_para integer;
BEGIN
  IF NEW.etapa_id IS NOT DISTINCT FROM OLD.etapa_id THEN
    RETURN NEW;
  END IF;
  SELECT * INTO e_de FROM public.atendimento_etapas WHERE id = OLD.etapa_id;
  IF NOT FOUND OR NOT e_de.exige_pagamento THEN
    RETURN NEW;
  END IF;
  SELECT ordem INTO ordem_para FROM public.atendimento_etapas WHERE id = NEW.etapa_id;
  IF ordem_para IS NOT NULL AND ordem_para <= e_de.ordem THEN
    RETURN NEW;
  END IF;
  IF NEW.lancamento_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.lancamentos_financeiros l WHERE l.id = NEW.lancamento_id AND l.pago) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'pagamento_pendente' USING ERRCODE = 'P0001', DETAIL = e_de.nome;
END;
$$;

DROP TRIGGER IF EXISTS trg_atendimento_fluxo_trava_pagamento ON public.atendimento_fluxo;

CREATE TRIGGER trg_atendimento_fluxo_trava_pagamento BEFORE UPDATE OF etapa_id ON public.atendimento_fluxo
  FOR EACH ROW EXECUTE FUNCTION public.atendimento_fluxo_trava_pagamento();

-- Produto padrão: todo card que entra no fluxo nasce com a cobrança em aberto
-- (os agendados ainda sem card mostram o valor previsto no kanban), feito no
-- banco porque a secretária, a enfermagem e o link público também criam cards.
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
  SELECT * INTO p FROM public.servicos_produtos WHERE user_id = NEW.id_medico AND padrao AND ativo LIMIT 1;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.lancamentos_financeiros (
    user_id, tipo, origem, natureza, descricao, paciente_id, paciente_nome, medico, especialidade,
    data, vencimento, valor, valor_bruto, desconto, produto_id, pago, status, etiqueta
  ) VALUES (
    NEW.id_medico, 'Receita', 'consulta', 'Consulta', p.nome || ' — ' || coalesce(NEW.paciente_nome, 'Paciente'),
    NEW.paciente_id, NEW.paciente_nome, NEW.medico, NEW.especialidade,
    current_date, current_date, p.valor, p.valor, 0, p.id, false, 'A receber', 'A receber'
  ) RETURNING id INTO lanc;
  NEW.lancamento_id := lanc;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_atendimento_fluxo_cobranca_padrao ON public.atendimento_fluxo;

CREATE TRIGGER trg_atendimento_fluxo_cobranca_padrao BEFORE INSERT ON public.atendimento_fluxo
  FOR EACH ROW EXECUTE FUNCTION public.atendimento_fluxo_cobranca_padrao();

-- Situação das cobranças dos cards, para toda a equipe (a enfermagem não lê
-- lancamentos_financeiros): só valor e pago dos lançamentos ligados a cards
-- da clínica de quem pergunta.
CREATE OR REPLACE FUNCTION public.atendimento_cobrancas(p_ids uuid[])
RETURNS TABLE (id uuid, valor numeric, pago boolean, produto_id uuid, desconto numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT l.id, l.valor, l.pago, l.produto_id, l.desconto
  FROM public.lancamentos_financeiros l
  WHERE l.id = ANY (p_ids)
    AND l.user_id = public.clinica_id()
    AND EXISTS (SELECT 1 FROM public.atendimento_fluxo f WHERE f.lancamento_id = l.id AND f.id_medico = l.user_id);
$$;

REVOKE ALL ON FUNCTION public.atendimento_cobrancas(uuid[]) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.atendimento_cobrancas(uuid[]) TO authenticated;
