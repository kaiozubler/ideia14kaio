-- Timeline do paciente registra cada movimentação: agendamento (criação,
-- reagendamento, confirmação, cancelamento, falta), encaixe, chegada, entrada
-- na recepção, triagem, chamada ao consultório, mudança de etapa e saída.
--
-- Gravado por trigger (SECURITY DEFINER) com user_id = clínica, porque quem
-- move o paciente (secretária, enfermagem, link público, assistente) não é o
-- dono da timeline e a tela do médico não participa desses passos.
-- ref_type/ref_id apontam a origem: 'agendamento', 'atendimento_fluxo', 'triagem'.

CREATE OR REPLACE FUNCTION public.timeline_hora(ts timestamptz)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$ SELECT to_char(ts AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI') $$;

CREATE OR REPLACE FUNCTION public.timeline_dia(ts timestamptz)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$ SELECT to_char(ts AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') $$;

CREATE OR REPLACE FUNCTION public.timeline_registrar(
  p_paciente uuid, p_clinica uuid, p_quando timestamptz, p_tipo text, p_icone text,
  p_titulo text, p_sub text, p_ref_type text, p_ref_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_paciente IS NULL OR p_clinica IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.timeline_events (paciente_id, user_id, event_date, type, icon, title, sub, ref_type, ref_id, created_at)
  VALUES (p_paciente, p_clinica, public.timeline_dia(p_quando), p_tipo, p_icone, p_titulo, coalesce(p_sub, ''), p_ref_type, p_ref_id, p_quando);
END;
$$;

REVOKE ALL ON FUNCTION public.timeline_registrar(uuid, uuid, timestamptz, text, text, text, text, text, uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Agendamentos
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.timeline_agendamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  st text := lower(coalesce(NEW.status, ''));
  st_antigo text;
  detalhe text;
  quando text := public.timeline_dia(NEW.data_hora) || ' às ' || public.timeline_hora(NEW.data_hora);
BEGIN
  IF NEW.paciente_id IS NULL THEN
    RETURN NEW;
  END IF;
  detalhe := concat_ws(' · ',
    nullif(NEW.medico_nome, ''),
    CASE NEW.modalidade WHEN 'video' THEN 'Teleconsulta' WHEN 'presencial' THEN 'Presencial' ELSE nullif(NEW.modalidade, '') END,
    nullif(NEW.motivo, ''),
    CASE NEW.origem WHEN 'link_publico' THEN 'pelo link online' WHEN 'assistente_ia' THEN 'pelo assistente' ELSE NULL END);

  IF TG_OP = 'INSERT' OR (OLD.paciente_id IS NULL) THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-calendar-plus',
      'Consulta agendada para ' || quando, detalhe, 'agendamento', NEW.id);
    RETURN NEW;
  END IF;

  st_antigo := lower(coalesce(OLD.status, ''));
  IF NEW.data_hora IS DISTINCT FROM OLD.data_hora AND st NOT IN ('cancelado', 'cancelada', 'reagendado') THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-calendar-event',
      'Consulta remarcada para ' || quando,
      'Antes: ' || public.timeline_dia(OLD.data_hora) || ' às ' || public.timeline_hora(OLD.data_hora), 'agendamento', NEW.id);
  END IF;

  IF st IS DISTINCT FROM st_antigo THEN
    IF st = 'confirmado' THEN
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-calendar-check',
        'Consulta de ' || quando || ' confirmada', detalhe, 'agendamento', NEW.id);
    ELSIF st = 'confirmacao_enviada' THEN
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-brand-whatsapp',
        'Confirmação enviada para a consulta de ' || quando, NULL, 'agendamento', NEW.id);
    ELSIF st IN ('cancelado', 'cancelada') THEN
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-calendar-x',
        'Consulta de ' || quando || ' cancelada', detalhe, 'agendamento', NEW.id);
    ELSIF st = 'reagendado' THEN
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-calendar-event',
        'Consulta de ' || quando || ' reagendada', detalhe, 'agendamento', NEW.id);
    ELSIF st = 'faltou' THEN
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'agenda', 'ti-user-x',
        'Falta na consulta de ' || quando, detalhe, 'agendamento', NEW.id);
    ELSIF st = 'compareceu' AND NOT EXISTS (SELECT 1 FROM public.atendimento_fluxo f WHERE f.agendamento_id = NEW.id) THEN
      -- Presença marcada direto na agenda (sem kanban); pelo kanban a chegada já é registrada.
      PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'recepcao', 'ti-door-enter',
        'Compareceu à consulta de ' || quando, NULL, 'agendamento', NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agendamentos_timeline ON public.agendamentos;
CREATE TRIGGER trg_agendamentos_timeline AFTER INSERT OR UPDATE OF status, data_hora, paciente_id ON public.agendamentos
  FOR EACH ROW EXECUTE FUNCTION public.timeline_agendamento();

