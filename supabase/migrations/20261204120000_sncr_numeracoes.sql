-- NUMERAÇÃO SNCR (Anvisa, RDC nº 1.000/2025)
-- Números obtidos pela API do SNCR na sessão gov.br do próprio prescritor
-- (public/sncr.js + public/sncr-retorno.html). A numeração fica ligada ao CPF
-- do médico, por isso cada linha pertence ao login que a solicitou
-- (auth.uid()), não à clínica: secretárias e enfermeiros não leem nem usam.
--
-- Tipos: NRA, NRB, NRB2, NRR, NRT (notificações, até 50 por dia por tipo)
--        RCE, RET (controle especial / sujeita a retenção, blocos de 1.000).
-- Ambiente: 'hmg' (treinamento, números sem valor) ou 'prd'. Números de
-- homologação nunca podem ir para um documento real; quem reserva sempre
-- informa o ambiente.
--
-- A tabela já existia no banco (criada fora do repositório); este arquivo
-- versiona a estrutura de forma idempotente.

CREATE TABLE IF NOT EXISTS public.sncr_numeracoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ambiente text not null,
  tipo text not null,
  conselho text not null,
  uf text not null,
  documento_conselho text not null,
  numero text not null,
  status text not null default 'disponivel',
  reservado_em timestamptz,
  usado_em timestamptz,
  uso jsonb,
  created_at timestamptz not null default now()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sncr_numeracoes_ambiente_chk') THEN
    ALTER TABLE public.sncr_numeracoes ADD CONSTRAINT sncr_numeracoes_ambiente_chk
      CHECK (ambiente IN ('hmg', 'prd')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sncr_numeracoes_tipo_chk') THEN
    ALTER TABLE public.sncr_numeracoes ADD CONSTRAINT sncr_numeracoes_tipo_chk
      CHECK (tipo IN ('NRA', 'NRB', 'NRB2', 'NRR', 'NRT', 'RCE', 'RET')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sncr_numeracoes_status_chk') THEN
    ALTER TABLE public.sncr_numeracoes ADD CONSTRAINT sncr_numeracoes_status_chk
      CHECK (status IN ('disponivel', 'reservado', 'usado', 'cancelado')) NOT VALID;
  END IF;
END $$;

-- Um número do SNCR é único no ambiente; repetir o registro não duplica.
CREATE UNIQUE INDEX IF NOT EXISTS sncr_numeracoes_numero_uidx
  ON public.sncr_numeracoes (ambiente, tipo, numero);
CREATE INDEX IF NOT EXISTS sncr_numeracoes_saldo_idx
  ON public.sncr_numeracoes (user_id, ambiente, tipo, status, created_at);

ALTER TABLE public.sncr_numeracoes ENABLE ROW LEVEL SECURITY;

-- Leitura só do dono; escrita só pelas funções abaixo.
DROP POLICY IF EXISTS sncr_numeracoes_dono_le ON public.sncr_numeracoes;
CREATE POLICY sncr_numeracoes_dono_le ON public.sncr_numeracoes
  FOR SELECT TO authenticated USING (user_id = auth.uid());
REVOKE INSERT, UPDATE, DELETE ON public.sncr_numeracoes FROM anon, authenticated;
GRANT SELECT ON public.sncr_numeracoes TO authenticated;

-- As versões criadas fora do repositório podem ter outra ordem de parâmetros,
-- o que impede CREATE OR REPLACE: remove todas antes de recriar.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS assinatura FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public'
             AND p.proname IN ('sncr_registrar_numeracoes', 'sncr_reservar_numero', 'sncr_concluir_numero')
  LOOP
    EXECUTE 'DROP FUNCTION ' || r.assinatura;
  END LOOP;
END $$;

-- Registra os números devolvidos pelo SNCR: lista (notificações) ou
-- intervalo início–fim (RCE/RET, 1.000 números). Devolve quantos entraram.
CREATE OR REPLACE FUNCTION public.sncr_registrar_numeracoes(
  p_ambiente text,
  p_tipo text,
  p_conselho text,
  p_uf text,
  p_documento text,
  p_numeros text[] DEFAULT NULL,
  p_inicio text DEFAULT NULL,
  p_fim text DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_numeros text[];
  v_pref_ini text; v_pref_fim text;
  v_seq_ini bigint; v_seq_fim bigint; v_digitos int;
  v_qtd integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'não autenticado' USING errcode = '42501'; END IF;
  IF public.acesso_bloqueado(v_uid) THEN RAISE EXCEPTION 'acesso suspenso' USING errcode = '42501'; END IF;
  IF p_ambiente NOT IN ('hmg', 'prd') THEN RAISE EXCEPTION 'ambiente inválido'; END IF;
  IF p_tipo NOT IN ('NRA', 'NRB', 'NRB2', 'NRR', 'NRT', 'RCE', 'RET') THEN RAISE EXCEPTION 'tipo inválido'; END IF;
  IF p_conselho NOT IN ('CRM', 'CRMV', 'CRO') THEN RAISE EXCEPTION 'conselho inválido'; END IF;
  IF coalesce(p_uf, '') !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'UF inválida'; END IF;
  IF coalesce(trim(p_documento), '') = '' OR length(p_documento) > 20 THEN RAISE EXCEPTION 'documento inválido'; END IF;

  IF p_tipo IN ('RCE', 'RET') THEN
    IF p_inicio IS NULL OR p_fim IS NULL THEN RAISE EXCEPTION 'intervalo ausente'; END IF;
    v_pref_ini := substring(p_inicio from '^(.*[^0-9])[0-9]+$');
    v_pref_fim := substring(p_fim from '^(.*[^0-9])[0-9]+$');
    IF v_pref_ini IS NULL OR v_pref_ini IS DISTINCT FROM v_pref_fim THEN RAISE EXCEPTION 'intervalo inválido'; END IF;
    v_digitos := length(p_inicio) - length(v_pref_ini);
    v_seq_ini := substring(p_inicio from '([0-9]+)$')::bigint;
    v_seq_fim := substring(p_fim from '([0-9]+)$')::bigint;
    IF v_seq_fim < v_seq_ini OR v_seq_fim - v_seq_ini >= 1000 THEN RAISE EXCEPTION 'intervalo inválido'; END IF;
    SELECT array_agg(v_pref_ini || lpad(s::text, v_digitos, '0') ORDER BY s)
      INTO v_numeros FROM generate_series(v_seq_ini, v_seq_fim) s;
  ELSE
    SELECT array_agg(DISTINCT trim(n)) INTO v_numeros
      FROM unnest(coalesce(p_numeros, '{}')) n WHERE trim(n) <> '';
    IF coalesce(array_length(v_numeros, 1), 0) = 0 THEN RAISE EXCEPTION 'nenhum número informado'; END IF;
    IF array_length(v_numeros, 1) > 50 THEN RAISE EXCEPTION 'mais de 50 números'; END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM unnest(v_numeros) n WHERE length(n) > 40) THEN RAISE EXCEPTION 'número inválido'; END IF;

  INSERT INTO public.sncr_numeracoes (user_id, ambiente, tipo, conselho, uf, documento_conselho, numero)
  SELECT v_uid, p_ambiente, p_tipo, p_conselho, p_uf, trim(p_documento), n FROM unnest(v_numeros) n
  ON CONFLICT (ambiente, tipo, numero) DO NOTHING;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  RETURN v_qtd;
END;
$$;

-- Reserva o número disponível mais antigo do médico para um documento.
-- Dois cliques simultâneos nunca pegam o mesmo número (SKIP LOCKED).
CREATE OR REPLACE FUNCTION public.sncr_reservar_numero(p_ambiente text, p_tipo text)
RETURNS TABLE (id uuid, numero text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'não autenticado' USING errcode = '42501'; END IF;
  IF public.acesso_bloqueado(v_uid) THEN RAISE EXCEPTION 'acesso suspenso' USING errcode = '42501'; END IF;
  RETURN QUERY
  UPDATE public.sncr_numeracoes s
     SET status = 'reservado', reservado_em = now()
   WHERE s.id = (
     SELECT x.id FROM public.sncr_numeracoes x
      WHERE x.user_id = v_uid AND x.ambiente = p_ambiente AND x.tipo = p_tipo AND x.status = 'disponivel'
      ORDER BY x.created_at, x.numero
      LIMIT 1
      FOR UPDATE SKIP LOCKED)
  RETURNING s.id, s.numero;
END;
$$;

-- Conclui uma reserva: 'usado' (documento emitido), 'cancelado' (número
-- inutilizado) ou 'disponivel' (a emissão falhou antes de o número sair).
-- Um número usado ou cancelado nunca volta.
CREATE OR REPLACE FUNCTION public.sncr_concluir_numero(p_id uuid, p_status text, p_uso jsonb DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_atual text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'não autenticado' USING errcode = '42501'; END IF;
  IF p_status NOT IN ('usado', 'cancelado', 'disponivel') THEN RAISE EXCEPTION 'status inválido'; END IF;
  SELECT status INTO v_atual FROM public.sncr_numeracoes WHERE id = p_id AND user_id = v_uid FOR UPDATE;
  IF v_atual IS NULL THEN RAISE EXCEPTION 'número não encontrado'; END IF;
  IF v_atual <> 'reservado' THEN RAISE EXCEPTION 'número não está reservado (%)', v_atual; END IF;
  UPDATE public.sncr_numeracoes
     SET status = p_status,
         usado_em = CASE WHEN p_status = 'disponivel' THEN NULL ELSE now() END,
         reservado_em = CASE WHEN p_status = 'disponivel' THEN NULL ELSE reservado_em END,
         uso = CASE WHEN p_status = 'disponivel' THEN NULL ELSE p_uso END
   WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sncr_registrar_numeracoes(text, text, text, text, text, text[], text, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.sncr_reservar_numero(text, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.sncr_concluir_numero(uuid, text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sncr_registrar_numeracoes(text, text, text, text, text, text[], text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sncr_reservar_numero(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sncr_concluir_numero(uuid, text, jsonb) TO authenticated;
