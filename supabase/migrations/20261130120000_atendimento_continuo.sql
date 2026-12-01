-- Atendimento contínuo: agendamento → triagem → consulta no mesmo registro.
--
-- Todo agendamento (ou encaixe do kanban) com paciente vinculado já nasce com
-- um atendimento (public.consulta) em rascunho, marcado pela coluna
-- `situacao`:
--   agendado  criado pela agenda/encaixe, ainda sem triagem
--   triado    recebeu a triagem
--   null      o médico já deu entrada (rascunho comum) ou finalizou
-- O registro continua com acao = 'Rascunho' até o "Salvar e finalizar", então
-- versões, bloqueio de exclusão, contagens e exportação seguem iguais.
--
-- A triagem grava em cima do atendimento: triagens.consulta_id aponta para ele
-- e consulta.triagem_id guarda a triagem vigente (a última feita).
--
-- Tudo é feito por trigger (SECURITY DEFINER) porque quem agenda e quem faz a
-- triagem (secretária, enfermagem, link público) não lê nem grava `consulta`.

ALTER TABLE public.consulta
  ADD COLUMN IF NOT EXISTS situacao text CHECK (situacao IN ('agendado', 'triado')),
  ADD COLUMN IF NOT EXISTS agendamento_id uuid REFERENCES public.agendamentos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS agendado_para timestamptz,
  ADD COLUMN IF NOT EXISTS chegada_em timestamptz,
  ADD COLUMN IF NOT EXISTS triagem_id uuid REFERENCES public.triagens(id) ON DELETE SET NULL;

-- Um atendimento por agendamento.
CREATE UNIQUE INDEX IF NOT EXISTS consulta_agendamento_uidx
  ON public.consulta (agendamento_id) WHERE agendamento_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS consulta_situacao_idx
  ON public.consulta (paciente_id, situacao) WHERE situacao IS NOT NULL;