-- ---------------------------------------------------------------------------
-- Kanban: encaixe, chegada, entrada, chamada, etapas e saída
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.timeline_fluxo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  registrou boolean := false;
  atraso integer;
  sub text;
  etapa_nome text;
BEGIN
  IF NEW.paciente_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.agendamento_id IS NULL THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, coalesce(NEW.chegada_em, now()), 'recepcao', 'ti-clock-plus',
      'Encaixe — chegada às ' || public.timeline_hora(coalesce(NEW.chegada_em, now())),
      concat_ws(' · ', nullif(NEW.medico, ''), nullif(NEW.motivo, '')), 'atendimento_fluxo', NEW.id);
    RETURN NEW;
  END IF;

  IF NEW.chegada_em IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.chegada_em IS NULL) THEN
    sub := NULL;
    IF NEW.agendamento_id IS NOT NULL THEN
      atraso := round(extract(epoch FROM (NEW.chegada_em - NEW.agendado_para)) / 60);
      sub := 'Agendado para ' || public.timeline_hora(NEW.agendado_para) ||
        CASE WHEN atraso >= 5 THEN ' · ' || atraso || ' min de atraso'
             WHEN atraso <= -5 THEN ' · ' || (-atraso) || ' min antes' ELSE '' END;
    END IF;
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.chegada_em, 'recepcao', 'ti-door-enter',
      'Chegada às ' || public.timeline_hora(NEW.chegada_em), sub, 'atendimento_fluxo', NEW.id);
    registrou := true;
  END IF;

  IF NEW.entrada_em IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.entrada_em IS NULL) THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.entrada_em, 'recepcao', 'ti-id-badge-2',
      'Entrada na recepção às ' || public.timeline_hora(NEW.entrada_em), nullif(NEW.convenio, ''), 'atendimento_fluxo', NEW.id);
    registrou := true;
  END IF;

  IF NEW.chamado_em IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.chamado_em IS DISTINCT FROM NEW.chamado_em) THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.chamado_em, 'recepcao', 'ti-stethoscope',
      'Chamado para o consultório às ' || public.timeline_hora(NEW.chamado_em), nullif(NEW.medico, ''), 'atendimento_fluxo', NEW.id);
    registrou := true;
  END IF;

  IF NEW.finalizado_em IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.finalizado_em IS NULL) THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.finalizado_em, 'recepcao', 'ti-door-exit',
      'Saída — atendimento finalizado às ' || public.timeline_hora(NEW.finalizado_em),
      CASE WHEN NEW.chegada_em IS NOT NULL THEN
        'Tempo na clínica: ' || round(extract(epoch FROM (NEW.finalizado_em - NEW.chegada_em)) / 60) || ' min' END,
      'atendimento_fluxo', NEW.id);
    registrou := true;
  END IF;

  IF NEW.faltou_em IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.faltou_em IS NULL) AND NEW.agendamento_id IS NULL THEN
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.faltou_em, 'recepcao', 'ti-user-x',
      'Saiu sem atendimento às ' || public.timeline_hora(NEW.faltou_em), NULL, 'atendimento_fluxo', NEW.id);
    registrou := true;
  END IF;

  -- Mudança de etapa: só quando não veio junto de uma ação já registrada
  -- (chegada, chamada...), inclusive na atualização separada que o kanban faz
  -- logo em seguida para mover o card.
  IF TG_OP = 'UPDATE' AND NEW.etapa_id IS DISTINCT FROM OLD.etapa_id AND NOT registrou
     AND NOT EXISTS (
       SELECT 1 FROM public.timeline_events t
        WHERE t.ref_type = 'atendimento_fluxo' AND t.ref_id = NEW.id AND t.created_at > now() - interval '1 minute'
     ) THEN
    SELECT nome INTO etapa_nome FROM public.atendimento_etapas WHERE id = NEW.etapa_id;
    PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, now(), 'recepcao', 'ti-arrows-right',
      'Movido para ' || coalesce(etapa_nome, 'outra etapa') || ' às ' || public.timeline_hora(now()), NULL, 'atendimento_fluxo', NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_atendimento_fluxo_timeline ON public.atendimento_fluxo;
CREATE TRIGGER trg_atendimento_fluxo_timeline AFTER INSERT OR UPDATE ON public.atendimento_fluxo
  FOR EACH ROW EXECUTE FUNCTION public.timeline_fluxo();