ALTER TABLE public.triagens
  ADD COLUMN IF NOT EXISTS consulta_id uuid REFERENCES public.consulta(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS triagens_consulta_idx ON public.triagens (consulta_id);

-- Finalizado nunca fica agendado/triado, e com triagem nunca volta a "agendado".
-- (Descartar o rascunho de um atendimento pré-criado devolve-o a
-- agendado/triado em vez de excluí-lo, para não perder agenda e triagem.)
CREATE OR REPLACE FUNCTION public.consulta_situacao_guardar()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF coalesce(NEW.acao, '') <> 'Rascunho' THEN
    NEW.situacao := NULL;
  ELSIF NEW.situacao = 'agendado' AND NEW.triagem_id IS NOT NULL THEN
    NEW.situacao := 'triado';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_consulta_situacao ON public.consulta;
CREATE TRIGGER trg_consulta_situacao BEFORE INSERT OR UPDATE ON public.consulta
  FOR EACH ROW EXECUTE FUNCTION public.consulta_situacao_guardar();

-- ---------------------------------------------------------------------------
-- Agendamento → atendimento pré-criado
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.consulta_sincronizar_agendamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inativo boolean;
  existente public.consulta%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Só some o que ninguém tocou; com triagem ou iniciado, fica (FK vira null).
    DELETE FROM public.consulta
     WHERE agendamento_id = OLD.id AND situacao = 'agendado' AND acao = 'Rascunho';
    RETURN OLD;
  END IF;

  inativo := lower(coalesce(NEW.status, '')) IN ('cancelado', 'cancelada', 'reagendado', 'faltou');

  SELECT * INTO existente FROM public.consulta WHERE agendamento_id = NEW.id;

  IF FOUND THEN
    IF inativo THEN
      IF existente.situacao = 'agendado' AND existente.acao = 'Rascunho' THEN
        DELETE FROM public.consulta WHERE id = existente.id;
      END IF;
    ELSIF existente.situacao IS NOT NULL THEN
      UPDATE public.consulta
         SET agendado_para = NEW.data_hora,
             started_at = NEW.data_hora,
             title = 'Consulta — ' || to_char(NEW.data_hora AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY'),
             paciente_id = CASE WHEN existente.situacao = 'agendado' AND NEW.paciente_id IS NOT NULL
                                THEN NEW.paciente_id ELSE existente.paciente_id END
       WHERE id = existente.id
         AND (agendado_para IS DISTINCT FROM NEW.data_hora
              OR (existente.situacao = 'agendado' AND NEW.paciente_id IS NOT NULL AND paciente_id IS DISTINCT FROM NEW.paciente_id));
    END IF;
    RETURN NEW;
  END IF;

  IF inativo OR NEW.paciente_id IS NULL THEN
    RETURN NEW;
  END IF;
  -- Agenda já atendida (histórico) não ganha atendimento em aberto.
  IF lower(coalesce(NEW.status, '')) = 'atendido' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.consulta
    (paciente_id, id_medico, started_at, title, acao, resumo, situacao, agendamento_id, agendado_para)
  VALUES
    (NEW.paciente_id, NEW.id_medico, NEW.data_hora,
     'Consulta — ' || to_char(NEW.data_hora AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY'),
     'Rascunho', 'Atendimento agendado.', 'agendado', NEW.id, NEW.data_hora)
  ON CONFLICT (agendamento_id) WHERE agendamento_id IS NOT NULL DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agendamentos_consulta ON public.agendamentos;
CREATE TRIGGER trg_agendamentos_consulta AFTER INSERT OR UPDATE OF status, data_hora, paciente_id ON public.agendamentos
  FOR EACH ROW EXECUTE FUNCTION public.consulta_sincronizar_agendamento();

DROP TRIGGER IF EXISTS trg_agendamentos_consulta_excluir ON public.agendamentos;
CREATE TRIGGER trg_agendamentos_consulta_excluir BEFORE DELETE ON public.agendamentos
  FOR EACH ROW EXECUTE FUNCTION public.consulta_sincronizar_agendamento();

-- ---------------------------------------------------------------------------
-- Card do kanban → atendimento (encaixe cria; agenda reaproveita) + chegada
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.atendimento_fluxo_vincular_consulta()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.consulta_id IS NULL THEN
    IF NEW.agendamento_id IS NOT NULL THEN
      SELECT id INTO NEW.consulta_id FROM public.consulta WHERE agendamento_id = NEW.agendamento_id;
    ELSIF TG_OP = 'INSERT' AND NEW.paciente_id IS NOT NULL THEN
      -- Encaixe: o paciente chegou sem agenda, o atendimento nasce agora.
      INSERT INTO public.consulta
        (paciente_id, id_medico, started_at, title, acao, resumo, situacao, agendado_para, chegada_em)
      VALUES
        (NEW.paciente_id, NEW.id_medico, NEW.agendado_para,
         'Consulta — ' || to_char(NEW.agendado_para AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY'),
         'Rascunho', 'Encaixe.', 'agendado', NEW.agendado_para, coalesce(NEW.chegada_em, now()))
      RETURNING id INTO NEW.consulta_id;
    END IF;
  END IF;

  IF NEW.consulta_id IS NOT NULL AND NEW.chegada_em IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.chegada_em IS DISTINCT FROM NEW.chegada_em OR OLD.consulta_id IS DISTINCT FROM NEW.consulta_id) THEN
    UPDATE public.consulta SET chegada_em = NEW.chegada_em
     WHERE id = NEW.consulta_id AND chegada_em IS DISTINCT FROM NEW.chegada_em AND acao = 'Rascunho';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_atendimento_fluxo_consulta ON public.atendimento_fluxo;
CREATE TRIGGER trg_atendimento_fluxo_consulta BEFORE INSERT OR UPDATE OF consulta_id, chegada_em, agendamento_id ON public.atendimento_fluxo
  FOR EACH ROW EXECUTE FUNCTION public.atendimento_fluxo_vincular_consulta();

-- ---------------------------------------------------------------------------
-- Triagem grava em cima do atendimento
-- ---------------------------------------------------------------------------

-- BEFORE (nome antes de zz_prontuario_versao) para a versão já sair com o vínculo.
CREATE OR REPLACE FUNCTION public.triagens_vincular_consulta()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f_consulta uuid;
  f_agendamento uuid;
BEGIN
  IF NEW.consulta_id IS NULL THEN
    IF NEW.fluxo_id IS NOT NULL THEN
      SELECT consulta_id, agendamento_id INTO f_consulta, f_agendamento
        FROM public.atendimento_fluxo WHERE id = NEW.fluxo_id;
      NEW.consulta_id := f_consulta;
      IF NEW.consulta_id IS NULL AND f_agendamento IS NOT NULL THEN
        SELECT id INTO NEW.consulta_id FROM public.consulta WHERE agendamento_id = f_agendamento;
      END IF;
    END IF;
    IF NEW.consulta_id IS NULL AND NEW.agendamento_id IS NOT NULL THEN
      SELECT id INTO NEW.consulta_id FROM public.consulta WHERE agendamento_id = NEW.agendamento_id;
    END IF;
  END IF;

  -- O vínculo vale só para um atendimento do mesmo paciente e da mesma clínica.
  IF NEW.consulta_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.consulta c
     WHERE c.id = NEW.consulta_id AND c.paciente_id = NEW.paciente_id AND c.id_medico = NEW.id_medico
  ) THEN
    NEW.consulta_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_triagens_vincular_consulta ON public.triagens;
CREATE TRIGGER trg_triagens_vincular_consulta BEFORE INSERT OR UPDATE OF consulta_id ON public.triagens
  FOR EACH ROW EXECUTE FUNCTION public.triagens_vincular_consulta();

CREATE OR REPLACE FUNCTION public.triagens_marcar_consulta()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.consulta_id IS NOT NULL THEN
    UPDATE public.consulta
       SET triagem_id = NEW.id,
           situacao = CASE WHEN situacao = 'agendado' THEN 'triado' ELSE situacao END,
           chegada_em = coalesce(chegada_em, NEW.realizado_em)
     WHERE id = NEW.consulta_id AND acao = 'Rascunho';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_triagens_marcar_consulta ON public.triagens;
CREATE TRIGGER trg_triagens_marcar_consulta AFTER INSERT OR UPDATE OF consulta_id ON public.triagens
  FOR EACH ROW EXECUTE FUNCTION public.triagens_marcar_consulta();

-- ---------------------------------------------------------------------------
-- Agendamentos de hoje em diante já existentes ganham o atendimento
-- ---------------------------------------------------------------------------

INSERT INTO public.consulta
  (paciente_id, id_medico, started_at, title, acao, resumo, situacao, agendamento_id, agendado_para)
SELECT a.paciente_id, a.id_medico, a.data_hora,
       'Consulta — ' || to_char(a.data_hora AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY'),
       'Rascunho', 'Atendimento agendado.', 'agendado', a.id, a.data_hora
  FROM public.agendamentos a
 WHERE a.paciente_id IS NOT NULL
   AND a.data_hora >= (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')
   AND lower(coalesce(a.status, '')) NOT IN ('cancelado', 'cancelada', 'reagendado', 'faltou', 'atendido')
   AND NOT EXISTS (SELECT 1 FROM public.consulta c WHERE c.agendamento_id = a.id)
ON CONFLICT (agendamento_id) WHERE agendamento_id IS NOT NULL DO NOTHING;

-- Cards de hoje já materializados apontam para o atendimento da sua agenda.
UPDATE public.atendimento_fluxo f
   SET consulta_id = c.id
  FROM public.consulta c
 WHERE f.consulta_id IS NULL AND f.agendamento_id IS NOT NULL AND c.agendamento_id = f.agendamento_id;