-- ---------------------------------------------------------------------------
-- Triagem
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.timeline_triagem_resumo(t public.triagens)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT concat_ws(' · ',
    CASE WHEN t.pa_sistolica IS NOT NULL AND t.pa_diastolica IS NOT NULL THEN 'PA ' || t.pa_sistolica || '/' || t.pa_diastolica END,
    CASE WHEN t.fc IS NOT NULL THEN 'FC ' || t.fc END,
    CASE WHEN t.spo2 IS NOT NULL THEN 'SpO₂ ' || t.spo2 || '%' END,
    CASE WHEN t.temperatura IS NOT NULL THEN replace(t.temperatura::text, '.', ',') || ' °C' END,
    CASE WHEN t.dor IS NOT NULL THEN 'Dor ' || t.dor || '/10' END,
    nullif(left(t.queixa_principal, 120), ''),
    t.profissional_nome || coalesce(', ' || nullif(t.profissional_registro, ''), ''))
$$;

CREATE OR REPLACE FUNCTION public.timeline_triagem()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.timeline_registrar(NEW.paciente_id, NEW.id_medico, NEW.realizado_em, 'triagem', 'ti-heart-rate-monitor',
    'Triagem às ' || public.timeline_hora(NEW.realizado_em) ||
      CASE NEW.risco WHEN 'vermelho' THEN ' — emergência' WHEN 'laranja' THEN ' — muito urgente'
        WHEN 'amarelo' THEN ' — urgente' WHEN 'verde' THEN ' — pouco urgente' WHEN 'azul' THEN ' — não urgente' ELSE '' END,
    public.timeline_triagem_resumo(NEW), 'triagem', NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_triagens_timeline ON public.triagens;
CREATE TRIGGER trg_triagens_timeline AFTER INSERT ON public.triagens
  FOR EACH ROW EXECUTE FUNCTION public.timeline_triagem();

-- ---------------------------------------------------------------------------
-- Histórico já existente entra na timeline (na data em que aconteceu)
-- ---------------------------------------------------------------------------

INSERT INTO public.timeline_events (paciente_id, user_id, event_date, type, icon, title, sub, ref_type, ref_id, created_at)
SELECT a.paciente_id, a.id_medico, public.timeline_dia(a.created_at), 'agenda', 'ti-calendar-plus',
       'Consulta agendada para ' || public.timeline_dia(a.data_hora) || ' às ' || public.timeline_hora(a.data_hora),
       concat_ws(' · ', nullif(a.medico_nome, ''), nullif(a.motivo, '')), 'agendamento', a.id, a.created_at
  FROM public.agendamentos a
 WHERE a.paciente_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.timeline_events t WHERE t.ref_type = 'agendamento' AND t.ref_id = a.id);

INSERT INTO public.timeline_events (paciente_id, user_id, event_date, type, icon, title, sub, ref_type, ref_id, created_at)
SELECT a.paciente_id, a.id_medico, public.timeline_dia(a.updated_at), 'agenda',
       CASE lower(a.status) WHEN 'faltou' THEN 'ti-user-x' ELSE 'ti-calendar-x' END,
       CASE lower(a.status) WHEN 'faltou' THEN 'Falta na consulta de ' ELSE 'Consulta cancelada: ' END
         || public.timeline_dia(a.data_hora) || ' às ' || public.timeline_hora(a.data_hora),
       '', 'agendamento', a.id, a.updated_at
  FROM public.agendamentos a
 WHERE a.paciente_id IS NOT NULL AND lower(a.status) IN ('faltou', 'cancelado', 'cancelada');

INSERT INTO public.timeline_events (paciente_id, user_id, event_date, type, icon, title, sub, ref_type, ref_id, created_at)
SELECT f.paciente_id, f.id_medico, public.timeline_dia(e.quando), 'recepcao', e.icone, e.titulo || public.timeline_hora(e.quando), '',
       'atendimento_fluxo', f.id, e.quando
  FROM public.atendimento_fluxo f
  CROSS JOIN LATERAL (VALUES
    (f.chegada_em, 'ti-door-enter', CASE WHEN f.agendamento_id IS NULL THEN 'Encaixe — chegada às ' ELSE 'Chegada às ' END),
    (f.entrada_em, 'ti-id-badge-2', 'Entrada na recepção às '),
    (f.chamado_em, 'ti-stethoscope', 'Chamado para o consultório às '),
    (f.finalizado_em, 'ti-door-exit', 'Saída — atendimento finalizado às ')
  ) AS e(quando, icone, titulo)
 WHERE f.paciente_id IS NOT NULL AND e.quando IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.timeline_events t WHERE t.ref_type = 'atendimento_fluxo' AND t.ref_id = f.id);

INSERT INTO public.timeline_events (paciente_id, user_id, event_date, type, icon, title, sub, ref_type, ref_id, created_at)
SELECT t.paciente_id, t.id_medico, public.timeline_dia(t.realizado_em), 'triagem', 'ti-heart-rate-monitor',
       'Triagem às ' || public.timeline_hora(t.realizado_em), public.timeline_triagem_resumo(t), 'triagem', t.id, t.realizado_em
  FROM public.triagens t
 WHERE NOT EXISTS (SELECT 1 FROM public.timeline_events e WHERE e.ref_type = 'triagem' AND e.ref_id = t.id);
