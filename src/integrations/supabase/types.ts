export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      acessos_bloqueados: {
        Row: {
          bloqueado_em: string
          bloqueado_por: string | null
          motivo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bloqueado_em?: string
          bloqueado_por?: string | null
          motivo?: string | null
          user_id: string
        }
        Update: {
          bloqueado_em?: string
          bloqueado_por?: string | null
          motivo?: string | null
          user_id?: string
        }
        Relationships: []
      }
      agenda_medicos: {
        Row: {
          ativo: boolean
          clinica_id: string
          created_at: string
          duracao_min: number
          especialidade: string | null
          horarios: Json | null
          id: string
          nome: string
          responsavel: boolean
          rqe: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          clinica_id: string
          created_at?: string
          duracao_min?: number
          especialidade?: string | null
          horarios?: Json | null
          id?: string
          nome: string
          responsavel?: boolean
          rqe?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          clinica_id?: string
          created_at?: string
          duracao_min?: number
          especialidade?: string | null
          horarios?: Json | null
          id?: string
          nome?: string
          responsavel?: boolean
          rqe?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      agenda_online_config: {
        Row: {
          antecedencia_horas: number
          ativo: boolean
          clinica_id: string
          created_at: string
          horarios: NonNullable<Json>
          janela_dias: number
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          antecedencia_horas?: number
          ativo?: boolean
          clinica_id: string
          created_at?: string
          horarios?: NonNullable<Json>
          janela_dias?: number
          token?: string
          updated_at?: string
        }
        Update: {
          antecedencia_horas?: number
          ativo?: boolean
          clinica_id?: string
          created_at?: string
          horarios?: NonNullable<Json>
          janela_dias?: number
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      agenda_online_tentativas: {
        Row: {
          clinica_id: string
          criado_em: string
          id: number
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          clinica_id: string
          criado_em?: string
          id?: never
          ip_hash: string
        }
        Update: {
          clinica_id?: string
          criado_em?: string
          id?: never
          ip_hash?: string
        }
        Relationships: []
      }
      agendamentos: {
        Row: {
          agenda_medico_id: string | null
          cpf: string | null
          created_at: string
          data_hora: string
          duracao_min: number
          especialidade: string | null
          id: string
          id_medico: string
          medico_nome: string | null
          modalidade: string
          motivo: string | null
          observacoes: string | null
          origem: string | null
          paciente_id: string | null
          paciente_nome: string | null
          status: string
          telefone: string | null
          tipo: string | null
          updated_at: string
          video_link_enviado_em: string | null
          video_room_name: string | null
          video_room_url: string | null
        }
        ComputedFields: never
        Insert: {
          agenda_medico_id?: string | null
          cpf?: string | null
          created_at?: string
          data_hora: string
          duracao_min?: number
          especialidade?: string | null
          id?: string
          id_medico: string
          medico_nome?: string | null
          modalidade?: string
          motivo?: string | null
          observacoes?: string | null
          origem?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          status?: string
          telefone?: string | null
          tipo?: string | null
          updated_at?: string
          video_link_enviado_em?: string | null
          video_room_name?: string | null
          video_room_url?: string | null
        }
        Update: {
          agenda_medico_id?: string | null
          cpf?: string | null
          created_at?: string
          data_hora?: string
          duracao_min?: number
          especialidade?: string | null
          id?: string
          id_medico?: string
          medico_nome?: string | null
          modalidade?: string
          motivo?: string | null
          observacoes?: string | null
          origem?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          status?: string
          telefone?: string | null
          tipo?: string | null
          updated_at?: string
          video_link_enviado_em?: string | null
          video_room_name?: string | null
          video_room_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_agenda_medico_id_fkey"
            columns: ["agenda_medico_id"]
            isOneToOne: false
            referencedRelation: "agenda_medicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "agendamentos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      anamnese_models: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          prompt: string
          readonly: boolean
          sources: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          prompt: string
          readonly?: boolean
          sources?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          prompt?: string
          readonly?: boolean
          sources?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      apresentacao_legivel: {
        Row: {
          apresentacao: string
          created_at: string
          posologia_padrao: string | null
          texto_simplificado: string
        }
        ComputedFields: never
        Insert: {
          apresentacao: string
          created_at?: string
          posologia_padrao?: string | null
          texto_simplificado: string
        }
        Update: {
          apresentacao?: string
          created_at?: string
          posologia_padrao?: string | null
          texto_simplificado?: string
        }
        Relationships: []
      }
      asaas_cobrancas: {
        Row: {
          asaas_payment_id: string
          asaas_subscription_id: string | null
          assinatura_id: string | null
          atualizado_em: string
          medico_id: string | null
          metodo: string | null
          pago_em: string | null
          status: string | null
          ultimo_evento: string | null
          valor: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_payment_id: string
          asaas_subscription_id?: string | null
          assinatura_id?: string | null
          atualizado_em?: string
          medico_id?: string | null
          metodo?: string | null
          pago_em?: string | null
          status?: string | null
          ultimo_evento?: string | null
          valor?: number | null
          vencimento?: string | null
        }
        Update: {
          asaas_payment_id?: string
          asaas_subscription_id?: string | null
          assinatura_id?: string | null
          atualizado_em?: string
          medico_id?: string | null
          metodo?: string | null
          pago_em?: string | null
          status?: string | null
          ultimo_evento?: string | null
          valor?: number | null
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_cobrancas_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      assinaturas: {
        Row: {
          asaas_customer_id: string | null
          asaas_subscription_id: string | null
          cancelamento_agendado_para: string | null
          cancelamento_motivo: string | null
          cancelamento_solicitado_em: string | null
          cartao_bandeira: string | null
          cartao_final: string | null
          ciclo: string
          contratacao_id: string | null
          copiloto: number
          copiloto_ativo: boolean
          created_at: string
          dia_cobranca: number | null
          id: string
          medico_id: string
          medicos: number
          plano: string
          plano_agendado: string | null
          plano_agendado_para: string | null
          preco_mensal: number
          proxima_cobranca: string | null
          secretarias: number
          status: string
          ultimo_erro_cobranca: Json | null
          updated_at: string
          video: number
          whatsapp: number
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          cancelamento_agendado_para?: string | null
          cancelamento_motivo?: string | null
          cancelamento_solicitado_em?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          ciclo: string
          contratacao_id?: string | null
          copiloto: number
          copiloto_ativo?: boolean
          created_at?: string
          dia_cobranca?: number | null
          id?: string
          medico_id: string
          medicos: number
          plano: string
          plano_agendado?: string | null
          plano_agendado_para?: string | null
          preco_mensal: number
          proxima_cobranca?: string | null
          secretarias: number
          status?: string
          ultimo_erro_cobranca?: Json | null
          updated_at?: string
          video: number
          whatsapp: number
        }
        Update: {
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          cancelamento_agendado_para?: string | null
          cancelamento_motivo?: string | null
          cancelamento_solicitado_em?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          ciclo?: string
          contratacao_id?: string | null
          copiloto?: number
          copiloto_ativo?: boolean
          created_at?: string
          dia_cobranca?: number | null
          id?: string
          medico_id?: string
          medicos?: number
          plano?: string
          plano_agendado?: string | null
          plano_agendado_para?: string | null
          preco_mensal?: number
          proxima_cobranca?: string | null
          secretarias?: number
          status?: string
          ultimo_erro_cobranca?: Json | null
          updated_at?: string
          video?: number
          whatsapp?: number
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_contratacao_id_fkey"
            columns: ["contratacao_id"]
            isOneToOne: false
            referencedRelation: "contratacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      assinaturas_digitais: {
        Row: {
          arquivo_assinado: string | null
          bry_envelope_id: string | null
          consulta_id: string | null
          created_at: string
          documento_id: string | null
          download_url: string | null
          erro: string | null
          id: string
          paciente_email: string | null
          paciente_nome: string | null
          sign_url: string | null
          status: string
          tipo_documento: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivo_assinado?: string | null
          bry_envelope_id?: string | null
          consulta_id?: string | null
          created_at?: string
          documento_id?: string | null
          download_url?: string | null
          erro?: string | null
          id?: string
          paciente_email?: string | null
          paciente_nome?: string | null
          sign_url?: string | null
          status?: string
          tipo_documento: string
          updated_at?: string
          user_id: string
        }
        Update: {
          arquivo_assinado?: string | null
          bry_envelope_id?: string | null
          consulta_id?: string | null
          created_at?: string
          documento_id?: string | null
          download_url?: string | null
          erro?: string | null
          id?: string
          paciente_email?: string | null
          paciente_nome?: string | null
          sign_url?: string | null
          status?: string
          tipo_documento?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_digitais_consulta_id_fkey"
            columns: ["consulta_id"]
            isOneToOne: false
            referencedRelation: "consulta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_digitais_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos_paciente"
            referencedColumns: ["id"]
          },
        ]
      }
      atendimento_etapas: {
        Row: {
          acao_ao_entrar: string
          arquivada: boolean
          atalho: string
          cor: string
          created_at: string
          destinos_permitidos: string[]
          encaminhar_para: string | null
          exige_pagamento: boolean
          gatilho_cobranca: boolean
          gatilho_confirmar: boolean
          gatilho_notificar: boolean
          id: string
          id_medico: string
          limite_minutos: number | null
          nome: string
          ordem: number
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao_ao_entrar?: string
          arquivada?: boolean
          atalho?: string
          cor?: string
          created_at?: string
          destinos_permitidos?: string[]
          encaminhar_para?: string | null
          exige_pagamento?: boolean
          gatilho_cobranca?: boolean
          gatilho_confirmar?: boolean
          gatilho_notificar?: boolean
          id?: string
          id_medico?: string
          limite_minutos?: number | null
          nome: string
          ordem?: number
          tipo?: string
          updated_at?: string
        }
        Update: {
          acao_ao_entrar?: string
          arquivada?: boolean
          atalho?: string
          cor?: string
          created_at?: string
          destinos_permitidos?: string[]
          encaminhar_para?: string | null
          exige_pagamento?: boolean
          gatilho_cobranca?: boolean
          gatilho_confirmar?: boolean
          gatilho_notificar?: boolean
          id?: string
          id_medico?: string
          limite_minutos?: number | null
          nome?: string
          ordem?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "atendimento_etapas_encaminhar_para_fkey"
            columns: ["encaminhar_para"]
            isOneToOne: false
            referencedRelation: "atendimento_etapas"
            referencedColumns: ["id"]
          },
        ]
      }
      atendimento_fluxo: {
        Row: {
          agendado_para: string
          agendamento_id: string | null
          chamado_em: string | null
          chegada_em: string | null
          consulta_id: string | null
          convenio: string | null
          created_at: string
          entrada_em: string | null
          especialidade: string | null
          etapa_desde: string
          etapa_id: string
          faltou_em: string | null
          finalizado_em: string | null
          id: string
          id_medico: string
          lancamento_id: string | null
          medico: string | null
          modalidade: string | null
          motivo: string | null
          paciente_id: string | null
          paciente_nome: string | null
          risco: string | null
          triagem_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agendado_para?: string
          agendamento_id?: string | null
          chamado_em?: string | null
          chegada_em?: string | null
          consulta_id?: string | null
          convenio?: string | null
          created_at?: string
          entrada_em?: string | null
          especialidade?: string | null
          etapa_desde?: string
          etapa_id: string
          faltou_em?: string | null
          finalizado_em?: string | null
          id?: string
          id_medico?: string
          lancamento_id?: string | null
          medico?: string | null
          modalidade?: string | null
          motivo?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          risco?: string | null
          triagem_em?: string | null
          updated_at?: string
        }
        Update: {
          agendado_para?: string
          agendamento_id?: string | null
          chamado_em?: string | null
          chegada_em?: string | null
          consulta_id?: string | null
          convenio?: string | null
          created_at?: string
          entrada_em?: string | null
          especialidade?: string | null
          etapa_desde?: string
          etapa_id?: string
          faltou_em?: string | null
          finalizado_em?: string | null
          id?: string
          id_medico?: string
          lancamento_id?: string | null
          medico?: string | null
          modalidade?: string | null
          motivo?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          risco?: string | null
          triagem_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "atendimento_fluxo_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_consulta_id_fkey"
            columns: ["consulta_id"]
            isOneToOne: false
            referencedRelation: "consulta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "atendimento_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      atendimento_fluxo_eventos: {
        Row: {
          entrou_em: string
          etapa_id: string | null
          etapa_nome: string
          etapa_tipo: string
          fluxo_id: string
          id: string
          id_medico: string
          saiu_em: string | null
        }
        ComputedFields: never
        Insert: {
          entrou_em?: string
          etapa_id?: string | null
          etapa_nome: string
          etapa_tipo: string
          fluxo_id: string
          id?: string
          id_medico: string
          saiu_em?: string | null
        }
        Update: {
          entrou_em?: string
          etapa_id?: string | null
          etapa_nome?: string
          etapa_tipo?: string
          fluxo_id?: string
          id?: string
          id_medico?: string
          saiu_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atendimento_fluxo_eventos_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "atendimento_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_fluxo_eventos_fluxo_id_fkey"
            columns: ["fluxo_id"]
            isOneToOne: false
            referencedRelation: "atendimento_fluxo"
            referencedColumns: ["id"]
          },
        ]
      }
      base_conhecimento: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          descricao: string
          ias: string[] | null
          id: string
          medico_id: string | null
          nome: string
          tags: string[] | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          descricao: string
          ias?: string[] | null
          id?: string
          medico_id?: string | null
          nome: string
          tags?: string[] | null
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          descricao?: string
          ias?: string[] | null
          id?: string
          medico_id?: string | null
          nome?: string
          tags?: string[] | null
        }
        Relationships: []
      }
      base_conhecimento_itens: {
        Row: {
          base_id: string | null
          conteudo: string
          created_at: string | null
          id: string
          medico_id: string | null
          nome_original: string | null
          ordem: number | null
          perguntas_relacionadas: string | null
          status: string
          tipo: string | null
          tokens_estimados: number | null
        }
        ComputedFields: never
        Insert: {
          base_id?: string | null
          conteudo: string
          created_at?: string | null
          id?: string
          medico_id?: string | null
          nome_original?: string | null
          ordem?: number | null
          perguntas_relacionadas?: string | null
          status?: string
          tipo?: string | null
          tokens_estimados?: number | null
        }
        Update: {
          base_id?: string | null
          conteudo?: string
          created_at?: string | null
          id?: string
          medico_id?: string | null
          nome_original?: string | null
          ordem?: number | null
          perguntas_relacionadas?: string | null
          status?: string
          tipo?: string | null
          tokens_estimados?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "base_conhecimento_itens_base_id_fkey"
            columns: ["base_id"]
            isOneToOne: false
            referencedRelation: "base_conhecimento"
            referencedColumns: ["id"]
          },
        ]
      }
      base_conhecimento_sistema_itens: {
        Row: {
          ativo: boolean
          chave: string | null
          conteudo: string
          created_at: string
          hash: string | null
          id: string
          ordem: number
          origem: string
          tags: string[]
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          chave?: string | null
          conteudo: string
          created_at?: string
          hash?: string | null
          id?: string
          ordem?: number
          origem?: string
          tags?: string[]
          titulo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          chave?: string | null
          conteudo?: string
          created_at?: string
          hash?: string | null
          id?: string
          ordem?: number
          origem?: string
          tags?: string[]
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      captacao_movel_sessoes: {
        Row: {
          conectado_em: string | null
          confianca: number | null
          criado_em: string
          dispositivo: string | null
          encerrado_por: string | null
          expira_em: string
          id: string
          nivel: number
          parcial: string
          status: string
          token_hash: string
          user_id: string
          visto_em: string | null
        }
        ComputedFields: never
        Insert: {
          conectado_em?: string | null
          confianca?: number | null
          criado_em?: string
          dispositivo?: string | null
          encerrado_por?: string | null
          expira_em?: string
          id?: string
          nivel?: number
          parcial?: string
          status?: string
          token_hash: string
          user_id: string
          visto_em?: string | null
        }
        Update: {
          conectado_em?: string | null
          confianca?: number | null
          criado_em?: string
          dispositivo?: string | null
          encerrado_por?: string | null
          expira_em?: string
          id?: string
          nivel?: number
          parcial?: string
          status?: string
          token_hash?: string
          user_id?: string
          visto_em?: string | null
        }
        Relationships: []
      }
      captacao_movel_trechos: {
        Row: {
          criado_em: string
          id: number
          sessao_id: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: never
          sessao_id: string
          texto: string
          user_id: string
        }
        Update: {
          criado_em?: string
          id?: never
          sessao_id?: string
          texto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "captacao_movel_trechos_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "captacao_movel_sessoes"
            referencedColumns: ["id"]
          },
        ]
      }
      cid10: {
        Row: {
          codigo: string
          created_at: string
          descricao: string
          id: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          descricao: string
          id?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          descricao?: string
          id?: string
        }
        Relationships: []
      }
      clinica_membros: {
        Row: {
          aceito_em: string | null
          clinica_id: string
          convite_expira_em: string | null
          convite_hash: string | null
          created_at: string
          email: string
          id: string
          nome: string
          papel: string
          registro: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          clinica_id: string
          convite_expira_em?: string | null
          convite_hash?: string | null
          created_at?: string
          email: string
          id?: string
          nome: string
          papel: string
          registro?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          aceito_em?: string | null
          clinica_id?: string
          convite_expira_em?: string | null
          convite_hash?: string | null
          created_at?: string
          email?: string
          id?: string
          nome?: string
          papel?: string
          registro?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      comunicacao_whatsapp_automacoes: {
        Row: {
          confirmacao_ativo: boolean
          confirmacao_modelo_id: string | null
          documento_modelo_id: string | null
          horario_fim: string
          horario_inicio: string
          id_medico: string
          lembrete_ativo: boolean
          lembrete_horas_antes: number
          lembrete_modelo_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmacao_ativo?: boolean
          confirmacao_modelo_id?: string | null
          documento_modelo_id?: string | null
          horario_fim?: string
          horario_inicio?: string
          id_medico: string
          lembrete_ativo?: boolean
          lembrete_horas_antes?: number
          lembrete_modelo_id?: string | null
          updated_at?: string
        }
        Update: {
          confirmacao_ativo?: boolean
          confirmacao_modelo_id?: string | null
          documento_modelo_id?: string | null
          horario_fim?: string
          horario_inicio?: string
          id_medico?: string
          lembrete_ativo?: boolean
          lembrete_horas_antes?: number
          lembrete_modelo_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicacao_whatsapp_automacoes_confirmacao_modelo_id_fkey"
            columns: ["confirmacao_modelo_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_modelos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_automacoes_documento_modelo_id_fkey"
            columns: ["documento_modelo_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_modelos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_automacoes_lembrete_modelo_id_fkey"
            columns: ["lembrete_modelo_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_modelos"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicacao_whatsapp_conexoes: {
        Row: {
          access_token_cifrado: string | null
          app_secret_cifrado: string | null
          coexistencia: boolean
          coexistencia_conectada_em: string | null
          contatos_sincronizados_em: string | null
          created_at: string
          graph_api_version: string
          historico_erro: string | null
          historico_progresso: number | null
          historico_status: string | null
          id_medico: string
          messaging_limit_tier: string | null
          meta_app_id: string | null
          meta_business_id: string | null
          modelos_padrao_enviados_em: string | null
          modo: string
          nome_verificado: string | null
          nome_waba: string | null
          numero_exibicao: string | null
          phone_number_id: string | null
          pin_registro_cifrado: string | null
          quality_rating: string | null
          status: string
          testado_em: string | null
          ultimo_erro: string | null
          ultimo_evento_em: string | null
          updated_at: string
          verify_token: string
          waba_id: string | null
          webhook_assinado_em: string | null
          webhook_chave: string
          webhook_verificado_em: string | null
        }
        ComputedFields: never
        Insert: {
          access_token_cifrado?: string | null
          app_secret_cifrado?: string | null
          coexistencia?: boolean
          coexistencia_conectada_em?: string | null
          contatos_sincronizados_em?: string | null
          created_at?: string
          graph_api_version?: string
          historico_erro?: string | null
          historico_progresso?: number | null
          historico_status?: string | null
          id_medico: string
          messaging_limit_tier?: string | null
          meta_app_id?: string | null
          meta_business_id?: string | null
          modelos_padrao_enviados_em?: string | null
          modo?: string
          nome_verificado?: string | null
          nome_waba?: string | null
          numero_exibicao?: string | null
          phone_number_id?: string | null
          pin_registro_cifrado?: string | null
          quality_rating?: string | null
          status?: string
          testado_em?: string | null
          ultimo_erro?: string | null
          ultimo_evento_em?: string | null
          updated_at?: string
          verify_token?: string
          waba_id?: string | null
          webhook_assinado_em?: string | null
          webhook_chave?: string
          webhook_verificado_em?: string | null
        }
        Update: {
          access_token_cifrado?: string | null
          app_secret_cifrado?: string | null
          coexistencia?: boolean
          coexistencia_conectada_em?: string | null
          contatos_sincronizados_em?: string | null
          created_at?: string
          graph_api_version?: string
          historico_erro?: string | null
          historico_progresso?: number | null
          historico_status?: string | null
          id_medico?: string
          messaging_limit_tier?: string | null
          meta_app_id?: string | null
          meta_business_id?: string | null
          modelos_padrao_enviados_em?: string | null
          modo?: string
          nome_verificado?: string | null
          nome_waba?: string | null
          numero_exibicao?: string | null
          phone_number_id?: string | null
          pin_registro_cifrado?: string | null
          quality_rating?: string | null
          status?: string
          testado_em?: string | null
          ultimo_erro?: string | null
          ultimo_evento_em?: string | null
          updated_at?: string
          verify_token?: string
          waba_id?: string | null
          webhook_assinado_em?: string | null
          webhook_chave?: string
          webhook_verificado_em?: string | null
        }
        Relationships: []
      }
      comunicacao_whatsapp_contatos: {
        Row: {
          atualizado_em: string
          created_at: string
          id: string
          id_medico: string
          nome: string | null
          origem: string
          telefone: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          created_at?: string
          id?: string
          id_medico: string
          nome?: string | null
          origem?: string
          telefone: string
        }
        Update: {
          atualizado_em?: string
          created_at?: string
          id?: string
          id_medico?: string
          nome?: string | null
          origem?: string
          telefone?: string
        }
        Relationships: []
      }
      comunicacao_whatsapp_conversas: {
        Row: {
          created_at: string
          id: string
          id_medico: string
          nao_lidas: number
          nome_contato: string | null
          paciente_id: string | null
          responsavel: string | null
          status: string
          telefone: string
          ultima_entrada_em: string | null
          ultima_mensagem: string | null
          ultima_mensagem_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          id_medico: string
          nao_lidas?: number
          nome_contato?: string | null
          paciente_id?: string | null
          responsavel?: string | null
          status?: string
          telefone: string
          ultima_entrada_em?: string | null
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          id_medico?: string
          nao_lidas?: number
          nome_contato?: string | null
          paciente_id?: string | null
          responsavel?: string | null
          status?: string
          telefone?: string
          ultima_entrada_em?: string | null
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicacao_whatsapp_conversas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_conversas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      comunicacao_whatsapp_envios_automaticos: {
        Row: {
          agendamento_id: string
          criado_em: string
          erro: string | null
          id: string
          id_medico: string
          mensagem_id: string | null
          sucesso: boolean
          tipo: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id: string
          criado_em?: string
          erro?: string | null
          id?: string
          id_medico: string
          mensagem_id?: string | null
          sucesso?: boolean
          tipo: string
        }
        Update: {
          agendamento_id?: string
          criado_em?: string
          erro?: string | null
          id?: string
          id_medico?: string
          mensagem_id?: string | null
          sucesso?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicacao_whatsapp_envios_automaticos_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_envios_automaticos_mensagem_id_fkey"
            columns: ["mensagem_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_mensagens"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicacao_whatsapp_mensagens: {
        Row: {
          agendamento_id: string | null
          conteudo: string | null
          conversa_id: string
          criada_em: string
          direcao: string
          documento_id: string | null
          enviado_por: string | null
          erro: string | null
          id: string
          id_medico: string
          midia: Json | null
          modelo_id: string | null
          modelo_parametros: Json | null
          origem: string
          status: string
          status_em: string | null
          tipo: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          conteudo?: string | null
          conversa_id: string
          criada_em?: string
          direcao: string
          documento_id?: string | null
          enviado_por?: string | null
          erro?: string | null
          id?: string
          id_medico: string
          midia?: Json | null
          modelo_id?: string | null
          modelo_parametros?: Json | null
          origem?: string
          status?: string
          status_em?: string | null
          tipo?: string
          wa_message_id?: string | null
        }
        Update: {
          agendamento_id?: string | null
          conteudo?: string | null
          conversa_id?: string
          criada_em?: string
          direcao?: string
          documento_id?: string | null
          enviado_por?: string | null
          erro?: string | null
          id?: string
          id_medico?: string
          midia?: Json | null
          modelo_id?: string | null
          modelo_parametros?: Json | null
          origem?: string
          status?: string
          status_em?: string | null
          tipo?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comunicacao_whatsapp_mensagens_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_mensagens_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_mensagens_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos_paciente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicacao_whatsapp_mensagens_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "comunicacao_whatsapp_modelos"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicacao_whatsapp_modelos: {
        Row: {
          botoes: NonNullable<Json>
          cabecalho: Json | null
          categoria: string
          corpo: string
          corpo_exemplos: NonNullable<Json>
          created_at: string
          finalidade: string
          id: string
          id_medico: string
          idioma: string
          meta_template_id: string | null
          motivo_rejeicao: string | null
          nome: string
          origem: string
          parameter_format: string
          rodape: string | null
          sincronizado_em: string | null
          status: string
          updated_at: string
          variaveis: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          botoes?: NonNullable<Json>
          cabecalho?: Json | null
          categoria?: string
          corpo: string
          corpo_exemplos?: NonNullable<Json>
          created_at?: string
          finalidade?: string
          id?: string
          id_medico: string
          idioma?: string
          meta_template_id?: string | null
          motivo_rejeicao?: string | null
          nome: string
          origem?: string
          parameter_format?: string
          rodape?: string | null
          sincronizado_em?: string | null
          status?: string
          updated_at?: string
          variaveis?: NonNullable<Json>
        }
        Update: {
          botoes?: NonNullable<Json>
          cabecalho?: Json | null
          categoria?: string
          corpo?: string
          corpo_exemplos?: NonNullable<Json>
          created_at?: string
          finalidade?: string
          id?: string
          id_medico?: string
          idioma?: string
          meta_template_id?: string | null
          motivo_rejeicao?: string | null
          nome?: string
          origem?: string
          parameter_format?: string
          rodape?: string | null
          sincronizado_em?: string | null
          status?: string
          updated_at?: string
          variaveis?: NonNullable<Json>
        }
        Relationships: []
      }
      conceitos_clinicos: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string | null
          id: string
          rotulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao?: string | null
          id?: string
          rotulo: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string | null
          id?: string
          rotulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      consulta: {
        Row: {
          acao: string | null
          agendado_para: string | null
          agendamento_id: string | null
          anamnese_ia: string | null
          chegada_em: string | null
          created_at: string
          ended_at: string | null
          id: string
          id_medico: string
          motivo_alteracao: string | null
          nota_personal: string | null
          notas: string | null
          paciente_id: string
          resumo: string | null
          situacao: string | null
          started_at: string
          title: string | null
          triagem_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          agendado_para?: string | null
          agendamento_id?: string | null
          anamnese_ia?: string | null
          chegada_em?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          id_medico?: string
          motivo_alteracao?: string | null
          nota_personal?: string | null
          notas?: string | null
          paciente_id: string
          resumo?: string | null
          situacao?: string | null
          started_at?: string
          title?: string | null
          triagem_id?: string | null
          updated_at?: string
        }
        Update: {
          acao?: string | null
          agendado_para?: string | null
          agendamento_id?: string | null
          anamnese_ia?: string | null
          chegada_em?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          id_medico?: string
          motivo_alteracao?: string | null
          nota_personal?: string | null
          notas?: string | null
          paciente_id?: string
          resumo?: string | null
          situacao?: string | null
          started_at?: string
          title?: string | null
          triagem_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consulta_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consulta_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "consulta_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "consulta_triagem_id_fkey"
            columns: ["triagem_id"]
            isOneToOne: false
            referencedRelation: "triagens"
            referencedColumns: ["id"]
          },
        ]
      }
      consumo_mensal: {
        Row: {
          assinatura_id: string
          id: string
          mes: string
          recurso: string
          usado_adicional: number
          usado_plano: number
        }
        ComputedFields: never
        Insert: {
          assinatura_id: string
          id?: string
          mes: string
          recurso: string
          usado_adicional?: number
          usado_plano?: number
        }
        Update: {
          assinatura_id?: string
          id?: string
          mes?: string
          recurso?: string
          usado_adicional?: number
          usado_plano?: number
        }
        Relationships: [
          {
            foreignKeyName: "consumo_mensal_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      consumo_registros: {
        Row: {
          assinatura_id: string
          created_at: string
          excedente: number
          id: string
          quantidade: number
          recurso: string
          referencia: string
        }
        ComputedFields: never
        Insert: {
          assinatura_id: string
          created_at?: string
          excedente?: number
          id?: string
          quantidade?: number
          recurso: string
          referencia: string
        }
        Update: {
          assinatura_id?: string
          created_at?: string
          excedente?: number
          id?: string
          quantidade?: number
          recurso?: string
          referencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "consumo_registros_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      contratacoes: {
        Row: {
          asaas_checkout_id: string | null
          asaas_customer_id: string | null
          asaas_subscription_id: string | null
          bairro: string | null
          cep: string | null
          ciclo: string
          cidade: string | null
          cidade_ibge: string | null
          como_conheceu: string | null
          complemento: string | null
          copiloto: number
          copiloto_ativo: boolean
          created_at: string
          cupom_aplicado: Json | null
          cupom_id: string | null
          dia_cobranca: number | null
          documento: string | null
          especialidade: string | null
          estado: string | null
          financeiro: NonNullable<Json>
          financeiro_mesmo_responsavel: boolean
          id: string
          juridico: NonNullable<Json>
          juridico_mesmo_responsavel: boolean
          logradouro: string | null
          medicos: number
          nome_clinica: string | null
          numero: string | null
          pacientes_mes: string | null
          pagamento_confirmado_em: string | null
          plano: string
          preco_mensal_calculado: number | null
          responsavel_cargo: string | null
          responsavel_email: string | null
          responsavel_nome: string | null
          responsavel_telefone: string | null
          secretarias: number
          status: string
          termos_aceitos: boolean
          termos_aceitos_em: string | null
          updated_at: string
          user_id: string | null
          video: number
          whatsapp: number
        }
        ComputedFields: never
        Insert: {
          asaas_checkout_id?: string | null
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          bairro?: string | null
          cep?: string | null
          ciclo: string
          cidade?: string | null
          cidade_ibge?: string | null
          como_conheceu?: string | null
          complemento?: string | null
          copiloto: number
          copiloto_ativo?: boolean
          created_at?: string
          cupom_aplicado?: Json | null
          cupom_id?: string | null
          dia_cobranca?: number | null
          documento?: string | null
          especialidade?: string | null
          estado?: string | null
          financeiro?: NonNullable<Json>
          financeiro_mesmo_responsavel?: boolean
          id?: string
          juridico?: NonNullable<Json>
          juridico_mesmo_responsavel?: boolean
          logradouro?: string | null
          medicos: number
          nome_clinica?: string | null
          numero?: string | null
          pacientes_mes?: string | null
          pagamento_confirmado_em?: string | null
          plano: string
          preco_mensal_calculado?: number | null
          responsavel_cargo?: string | null
          responsavel_email?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          secretarias: number
          status?: string
          termos_aceitos?: boolean
          termos_aceitos_em?: string | null
          updated_at?: string
          user_id?: string | null
          video: number
          whatsapp: number
        }
        Update: {
          asaas_checkout_id?: string | null
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          bairro?: string | null
          cep?: string | null
          ciclo?: string
          cidade?: string | null
          cidade_ibge?: string | null
          como_conheceu?: string | null
          complemento?: string | null
          copiloto?: number
          copiloto_ativo?: boolean
          created_at?: string
          cupom_aplicado?: Json | null
          cupom_id?: string | null
          dia_cobranca?: number | null
          documento?: string | null
          especialidade?: string | null
          estado?: string | null
          financeiro?: NonNullable<Json>
          financeiro_mesmo_responsavel?: boolean
          id?: string
          juridico?: NonNullable<Json>
          juridico_mesmo_responsavel?: boolean
          logradouro?: string | null
          medicos?: number
          nome_clinica?: string | null
          numero?: string | null
          pacientes_mes?: string | null
          pagamento_confirmado_em?: string | null
          plano?: string
          preco_mensal_calculado?: number | null
          responsavel_cargo?: string | null
          responsavel_email?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          secretarias?: number
          status?: string
          termos_aceitos?: boolean
          termos_aceitos_em?: string | null
          updated_at?: string
          user_id?: string | null
          video?: number
          whatsapp?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratacoes_cupom_id_fkey"
            columns: ["cupom_id"]
            isOneToOne: false
            referencedRelation: "cupons"
            referencedColumns: ["id"]
          },
        ]
      }
      creditos_adicionais: {
        Row: {
          asaas_checkout_id: string | null
          assinatura_id: string
          consumido: number
          created_at: string
          id: string
          quantidade: number
          recurso: string
          status: string
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          asaas_checkout_id?: string | null
          assinatura_id: string
          consumido?: number
          created_at?: string
          id?: string
          quantidade: number
          recurso: string
          status?: string
          valor_pago?: number | null
        }
        Update: {
          asaas_checkout_id?: string | null
          assinatura_id?: string
          consumido?: number
          created_at?: string
          id?: string
          quantidade?: number
          recurso?: string
          status?: string
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "creditos_adicionais_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_auditoria: {
        Row: {
          acao: string
          alvo: string | null
          ator: string
          criado_em: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          acao: string
          alvo?: string | null
          ator: string
          criado_em?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Update: {
          acao?: string
          alvo?: string | null
          ator?: string
          criado_em?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      crm_pipe: {
        Row: {
          atualizado_em: string
          atualizado_por: string
          etapa: string | null
          funil: string | null
          lost: Json | null
          ref_id: string
          responsavel: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por: string
          etapa?: string | null
          funil?: string | null
          lost?: Json | null
          ref_id: string
          responsavel?: string | null
          tipo: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string
          etapa?: string | null
          funil?: string | null
          lost?: Json | null
          ref_id?: string
          responsavel?: string | null
          tipo?: string
        }
        Relationships: []
      }
      cupons: {
        Row: {
          ativo: boolean
          ciclo: string | null
          codigo: string
          created_at: string
          criado_por: string
          descricao: string | null
          duracao_meses: number | null
          id: string
          limite_usos: number | null
          planos: string[]
          recurso: string | null
          tipo: string
          updated_at: string
          valido_ate: string | null
          valido_de: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          ciclo?: string | null
          codigo: string
          created_at?: string
          criado_por: string
          descricao?: string | null
          duracao_meses?: number | null
          id?: string
          limite_usos?: number | null
          planos?: string[]
          recurso?: string | null
          tipo: string
          updated_at?: string
          valido_ate?: string | null
          valido_de?: string | null
          valor: number
        }
        Update: {
          ativo?: boolean
          ciclo?: string | null
          codigo?: string
          created_at?: string
          criado_por?: string
          descricao?: string | null
          duracao_meses?: number | null
          id?: string
          limite_usos?: number | null
          planos?: string[]
          recurso?: string | null
          tipo?: string
          updated_at?: string
          valido_ate?: string | null
          valido_de?: string | null
          valor?: number
        }
        Relationships: []
      }
      doctor_certificates: {
        Row: {
          certificate_fingerprint: string | null
          certificate_serial: string | null
          certificate_subject: string | null
          certificate_type: string
          certificate_valid_from: string | null
          certificate_valid_until: string | null
          code_verifier_encrypted: string | null
          created_at: string
          credential_expires_at: string | null
          credential_id: string
          doctor_id: string
          holder_document: string | null
          id: string
          issuer: string | null
          label: string | null
          product_name: string | null
          provider: string
          provider_name: string | null
          raw_metadata: Json | null
          storage_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          certificate_fingerprint?: string | null
          certificate_serial?: string | null
          certificate_subject?: string | null
          certificate_type?: string
          certificate_valid_from?: string | null
          certificate_valid_until?: string | null
          code_verifier_encrypted?: string | null
          created_at?: string
          credential_expires_at?: string | null
          credential_id: string
          doctor_id: string
          holder_document?: string | null
          id?: string
          issuer?: string | null
          label?: string | null
          product_name?: string | null
          provider?: string
          provider_name?: string | null
          raw_metadata?: Json | null
          storage_path?: string | null
          updated_at?: string
        }
        Update: {
          certificate_fingerprint?: string | null
          certificate_serial?: string | null
          certificate_subject?: string | null
          certificate_type?: string
          certificate_valid_from?: string | null
          certificate_valid_until?: string | null
          code_verifier_encrypted?: string | null
          created_at?: string
          credential_expires_at?: string | null
          credential_id?: string
          doctor_id?: string
          holder_document?: string | null
          id?: string
          issuer?: string | null
          label?: string | null
          product_name?: string | null
          provider?: string
          provider_name?: string | null
          raw_metadata?: Json | null
          storage_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      documentos_paciente: {
        Row: {
          arquivo_nome: string | null
          arquivo_path: string | null
          canal_envio: string | null
          conteudo: NonNullable<Json>
          created_at: string
          enviado_em: string | null
          id: string
          id_medico: string
          motivo_alteracao: string | null
          paciente_cpf: string | null
          paciente_id: string | null
          paciente_nome: string | null
          status: string
          texto: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          canal_envio?: string | null
          conteudo?: NonNullable<Json>
          created_at?: string
          enviado_em?: string | null
          id?: string
          id_medico: string
          motivo_alteracao?: string | null
          paciente_cpf?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          status?: string
          texto?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          arquivo_nome?: string | null
          arquivo_path?: string | null
          canal_envio?: string | null
          conteudo?: NonNullable<Json>
          created_at?: string
          enviado_em?: string | null
          id?: string
          id_medico?: string
          motivo_alteracao?: string | null
          paciente_cpf?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          status?: string
          texto?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_paciente_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "documentos_paciente_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      documentos_verificacao: {
        Row: {
          arquivo_bytes: number | null
          arquivo_path: string | null
          arquivo_sha256: string | null
          assinatura: Json | null
          clinica: NonNullable<Json>
          codigo: string
          created_at: string
          emitido_em: string | null
          id: string
          id_medico: string
          medico_crm: string | null
          medico_especialidade: string | null
          medico_nome: string | null
          paciente_nome: string | null
          senha_hash: string
          status: string
          tipo: string | null
          titulo: string | null
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_bytes?: number | null
          arquivo_path?: string | null
          arquivo_sha256?: string | null
          assinatura?: Json | null
          clinica?: NonNullable<Json>
          codigo: string
          created_at?: string
          emitido_em?: string | null
          id?: string
          id_medico: string
          medico_crm?: string | null
          medico_especialidade?: string | null
          medico_nome?: string | null
          paciente_nome?: string | null
          senha_hash: string
          status?: string
          tipo?: string | null
          titulo?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          arquivo_bytes?: number | null
          arquivo_path?: string | null
          arquivo_sha256?: string | null
          assinatura?: Json | null
          clinica?: NonNullable<Json>
          codigo?: string
          created_at?: string
          emitido_em?: string | null
          id?: string
          id_medico?: string
          medico_crm?: string | null
          medico_especialidade?: string | null
          medico_nome?: string | null
          paciente_nome?: string | null
          senha_hash?: string
          status?: string
          tipo?: string | null
          titulo?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      documentos_verificacao_tentativas: {
        Row: {
          created_at: string
          id: string
          ip: string | null
          sucesso: boolean
          verificacao_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip?: string | null
          sucesso?: boolean
          verificacao_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string | null
          sucesso?: boolean
          verificacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_verificacao_tentativas_verificacao_id_fkey"
            columns: ["verificacao_id"]
            isOneToOne: false
            referencedRelation: "documentos_verificacao"
            referencedColumns: ["id"]
          },
        ]
      }
      exame_alias: {
        Row: {
          ativo: boolean
          confianca: number | null
          created_at: string
          id: string
          origem: string
          texto_original: string
          tuss_procedimento_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          confianca?: number | null
          created_at?: string
          id?: string
          origem?: string
          texto_original: string
          tuss_procedimento_id: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          confianca?: number | null
          created_at?: string
          id?: string
          origem?: string
          texto_original?: string
          tuss_procedimento_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exame_alias_tuss_procedimento_id_fkey"
            columns: ["tuss_procedimento_id"]
            isOneToOne: false
            referencedRelation: "tuss_procedimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      exame_modelos: {
        Row: {
          carater: string
          created_at: string
          id: string
          indicacao_clinica: string | null
          itens: NonNullable<Json>
          jejum_necessario: boolean
          nome: string
          preparo: string | null
          updated_at: string
          user_id: string
          validade_dias: number | null
        }
        ComputedFields: never
        Insert: {
          carater?: string
          created_at?: string
          id?: string
          indicacao_clinica?: string | null
          itens?: NonNullable<Json>
          jejum_necessario?: boolean
          nome: string
          preparo?: string | null
          updated_at?: string
          user_id?: string
          validade_dias?: number | null
        }
        Update: {
          carater?: string
          created_at?: string
          id?: string
          indicacao_clinica?: string | null
          itens?: NonNullable<Json>
          jejum_necessario?: boolean
          nome?: string
          preparo?: string | null
          updated_at?: string
          user_id?: string
          validade_dias?: number | null
        }
        Relationships: []
      }
      exames: {
        Row: {
          arquivo_path: string | null
          created_at: string
          data: string | null
          file_name: string | null
          id: string
          motivo_alteracao: string | null
          nome: string
          obs: string | null
          paciente_id: string
          protocolo_tarefa_id: string | null
          resultado: string | null
          resultado_estruturado: Json | null
          resultado_original: string | null
          status_protocolo: string
          status_tuss: string
          tipo: string | null
          tuss_procedimento_id: string | null
          updated_at: string
          user_id: string
          validade: string | null
          validade_dias: number | null
        }
        ComputedFields: never
        Insert: {
          arquivo_path?: string | null
          created_at?: string
          data?: string | null
          file_name?: string | null
          id?: string
          motivo_alteracao?: string | null
          nome: string
          obs?: string | null
          paciente_id: string
          protocolo_tarefa_id?: string | null
          resultado?: string | null
          resultado_estruturado?: Json | null
          resultado_original?: string | null
          status_protocolo?: string
          status_tuss?: string
          tipo?: string | null
          tuss_procedimento_id?: string | null
          updated_at?: string
          user_id?: string
          validade?: string | null
          validade_dias?: number | null
        }
        Update: {
          arquivo_path?: string | null
          created_at?: string
          data?: string | null
          file_name?: string | null
          id?: string
          motivo_alteracao?: string | null
          nome?: string
          obs?: string | null
          paciente_id?: string
          protocolo_tarefa_id?: string | null
          resultado?: string | null
          resultado_estruturado?: Json | null
          resultado_original?: string | null
          status_protocolo?: string
          status_tuss?: string
          tipo?: string | null
          tuss_procedimento_id?: string | null
          updated_at?: string
          user_id?: string
          validade?: string | null
          validade_dias?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exames_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "exames_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "exames_protocolo_tarefa_id_fkey"
            columns: ["protocolo_tarefa_id"]
            isOneToOne: false
            referencedRelation: "protocolo_tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exames_tuss_procedimento_id_fkey"
            columns: ["tuss_procedimento_id"]
            isOneToOne: false
            referencedRelation: "tuss_procedimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      faturamento_clientes: {
        Row: {
          ativo: boolean
          bairro: string | null
          cep: string | null
          cidade: string | null
          codigo_municipio: string | null
          complemento: string | null
          created_at: string
          documento: string | null
          email: string | null
          emissao_nf: string
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          iss_retido: boolean
          logradouro: string | null
          meio_pagamento: string | null
          nome: string
          nome_fantasia: string | null
          numero: string | null
          observacoes: string | null
          telefone: string | null
          tipo_pessoa: string
          uf: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_municipio?: string | null
          complemento?: string | null
          created_at?: string
          documento?: string | null
          email?: string | null
          emissao_nf?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          iss_retido?: boolean
          logradouro?: string | null
          meio_pagamento?: string | null
          nome: string
          nome_fantasia?: string | null
          numero?: string | null
          observacoes?: string | null
          telefone?: string | null
          tipo_pessoa?: string
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_municipio?: string | null
          complemento?: string | null
          created_at?: string
          documento?: string | null
          email?: string | null
          emissao_nf?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          iss_retido?: boolean
          logradouro?: string | null
          meio_pagamento?: string | null
          nome?: string
          nome_fantasia?: string | null
          numero?: string | null
          observacoes?: string | null
          telefone?: string | null
          tipo_pessoa?: string
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      faturamento_execucoes: {
        Row: {
          created_at: string
          data: string
          id: string
          lancamento_id: string | null
          observacao: string | null
          servico_id: string
          status: string
          updated_at: string
          user_id: string
          valor_bruto: number
          valor_nf: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          lancamento_id?: string | null
          observacao?: string | null
          servico_id: string
          status?: string
          updated_at?: string
          user_id?: string
          valor_bruto?: number
          valor_nf?: number
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          lancamento_id?: string | null
          observacao?: string | null
          servico_id?: string
          status?: string
          updated_at?: string
          user_id?: string
          valor_bruto?: number
          valor_nf?: number
        }
        Relationships: [
          {
            foreignKeyName: "faturamento_execucoes_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faturamento_execucoes_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "faturamento_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      faturamento_notas: {
        Row: {
          autorizada_em: string | null
          cancelada_em: string | null
          cliente_id: string | null
          competencia_fim: string | null
          competencia_inicio: string | null
          created_at: string
          descricao: string | null
          emitida_em: string | null
          id: string
          modo: string | null
          numero: number | null
          observacao: string | null
          paciente_id: string | null
          payload: Json | null
          serie: string
          status: string
          tomador_nome: string | null
          updated_at: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          autorizada_em?: string | null
          cancelada_em?: string | null
          cliente_id?: string | null
          competencia_fim?: string | null
          competencia_inicio?: string | null
          created_at?: string
          descricao?: string | null
          emitida_em?: string | null
          id?: string
          modo?: string | null
          numero?: number | null
          observacao?: string | null
          paciente_id?: string | null
          payload?: Json | null
          serie?: string
          status?: string
          tomador_nome?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Update: {
          autorizada_em?: string | null
          cancelada_em?: string | null
          cliente_id?: string | null
          competencia_fim?: string | null
          competencia_inicio?: string | null
          created_at?: string
          descricao?: string | null
          emitida_em?: string | null
          id?: string
          modo?: string | null
          numero?: number | null
          observacao?: string | null
          paciente_id?: string | null
          payload?: Json | null
          serie?: string
          status?: string
          tomador_nome?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "faturamento_notas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "faturamento_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faturamento_notas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "faturamento_notas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      faturamento_servicos: {
        Row: {
          agrupamento: string
          ativo: boolean
          cliente_id: string
          created_at: string
          data_fim: string | null
          data_inicio: string | null
          data_pagamento: string | null
          data_servico: string | null
          descricao: string | null
          dias_mes: number[]
          dias_semana: number[]
          emissao_nf: string
          frequencia: string | null
          id: string
          intervalo_semanas: number
          meio_pagamento: string | null
          modalidade: string
          observacao_nf: string | null
          pagamento_dia_mes: number | null
          pagamento_dias: number
          pagamento_regra: string
          tipo_servico: string
          updated_at: string
          user_id: string
          valor_bruto: number
          valor_nf: number
        }
        ComputedFields: never
        Insert: {
          agrupamento?: string
          ativo?: boolean
          cliente_id: string
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          data_pagamento?: string | null
          data_servico?: string | null
          descricao?: string | null
          dias_mes?: number[]
          dias_semana?: number[]
          emissao_nf?: string
          frequencia?: string | null
          id?: string
          intervalo_semanas?: number
          meio_pagamento?: string | null
          modalidade?: string
          observacao_nf?: string | null
          pagamento_dia_mes?: number | null
          pagamento_dias?: number
          pagamento_regra?: string
          tipo_servico?: string
          updated_at?: string
          user_id?: string
          valor_bruto?: number
          valor_nf?: number
        }
        Update: {
          agrupamento?: string
          ativo?: boolean
          cliente_id?: string
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          data_pagamento?: string | null
          data_servico?: string | null
          descricao?: string | null
          dias_mes?: number[]
          dias_semana?: number[]
          emissao_nf?: string
          frequencia?: string | null
          id?: string
          intervalo_semanas?: number
          meio_pagamento?: string | null
          modalidade?: string
          observacao_nf?: string | null
          pagamento_dia_mes?: number | null
          pagamento_dias?: number
          pagamento_regra?: string
          tipo_servico?: string
          updated_at?: string
          user_id?: string
          valor_bruto?: number
          valor_nf?: number
        }
        Relationships: [
          {
            foreignKeyName: "faturamento_servicos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "faturamento_clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_assist_conversas: {
        Row: {
          created_at: string
          favorito: boolean
          id: string
          id_medico: string
          mensagens: NonNullable<Json>
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favorito?: boolean
          id?: string
          id_medico: string
          mensagens?: NonNullable<Json>
          titulo?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          favorito?: boolean
          id?: string
          id_medico?: string
          mensagens?: NonNullable<Json>
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      interacoes: {
        Row: {
          acao: string | null
          api_interacao_id: number | null
          created_at: string
          id: string
          mecanismo_efeito: string | null
          medicamento_1_id: string
          medicamento_2_id: string
          recomendacoes: string | null
          ultima_sincronizacao: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          api_interacao_id?: number | null
          created_at?: string
          id?: string
          mecanismo_efeito?: string | null
          medicamento_1_id: string
          medicamento_2_id: string
          recomendacoes?: string | null
          ultima_sincronizacao?: string
          updated_at?: string
        }
        Update: {
          acao?: string | null
          api_interacao_id?: number | null
          created_at?: string
          id?: string
          mecanismo_efeito?: string | null
          medicamento_1_id?: string
          medicamento_2_id?: string
          recomendacoes?: string | null
          ultima_sincronizacao?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interacoes_medicamento_1_id_fkey"
            columns: ["medicamento_1_id"]
            isOneToOne: false
            referencedRelation: "medicamentos_crfmg"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_medicamento_2_id_fkey"
            columns: ["medicamento_2_id"]
            isOneToOne: false
            referencedRelation: "medicamentos_crfmg"
            referencedColumns: ["id"]
          },
        ]
      }
      interacoes_medicamentosas: {
        Row: {
          created_at: string
          descricao: string | null
          fonte: string | null
          gravidade: string | null
          id_interacao: string
          id_substancia_a: string
          id_substancia_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          fonte?: string | null
          gravidade?: string | null
          id_interacao?: string
          id_substancia_a: string
          id_substancia_b: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          fonte?: string | null
          gravidade?: string | null
          id_interacao?: string
          id_substancia_a?: string
          id_substancia_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "interacoes_medicamentosas_id_substancia_a_fkey"
            columns: ["id_substancia_a"]
            isOneToOne: false
            referencedRelation: "substancias"
            referencedColumns: ["id_substancia"]
          },
          {
            foreignKeyName: "interacoes_medicamentosas_id_substancia_b_fkey"
            columns: ["id_substancia_b"]
            isOneToOne: false
            referencedRelation: "substancias"
            referencedColumns: ["id_substancia"]
          },
        ]
      }
      interacoes_sync_log: {
        Row: {
          created_at: string
          data_fim: string | null
          data_inicio: string
          id: string
          mensagem_erro: string | null
          quantidade_atualizadas: number
          quantidade_erros: number
          quantidade_novas: number
          quantidade_processada: number
          status: string
          ultimo_medicamento_processado: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          id?: string
          mensagem_erro?: string | null
          quantidade_atualizadas?: number
          quantidade_erros?: number
          quantidade_novas?: number
          quantidade_processada?: number
          status?: string
          ultimo_medicamento_processado?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          id?: string
          mensagem_erro?: string | null
          quantidade_atualizadas?: number
          quantidade_erros?: number
          quantidade_novas?: number
          quantidade_processada?: number
          status?: string
          ultimo_medicamento_processado?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      lancamentos_financeiros: {
        Row: {
          agendamento_id: string | null
          cliente_id: string | null
          comissao_pct: number
          comissao_val: number
          competencia_fim: string | null
          competencia_inicio: string | null
          created_at: string
          data: string
          data_pagamento: string | null
          desconto: number
          descricao: string
          editado: boolean
          especialidade: string | null
          etiqueta: string | null
          id: string
          medico: string | null
          meio_pagamento: string | null
          natureza: string | null
          nf_emitida_em: string | null
          nf_modo: string | null
          nf_numero: number | null
          nf_payload: Json | null
          nf_serie: string | null
          nf_status: string | null
          nota_id: string | null
          observacao_nf: string | null
          observacao_pagamento: string | null
          origem: string | null
          paciente_id: string | null
          paciente_nome: string | null
          pago: boolean
          produto_id: string | null
          servico_id: string | null
          status: string
          tipo: string
          tipo_servico: string | null
          updated_at: string
          user_id: string
          valor: number
          valor_bruto: number | null
          valor_nf: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          cliente_id?: string | null
          comissao_pct?: number
          comissao_val?: number
          competencia_fim?: string | null
          competencia_inicio?: string | null
          created_at?: string
          data?: string
          data_pagamento?: string | null
          desconto?: number
          descricao?: string
          editado?: boolean
          especialidade?: string | null
          etiqueta?: string | null
          id?: string
          medico?: string | null
          meio_pagamento?: string | null
          natureza?: string | null
          nf_emitida_em?: string | null
          nf_modo?: string | null
          nf_numero?: number | null
          nf_payload?: Json | null
          nf_serie?: string | null
          nf_status?: string | null
          nota_id?: string | null
          observacao_nf?: string | null
          observacao_pagamento?: string | null
          origem?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          pago?: boolean
          produto_id?: string | null
          servico_id?: string | null
          status?: string
          tipo?: string
          tipo_servico?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
          valor_bruto?: number | null
          valor_nf?: number | null
          vencimento?: string | null
        }
        Update: {
          agendamento_id?: string | null
          cliente_id?: string | null
          comissao_pct?: number
          comissao_val?: number
          competencia_fim?: string | null
          competencia_inicio?: string | null
          created_at?: string
          data?: string
          data_pagamento?: string | null
          desconto?: number
          descricao?: string
          editado?: boolean
          especialidade?: string | null
          etiqueta?: string | null
          id?: string
          medico?: string | null
          meio_pagamento?: string | null
          natureza?: string | null
          nf_emitida_em?: string | null
          nf_modo?: string | null
          nf_numero?: number | null
          nf_payload?: Json | null
          nf_serie?: string | null
          nf_status?: string | null
          nota_id?: string | null
          observacao_nf?: string | null
          observacao_pagamento?: string | null
          origem?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          pago?: boolean
          produto_id?: string | null
          servico_id?: string | null
          status?: string
          tipo?: string
          tipo_servico?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
          valor_bruto?: number | null
          valor_nf?: number | null
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_financeiros_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "faturamento_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "faturamento_notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "servicos_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "faturamento_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      lme_estabelecimentos: {
        Row: {
          cnes: string
          created_at: string
          id: string
          municipio: string | null
          nome: string
          padrao: boolean
          tipo: string
          uf: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnes: string
          created_at?: string
          id?: string
          municipio?: string | null
          nome: string
          padrao?: boolean
          tipo?: string
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          cnes?: string
          created_at?: string
          id?: string
          municipio?: string | null
          nome?: string
          padrao?: boolean
          tipo?: string
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lme_processos: {
        Row: {
          ativo: boolean
          cid_code: string | null
          created_at: string
          data_solicitacao: string
          data_validade: string | null
          documentos: NonNullable<Json>
          id: string
          medicamento_id: string | null
          medicamento_nome: string
          numero_processo: string | null
          observacoes: string | null
          orgao: string | null
          paciente_id: string
          paciente_protocolo_id: string | null
          processo_anterior_id: string | null
          protocolo_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cid_code?: string | null
          created_at?: string
          data_solicitacao?: string
          data_validade?: never
          documentos?: NonNullable<Json>
          id?: string
          medicamento_id?: string | null
          medicamento_nome: string
          numero_processo?: string | null
          observacoes?: string | null
          orgao?: string | null
          paciente_id: string
          paciente_protocolo_id?: string | null
          processo_anterior_id?: string | null
          protocolo_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          cid_code?: string | null
          created_at?: string
          data_solicitacao?: string
          data_validade?: never
          documentos?: NonNullable<Json>
          id?: string
          medicamento_id?: string | null
          medicamento_nome?: string
          numero_processo?: string | null
          observacoes?: string | null
          orgao?: string | null
          paciente_id?: string
          paciente_protocolo_id?: string | null
          processo_anterior_id?: string | null
          protocolo_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lme_processos_medicamento_id_fkey"
            columns: ["medicamento_id"]
            isOneToOne: false
            referencedRelation: "medicamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lme_processos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "lme_processos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "lme_processos_paciente_protocolo_id_fkey"
            columns: ["paciente_protocolo_id"]
            isOneToOne: false
            referencedRelation: "paciente_protocolos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lme_processos_processo_anterior_id_fkey"
            columns: ["processo_anterior_id"]
            isOneToOne: false
            referencedRelation: "lme_processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lme_processos_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
        ]
      }
      medicamento_substancias: {
        Row: {
          concentracao: string | null
          id_medicamento: string
          id_substancia: string
        }
        ComputedFields: never
        Insert: {
          concentracao?: string | null
          id_medicamento: string
          id_substancia: string
        }
        Update: {
          concentracao?: string | null
          id_medicamento?: string
          id_substancia?: string
        }
        Relationships: [
          {
            foreignKeyName: "medicamento_substancias_id_medicamento_fkey"
            columns: ["id_medicamento"]
            isOneToOne: false
            referencedRelation: "medicamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medicamento_substancias_id_substancia_fkey"
            columns: ["id_substancia"]
            isOneToOne: false
            referencedRelation: "substancias"
            referencedColumns: ["id_substancia"]
          },
        ]
      }
      medicamentos: {
        Row: {
          api_id: number | null
          apresentacao: string | null
          apresentacao_simplificada: string | null
          categoria: string | null
          categoria_regulatoria: string | null
          classe_terapeutica: string | null
          cnpj_fabricante: string | null
          codigo_ggrem: string | null
          comercializado_2025: boolean | null
          created_at: string
          espectro: string | null
          fabricante: string | null
          forma_farmaceutica: string | null
          grupo_forma: string | null
          id: string
          is_generico: boolean
          nome_comercial: string | null
          posologia_padrao: string | null
          regime_preco: string | null
          registro_anvisa: string | null
          tarja: string | null
          tipo_receita: string | null
          via_administracao: string | null
        }
        ComputedFields: never
        Insert: {
          api_id?: number | null
          apresentacao?: string | null
          apresentacao_simplificada?: string | null
          categoria?: string | null
          categoria_regulatoria?: string | null
          classe_terapeutica?: string | null
          cnpj_fabricante?: string | null
          codigo_ggrem?: string | null
          comercializado_2025?: boolean | null
          created_at?: string
          espectro?: string | null
          fabricante?: string | null
          forma_farmaceutica?: string | null
          grupo_forma?: string | null
          id: string
          is_generico?: boolean
          nome_comercial?: string | null
          posologia_padrao?: string | null
          regime_preco?: string | null
          registro_anvisa?: string | null
          tarja?: string | null
          tipo_receita?: string | null
          via_administracao?: string | null
        }
        Update: {
          api_id?: number | null
          apresentacao?: string | null
          apresentacao_simplificada?: string | null
          categoria?: string | null
          categoria_regulatoria?: string | null
          classe_terapeutica?: string | null
          cnpj_fabricante?: string | null
          codigo_ggrem?: string | null
          comercializado_2025?: boolean | null
          created_at?: string
          espectro?: string | null
          fabricante?: string | null
          forma_farmaceutica?: string | null
          grupo_forma?: string | null
          id?: string
          is_generico?: boolean
          nome_comercial?: string | null
          posologia_padrao?: string | null
          regime_preco?: string | null
          registro_anvisa?: string | null
          tarja?: string | null
          tipo_receita?: string | null
          via_administracao?: string | null
        }
        Relationships: []
      }
      medicamentos_crfmg: {
        Row: {
          api_id: number
          created_at: string
          id: string
          id_substancia: string | null
          indicacoes: string | null
          nome: string
          nome_normalizado: string | null
          ultima_sincronizacao: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_id: number
          created_at?: string
          id?: string
          id_substancia?: string | null
          indicacoes?: string | null
          nome: string
          nome_normalizado?: string | null
          ultima_sincronizacao?: string | null
          updated_at?: string
        }
        Update: {
          api_id?: number
          created_at?: string
          id?: string
          id_substancia?: string | null
          indicacoes?: string | null
          nome?: string
          nome_normalizado?: string | null
          ultima_sincronizacao?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medicamentos_crfmg_id_substancia_fkey"
            columns: ["id_substancia"]
            isOneToOne: false
            referencedRelation: "substancias"
            referencedColumns: ["id_substancia"]
          },
        ]
      }
      medicamentos_em_uso: {
        Row: {
          apresentacao: string | null
          ativo: boolean
          created_at: string
          data_fim: string | null
          data_inicio: string
          documento_id: string | null
          duracao_dias: number | null
          duracao_unidade: string | null
          duracao_valor: number | null
          id: string
          medicamento_nome: string
          paciente_id: string
          posologia: string | null
          updated_at: string
          user_id: string
          uso_continuo: boolean
        }
        ComputedFields: never
        Insert: {
          apresentacao?: string | null
          ativo?: boolean
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          documento_id?: string | null
          duracao_dias?: number | null
          duracao_unidade?: string | null
          duracao_valor?: number | null
          id?: string
          medicamento_nome: string
          paciente_id: string
          posologia?: string | null
          updated_at?: string
          user_id?: string
          uso_continuo?: boolean
        }
        Update: {
          apresentacao?: string | null
          ativo?: boolean
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          documento_id?: string | null
          duracao_dias?: number | null
          duracao_unidade?: string | null
          duracao_valor?: number | null
          id?: string
          medicamento_nome?: string
          paciente_id?: string
          posologia?: string | null
          updated_at?: string
          user_id?: string
          uso_continuo?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "medicamentos_em_uso_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos_paciente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medicamentos_em_uso_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "medicamentos_em_uso_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      medico_assistente_sessoes_whatsapp: {
        Row: {
          bloqueio_processamento_em: string | null
          conversa_id: string | null
          created_at: string
          id: string
          id_medico: string
          paciente_ativo: Json | null
          telefone: string
          ultima_interacao: string
        }
        ComputedFields: never
        Insert: {
          bloqueio_processamento_em?: string | null
          conversa_id?: string | null
          created_at?: string
          id?: string
          id_medico: string
          paciente_ativo?: Json | null
          telefone: string
          ultima_interacao?: string
        }
        Update: {
          bloqueio_processamento_em?: string | null
          conversa_id?: string | null
          created_at?: string
          id?: string
          id_medico?: string
          paciente_ativo?: Json | null
          telefone?: string
          ultima_interacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "medico_assistente_sessoes_whatsapp_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "ia_assist_conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      medico_clinica_config: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          cnpj_cpf: string | null
          complemento: string | null
          cor_primaria: string | null
          email: string | null
          fantasia: string | null
          id_medico: string
          logo_data_url: string | null
          logradouro: string | null
          numero: string | null
          pais: string | null
          razao_social: string | null
          telefone: string | null
          triagem_ativa: boolean
          uf: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          complemento?: string | null
          cor_primaria?: string | null
          email?: string | null
          fantasia?: string | null
          id_medico: string
          logo_data_url?: string | null
          logradouro?: string | null
          numero?: string | null
          pais?: string | null
          razao_social?: string | null
          telefone?: string | null
          triagem_ativa?: boolean
          uf?: string | null
          updated_at?: string
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          complemento?: string | null
          cor_primaria?: string | null
          email?: string | null
          fantasia?: string | null
          id_medico?: string
          logo_data_url?: string | null
          logradouro?: string | null
          numero?: string | null
          pais?: string | null
          razao_social?: string | null
          telefone?: string | null
          triagem_ativa?: boolean
          uf?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      medico_seguranca_whatsapp: {
        Row: {
          blocos_usados: NonNullable<Json>
          created_at: string
          desafio_ativo: Json | null
          desafio_bloqueado: boolean
          frequencia_horas: number
          id_medico: string
          palavra_chave_cifrada: string | null
          palavra_chave_criada_em: string | null
          palavra_chave_usos: number
          ultima_autenticacao_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocos_usados?: NonNullable<Json>
          created_at?: string
          desafio_ativo?: Json | null
          desafio_bloqueado?: boolean
          frequencia_horas?: number
          id_medico: string
          palavra_chave_cifrada?: string | null
          palavra_chave_criada_em?: string | null
          palavra_chave_usos?: number
          ultima_autenticacao_em?: string | null
          updated_at?: string
        }
        Update: {
          blocos_usados?: NonNullable<Json>
          created_at?: string
          desafio_ativo?: Json | null
          desafio_bloqueado?: boolean
          frequencia_horas?: number
          id_medico?: string
          palavra_chave_cifrada?: string | null
          palavra_chave_criada_em?: string | null
          palavra_chave_usos?: number
          ultima_autenticacao_em?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      medico_whatsapp_config: {
        Row: {
          agendamento_ativo: boolean
          created_at: string
          id_medico: string
          mensagem_convite: string | null
          numero_exibicao: string | null
          phone_number_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agendamento_ativo?: boolean
          created_at?: string
          id_medico: string
          mensagem_convite?: string | null
          numero_exibicao?: string | null
          phone_number_id?: string | null
          updated_at?: string
        }
        Update: {
          agendamento_ativo?: boolean
          created_at?: string
          id_medico?: string
          mensagem_convite?: string | null
          numero_exibicao?: string | null
          phone_number_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mensagens_consulta: {
        Row: {
          content: string
          created_at: string
          id: string
          id_consulta: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          id_consulta: string
          role: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          id_consulta?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_consulta_id_consulta_fkey"
            columns: ["id_consulta"]
            isOneToOne: false
            referencedRelation: "consulta"
            referencedColumns: ["id"]
          },
        ]
      }
      paciente_protocolos: {
        Row: {
          ativo: boolean
          cid_code: string | null
          created_at: string
          id: string
          iniciado_em: string
          paciente_id: string
          protocolo_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cid_code?: string | null
          created_at?: string
          id?: string
          iniciado_em?: string
          paciente_id: string
          protocolo_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          cid_code?: string | null
          created_at?: string
          id?: string
          iniciado_em?: string
          paciente_id?: string
          protocolo_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paciente_protocolos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "paciente_protocolos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "paciente_protocolos_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
        ]
      }
      pacientes: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          cids: NonNullable<Json>
          complemento: string | null
          convenio: string | null
          cpf: string | null
          created_at: string
          dados_clinicos: string | null
          data_nascimento: string | null
          email: string | null
          endereco: string | null
          etnia: string | null
          grupo: string | null
          info_complementar: NonNullable<Json>
          logradouro: string | null
          mae: string | null
          medico: string | null
          motivo_alteracao: string | null
          name: string
          naturalidade: string | null
          numero: string | null
          ocupacao: string | null
          paciente_id: string
          pai: string | null
          parentescos: NonNullable<Json>
          raca_cor: string | null
          sexo: string | null
          sus: string | null
          telefone: string | null
          uf: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cids?: NonNullable<Json>
          complemento?: string | null
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          dados_clinicos?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          etnia?: string | null
          grupo?: string | null
          info_complementar?: NonNullable<Json>
          logradouro?: string | null
          mae?: string | null
          medico?: string | null
          motivo_alteracao?: string | null
          name: string
          naturalidade?: string | null
          numero?: string | null
          ocupacao?: string | null
          paciente_id?: string
          pai?: string | null
          parentescos?: NonNullable<Json>
          raca_cor?: string | null
          sexo?: string | null
          sus?: string | null
          telefone?: string | null
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cids?: NonNullable<Json>
          complemento?: string | null
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          dados_clinicos?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          etnia?: string | null
          grupo?: string | null
          info_complementar?: NonNullable<Json>
          logradouro?: string | null
          mae?: string | null
          medico?: string | null
          motivo_alteracao?: string | null
          name?: string
          naturalidade?: string | null
          numero?: string | null
          ocupacao?: string | null
          paciente_id?: string
          pai?: string | null
          parentescos?: NonNullable<Json>
          raca_cor?: string | null
          sexo?: string | null
          sus?: string | null
          telefone?: string | null
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pagamentos_manuais: {
        Row: {
          assinatura_id: string | null
          created_at: string
          criado_por: string | null
          data: string
          estorno_motivo: string | null
          id: string
          medico_id: string
          metodo: string
          observacao: string | null
          referencia: string | null
          status: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          assinatura_id?: string | null
          created_at?: string
          criado_por?: string | null
          data: string
          estorno_motivo?: string | null
          id?: string
          medico_id: string
          metodo: string
          observacao?: string | null
          referencia?: string | null
          status?: string
          updated_at?: string
          valor: number
        }
        Update: {
          assinatura_id?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          estorno_motivo?: string | null
          id?: string
          medico_id?: string
          metodo?: string
          observacao?: string | null
          referencia?: string | null
          status?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_manuais_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt_comandos: {
        Row: {
          atalho: string
          created_at: string | null
          ias: string[] | null
          id: string
          medico_id: string | null
          texto_completo: string
        }
        ComputedFields: never
        Insert: {
          atalho: string
          created_at?: string | null
          ias?: string[] | null
          id?: string
          medico_id?: string | null
          texto_completo: string
        }
        Update: {
          atalho?: string
          created_at?: string | null
          ias?: string[] | null
          id?: string
          medico_id?: string | null
          texto_completo?: string
        }
        Relationships: []
      }
      prontuario_versoes: {
        Row: {
          alterado_em: string
          alterado_por: string | null
          alterado_por_nome: string | null
          dados: NonNullable<Json>
          id: string
          id_medico: string
          motivo: string | null
          operacao: string
          paciente_id: string | null
          registro_id: string
          tabela: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          alterado_em?: string
          alterado_por?: string | null
          alterado_por_nome?: string | null
          dados: NonNullable<Json>
          id?: string
          id_medico: string
          motivo?: string | null
          operacao: string
          paciente_id?: string | null
          registro_id: string
          tabela: string
          versao: number
        }
        Update: {
          alterado_em?: string
          alterado_por?: string | null
          alterado_por_nome?: string | null
          dados?: NonNullable<Json>
          id?: string
          id_medico?: string
          motivo?: string | null
          operacao?: string
          paciente_id?: string | null
          registro_id?: string
          tabela?: string
          versao?: number
        }
        Relationships: []
      }
      protocolo_acoes: {
        Row: {
          auto_restart: boolean
          catalogo_status: string
          created_at: string
          criterio_paciente: Json | null
          descricao: string | null
          detalhes: NonNullable<Json>
          especialidade: string | null
          frequency: number
          id: string
          id_substancia: string | null
          nome: string
          protocolo_id: string
          recurrent: boolean
          regra_pai_id: string | null
          start_day: number
          tipo: string
          tuss_procedimento_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_restart?: boolean
          catalogo_status?: string
          created_at?: string
          criterio_paciente?: Json | null
          descricao?: string | null
          detalhes?: NonNullable<Json>
          especialidade?: string | null
          frequency?: number
          id?: string
          id_substancia?: string | null
          nome: string
          protocolo_id: string
          recurrent?: boolean
          regra_pai_id?: string | null
          start_day?: number
          tipo?: string
          tuss_procedimento_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          auto_restart?: boolean
          catalogo_status?: string
          created_at?: string
          criterio_paciente?: Json | null
          descricao?: string | null
          detalhes?: NonNullable<Json>
          especialidade?: string | null
          frequency?: number
          id?: string
          id_substancia?: string | null
          nome?: string
          protocolo_id?: string
          recurrent?: boolean
          regra_pai_id?: string | null
          start_day?: number
          tipo?: string
          tuss_procedimento_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolo_acoes_id_substancia_fkey"
            columns: ["id_substancia"]
            isOneToOne: false
            referencedRelation: "substancias"
            referencedColumns: ["id_substancia"]
          },
          {
            foreignKeyName: "protocolo_acoes_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_acoes_regra_pai_fkey"
            columns: ["regra_pai_id"]
            isOneToOne: false
            referencedRelation: "protocolo_regras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_acoes_tuss_procedimento_id_fkey"
            columns: ["tuss_procedimento_id"]
            isOneToOne: false
            referencedRelation: "tuss_procedimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolo_cids: {
        Row: {
          cid_code: string
          created_at: string
          id: string
          protocolo_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cid_code: string
          created_at?: string
          id?: string
          protocolo_id: string
          user_id?: string
        }
        Update: {
          cid_code?: string
          created_at?: string
          id?: string
          protocolo_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolo_cids_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolo_estudio_rascunhos: {
        Row: {
          created_at: string
          grafo: NonNullable<Json>
          id: string
          protocolo_id: string | null
          publicacao: NonNullable<Json>
          publicado_em: string | null
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grafo?: NonNullable<Json>
          id?: string
          protocolo_id?: string | null
          publicacao?: NonNullable<Json>
          publicado_em?: string | null
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          grafo?: NonNullable<Json>
          id?: string
          protocolo_id?: string | null
          publicacao?: NonNullable<Json>
          publicado_em?: string | null
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolo_estudio_rascunhos_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolo_regras: {
        Row: {
          acao_gatilho_id: string
          compartilha_acoes_de: string | null
          condicao: Json | null
          created_at: string
          descricao: string | null
          id: string
          is_default: boolean
          ordem: number
          protocolo_id: string
          repete_gatilho_apos_dias: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acao_gatilho_id: string
          compartilha_acoes_de?: string | null
          condicao?: Json | null
          created_at?: string
          descricao?: string | null
          id?: string
          is_default?: boolean
          ordem?: number
          protocolo_id: string
          repete_gatilho_apos_dias?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          acao_gatilho_id?: string
          compartilha_acoes_de?: string | null
          condicao?: Json | null
          created_at?: string
          descricao?: string | null
          id?: string
          is_default?: boolean
          ordem?: number
          protocolo_id?: string
          repete_gatilho_apos_dias?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolo_regras_acao_gatilho_id_fkey"
            columns: ["acao_gatilho_id"]
            isOneToOne: false
            referencedRelation: "protocolo_acoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_regras_compartilha_acoes_de_fkey"
            columns: ["compartilha_acoes_de"]
            isOneToOne: false
            referencedRelation: "protocolo_regras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_regras_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolo_tarefas: {
        Row: {
          acao_id: string
          created_at: string
          due_date: string
          id: string
          notice_desc: string | null
          notice_type: string | null
          notified_at: string | null
          ocorrencia: number
          paciente_id: string
          paciente_protocolo_id: string
          protocolo_id: string
          regra_origem_id: string | null
          resultado_registrado_em: string | null
          resultado_valor: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acao_id: string
          created_at?: string
          due_date: string
          id?: string
          notice_desc?: string | null
          notice_type?: string | null
          notified_at?: string | null
          ocorrencia?: number
          paciente_id: string
          paciente_protocolo_id: string
          protocolo_id: string
          regra_origem_id?: string | null
          resultado_registrado_em?: string | null
          resultado_valor?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          acao_id?: string
          created_at?: string
          due_date?: string
          id?: string
          notice_desc?: string | null
          notice_type?: string | null
          notified_at?: string | null
          ocorrencia?: number
          paciente_id?: string
          paciente_protocolo_id?: string
          protocolo_id?: string
          regra_origem_id?: string | null
          resultado_registrado_em?: string | null
          resultado_valor?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolo_tarefas_acao_id_fkey"
            columns: ["acao_id"]
            isOneToOne: false
            referencedRelation: "protocolo_acoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_tarefas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "protocolo_tarefas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "protocolo_tarefas_paciente_protocolo_id_fkey"
            columns: ["paciente_protocolo_id"]
            isOneToOne: false
            referencedRelation: "paciente_protocolos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_tarefas_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolo_tarefas_regra_origem_id_fkey"
            columns: ["regra_origem_id"]
            isOneToOne: false
            referencedRelation: "protocolo_regras"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolos: {
        Row: {
          ativo: boolean
          created_at: string
          fonte: NonNullable<Json>
          id: string
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          fonte?: NonNullable<Json>
          id?: string
          titulo: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          fonte?: NonNullable<Json>
          id?: string
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      questionario_email_codigos: {
        Row: {
          codigo: string
          created_at: string
          email: string
          expira_em: string
          id: string
          questionario_id: string
          tentativas: number
          verificado: boolean
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          email: string
          expira_em: string
          id?: string
          questionario_id: string
          tentativas?: number
          verificado?: boolean
        }
        Update: {
          codigo?: string
          created_at?: string
          email?: string
          expira_em?: string
          id?: string
          questionario_id?: string
          tentativas?: number
          verificado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "questionario_email_codigos_questionario_id_fkey"
            columns: ["questionario_id"]
            isOneToOne: false
            referencedRelation: "questionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      questionario_envios: {
        Row: {
          enviado_em: string
          id: string
          paciente_id: string | null
          questionario_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enviado_em?: string
          id?: string
          paciente_id?: string | null
          questionario_id: string
          user_id?: string
        }
        Update: {
          enviado_em?: string
          id?: string
          paciente_id?: string | null
          questionario_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionario_envios_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "questionario_envios_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "questionario_envios_questionario_id_fkey"
            columns: ["questionario_id"]
            isOneToOne: false
            referencedRelation: "questionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      questionario_perguntas: {
        Row: {
          enunciado: string
          escala_label_max: string | null
          escala_label_min: string | null
          escala_max: number | null
          escala_min: number | null
          id: string
          longa: boolean
          obrigatoria: boolean
          opcoes: Json | null
          ordem: number
          questionario_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enunciado: string
          escala_label_max?: string | null
          escala_label_min?: string | null
          escala_max?: number | null
          escala_min?: number | null
          id?: string
          longa?: boolean
          obrigatoria?: boolean
          opcoes?: Json | null
          ordem?: number
          questionario_id: string
          tipo: string
          user_id?: string
        }
        Update: {
          enunciado?: string
          escala_label_max?: string | null
          escala_label_min?: string | null
          escala_max?: number | null
          escala_min?: number | null
          id?: string
          longa?: boolean
          obrigatoria?: boolean
          opcoes?: Json | null
          ordem?: number
          questionario_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionario_perguntas_questionario_id_fkey"
            columns: ["questionario_id"]
            isOneToOne: false
            referencedRelation: "questionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      questionario_resposta_itens: {
        Row: {
          id: string
          pergunta_id: string
          resposta_id: string
          valor_escala: number | null
          valor_opcoes: Json | null
          valor_texto: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          pergunta_id: string
          resposta_id: string
          valor_escala?: number | null
          valor_opcoes?: Json | null
          valor_texto?: string | null
        }
        Update: {
          id?: string
          pergunta_id?: string
          resposta_id?: string
          valor_escala?: number | null
          valor_opcoes?: Json | null
          valor_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "questionario_resposta_itens_pergunta_id_fkey"
            columns: ["pergunta_id"]
            isOneToOne: false
            referencedRelation: "questionario_perguntas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionario_resposta_itens_resposta_id_fkey"
            columns: ["resposta_id"]
            isOneToOne: false
            referencedRelation: "questionario_respostas"
            referencedColumns: ["id"]
          },
        ]
      }
      questionario_respostas: {
        Row: {
          email_verificado: boolean
          id: string
          paciente_cpf: string | null
          paciente_email: string | null
          paciente_id: string | null
          paciente_nome: string | null
          paciente_telefone: string | null
          questionario_id: string
          respondido_em: string
        }
        ComputedFields: never
        Insert: {
          email_verificado?: boolean
          id?: string
          paciente_cpf?: string | null
          paciente_email?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          paciente_telefone?: string | null
          questionario_id: string
          respondido_em?: string
        }
        Update: {
          email_verificado?: boolean
          id?: string
          paciente_cpf?: string | null
          paciente_email?: string | null
          paciente_id?: string | null
          paciente_nome?: string | null
          paciente_telefone?: string | null
          questionario_id?: string
          respondido_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionario_respostas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "questionario_respostas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "questionario_respostas_questionario_id_fkey"
            columns: ["questionario_id"]
            isOneToOne: false
            referencedRelation: "questionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      questionarios: {
        Row: {
          anonimo: boolean
          ativo: boolean
          campos_cadastro: NonNullable<Json>
          created_at: string
          descricao: string | null
          exigir_auth_email: boolean
          id: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anonimo?: boolean
          ativo?: boolean
          campos_cadastro?: NonNullable<Json>
          created_at?: string
          descricao?: string | null
          exigir_auth_email?: boolean
          id?: string
          titulo: string
          user_id?: string
        }
        Update: {
          anonimo?: boolean
          ativo?: boolean
          campos_cadastro?: NonNullable<Json>
          created_at?: string
          descricao?: string | null
          exigir_auth_email?: boolean
          id?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      recebimento_asaas_clientes: {
        Row: {
          ambiente: string
          asaas_customer_id: string
          clinica_id: string
          conta_cpf_cnpj: string
          created_at: string
          paciente_id: string
        }
        ComputedFields: never
        Insert: {
          ambiente: string
          asaas_customer_id: string
          clinica_id: string
          conta_cpf_cnpj?: string
          created_at?: string
          paciente_id: string
        }
        Update: {
          ambiente?: string
          asaas_customer_id?: string
          clinica_id?: string
          conta_cpf_cnpj?: string
          created_at?: string
          paciente_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recebimento_asaas_clientes_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "recebimento_asaas_clientes_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      recebimento_asaas_contas: {
        Row: {
          ambiente: string
          api_key_cifrada: string | null
          api_key_final: string | null
          asaas_webhook_id: string | null
          auto_agendamento: boolean
          auto_chegada: boolean
          auto_finalizacao: boolean
          clinica_id: string
          conectado_em: string | null
          conta_cpf_cnpj: string | null
          conta_email: string | null
          conta_nome: string | null
          conta_status: string | null
          created_at: string
          status: string
          ultimo_erro: string | null
          ultimo_evento_em: string | null
          updated_at: string
          vencimento_dias: number
          wallet_id: string | null
          webhook_chave: string
          webhook_token_cifrado: string | null
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          api_key_cifrada?: string | null
          api_key_final?: string | null
          asaas_webhook_id?: string | null
          auto_agendamento?: boolean
          auto_chegada?: boolean
          auto_finalizacao?: boolean
          clinica_id: string
          conectado_em?: string | null
          conta_cpf_cnpj?: string | null
          conta_email?: string | null
          conta_nome?: string | null
          conta_status?: string | null
          created_at?: string
          status?: string
          ultimo_erro?: string | null
          ultimo_evento_em?: string | null
          updated_at?: string
          vencimento_dias?: number
          wallet_id?: string | null
          webhook_chave?: string
          webhook_token_cifrado?: string | null
        }
        Update: {
          ambiente?: string
          api_key_cifrada?: string | null
          api_key_final?: string | null
          asaas_webhook_id?: string | null
          auto_agendamento?: boolean
          auto_chegada?: boolean
          auto_finalizacao?: boolean
          clinica_id?: string
          conectado_em?: string | null
          conta_cpf_cnpj?: string | null
          conta_email?: string | null
          conta_nome?: string | null
          conta_status?: string | null
          created_at?: string
          status?: string
          ultimo_erro?: string | null
          ultimo_evento_em?: string | null
          updated_at?: string
          vencimento_dias?: number
          wallet_id?: string | null
          webhook_chave?: string
          webhook_token_cifrado?: string | null
        }
        Relationships: []
      }
      recebimento_asaas_eventos: {
        Row: {
          clinica_id: string
          evento: string
          evento_id: string
          id: string
          payload: NonNullable<Json>
          payment_id: string | null
          processado_em: string | null
          recebido_em: string
        }
        ComputedFields: never
        Insert: {
          clinica_id: string
          evento: string
          evento_id: string
          id?: string
          payload: NonNullable<Json>
          payment_id?: string | null
          processado_em?: string | null
          recebido_em?: string
        }
        Update: {
          clinica_id?: string
          evento?: string
          evento_id?: string
          id?: string
          payload?: NonNullable<Json>
          payment_id?: string | null
          processado_em?: string | null
          recebido_em?: string
        }
        Relationships: []
      }
      recebimento_cobrancas: {
        Row: {
          agendamento_id: string | null
          ambiente: string
          asaas_customer_id: string
          asaas_payment_id: string
          clinica_id: string
          created_at: string
          criado_por: string | null
          enviado_whatsapp_em: string | null
          forma_pagamento: string | null
          id: string
          invoice_url: string
          lancamento_id: string | null
          momento: string
          paciente_id: string | null
          pago_em: string | null
          pix_copia_cola: string | null
          status: string
          updated_at: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          ambiente: string
          asaas_customer_id: string
          asaas_payment_id: string
          clinica_id: string
          created_at?: string
          criado_por?: string | null
          enviado_whatsapp_em?: string | null
          forma_pagamento?: string | null
          id?: string
          invoice_url: string
          lancamento_id?: string | null
          momento?: string
          paciente_id?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          status?: string
          updated_at?: string
          valor: number
          vencimento: string
        }
        Update: {
          agendamento_id?: string | null
          ambiente?: string
          asaas_customer_id?: string
          asaas_payment_id?: string
          clinica_id?: string
          created_at?: string
          criado_por?: string | null
          enviado_whatsapp_em?: string | null
          forma_pagamento?: string | null
          id?: string
          invoice_url?: string
          lancamento_id?: string | null
          momento?: string
          paciente_id?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          status?: string
          updated_at?: string
          valor?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "recebimento_cobrancas_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebimento_cobrancas_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebimento_cobrancas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "recebimento_cobrancas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      receita_modelos: {
        Row: {
          created_at: string
          formulas: NonNullable<Json>
          id: string
          medicamentos: NonNullable<Json>
          nome: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          formulas?: NonNullable<Json>
          id?: string
          medicamentos?: NonNullable<Json>
          nome: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          formulas?: NonNullable<Json>
          id?: string
          medicamentos?: NonNullable<Json>
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      resumo_prontuario: {
        Row: {
          created_at: string
          id: string
          id_medico: string
          paciente_id: string
          paciente_updated_at: string | null
          resumo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          id_medico?: string
          paciente_id: string
          paciente_updated_at?: string | null
          resumo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          id_medico?: string
          paciente_id?: string
          paciente_updated_at?: string | null
          resumo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumo_prontuario_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "resumo_prontuario_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      servicos_produtos: {
        Row: {
          ativo: boolean
          created_at: string
          desconto_max: number | null
          desconto_max_tipo: string
          descricao: string | null
          id: string
          nome: string
          padrao: boolean
          updated_at: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          desconto_max?: number | null
          desconto_max_tipo?: string
          descricao?: string | null
          id?: string
          nome: string
          padrao?: boolean
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          desconto_max?: number | null
          desconto_max_tipo?: string
          descricao?: string | null
          id?: string
          nome?: string
          padrao?: boolean
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      signature_pkce_sessions: {
        Row: {
          code_verifier_encrypted: string
          created_at: string
          doctor_id: string
          expires_at: string
          id: string
          request_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code_verifier_encrypted: string
          created_at?: string
          doctor_id: string
          expires_at?: string
          id?: string
          request_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          code_verifier_encrypted?: string
          created_at?: string
          doctor_id?: string
          expires_at?: string
          id?: string
          request_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      signature_psc_link_sessions: {
        Row: {
          api_key: string | null
          certificate_subject: string | null
          created_at: string
          doctor_id: string
          expires_at: string
          holder_document: string | null
          id: string
          psc_name: string
          redirect_uri: string | null
          state: string
          status: string
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          api_key?: string | null
          certificate_subject?: string | null
          created_at?: string
          doctor_id: string
          expires_at?: string
          holder_document?: string | null
          id?: string
          psc_name: string
          redirect_uri?: string | null
          state: string
          status?: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          api_key?: string | null
          certificate_subject?: string | null
          created_at?: string
          doctor_id?: string
          expires_at?: string
          holder_document?: string | null
          id?: string
          psc_name?: string
          redirect_uri?: string | null
          state?: string
          status?: string
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      sncr_numeracoes: {
        Row: {
          ambiente: string
          conselho: string
          created_at: string
          documento_conselho: string
          id: string
          numero: string
          reservado_em: string | null
          status: string
          tipo: string
          uf: string
          usado_em: string | null
          user_id: string
          uso: Json | null
        }
        ComputedFields: never
        Insert: {
          ambiente: string
          conselho: string
          created_at?: string
          documento_conselho: string
          id?: string
          numero: string
          reservado_em?: string | null
          status?: string
          tipo: string
          uf: string
          usado_em?: string | null
          user_id?: string
          uso?: Json | null
        }
        Update: {
          ambiente?: string
          conselho?: string
          created_at?: string
          documento_conselho?: string
          id?: string
          numero?: string
          reservado_em?: string | null
          status?: string
          tipo?: string
          uf?: string
          usado_em?: string | null
          user_id?: string
          uso?: Json | null
        }
        Relationships: []
      }
      substancias: {
        Row: {
          api_id: number | null
          created_at: string
          grupo_busca: string | null
          id_substancia: string
          lista_portaria344: string | null
          nome_dcb: string
          nome_exibicao: string
          tipo_receita: string | null
        }
        ComputedFields: never
        Insert: {
          api_id?: number | null
          created_at?: string
          grupo_busca?: string | null
          id_substancia?: string
          lista_portaria344?: string | null
          nome_dcb: string
          nome_exibicao: string
          tipo_receita?: string | null
        }
        Update: {
          api_id?: number | null
          created_at?: string
          grupo_busca?: string | null
          id_substancia?: string
          lista_portaria344?: string | null
          nome_dcb?: string
          nome_exibicao?: string
          tipo_receita?: string | null
        }
        Relationships: []
      }
      termo_assinaturas: {
        Row: {
          assinado_em: string
          checkbox_aceito: boolean
          email_verificado: boolean
          id: string
          paciente_cpf: string
          paciente_email: string
          paciente_id: string | null
          paciente_nome: string
          termo_id: string
          texto_final: string
        }
        ComputedFields: never
        Insert: {
          assinado_em?: string
          checkbox_aceito?: boolean
          email_verificado?: boolean
          id?: string
          paciente_cpf: string
          paciente_email: string
          paciente_id?: string | null
          paciente_nome: string
          termo_id: string
          texto_final: string
        }
        Update: {
          assinado_em?: string
          checkbox_aceito?: boolean
          email_verificado?: boolean
          id?: string
          paciente_cpf?: string
          paciente_email?: string
          paciente_id?: string | null
          paciente_nome?: string
          termo_id?: string
          texto_final?: string
        }
        Relationships: [
          {
            foreignKeyName: "termo_assinaturas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "termo_assinaturas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "termo_assinaturas_termo_id_fkey"
            columns: ["termo_id"]
            isOneToOne: false
            referencedRelation: "termos"
            referencedColumns: ["id"]
          },
        ]
      }
      termo_email_codigos: {
        Row: {
          codigo: string
          created_at: string
          email: string
          expira_em: string
          id: string
          tentativas: number
          termo_id: string
          verificado: boolean
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          email: string
          expira_em: string
          id?: string
          tentativas?: number
          termo_id: string
          verificado?: boolean
        }
        Update: {
          codigo?: string
          created_at?: string
          email?: string
          expira_em?: string
          id?: string
          tentativas?: number
          termo_id?: string
          verificado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "termo_email_codigos_termo_id_fkey"
            columns: ["termo_id"]
            isOneToOne: false
            referencedRelation: "termos"
            referencedColumns: ["id"]
          },
        ]
      }
      termos: {
        Row: {
          ativo: boolean
          checkbox_label: string
          corpo: string
          created_at: string
          id: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          checkbox_label?: string
          corpo: string
          created_at?: string
          id?: string
          titulo: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          checkbox_label?: string
          corpo?: string
          created_at?: string
          id?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      timeline_events: {
        Row: {
          created_at: string
          event_date: string
          icon: string
          id: string
          paciente_id: string
          ref_id: string | null
          ref_type: string | null
          sub: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_date: string
          icon: string
          id?: string
          paciente_id: string
          ref_id?: string | null
          ref_type?: string | null
          sub?: string | null
          title: string
          type: string
          user_id?: string
        }
        Update: {
          created_at?: string
          event_date?: string
          icon?: string
          id?: string
          paciente_id?: string
          ref_id?: string | null
          ref_type?: string | null
          sub?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timeline_events_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "timeline_events_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      triagens: {
        Row: {
          agendamento_id: string | null
          alergias: string | null
          altura: number | null
          consulta_id: string | null
          created_at: string
          dor: number | null
          fc: number | null
          fluxo_id: string | null
          fr: number | null
          glicemia: number | null
          id: string
          id_medico: string
          medicamentos: string | null
          motivo_alteracao: string | null
          observacoes: string | null
          pa_diastolica: number | null
          pa_sistolica: number | null
          paciente_id: string
          peso: number | null
          profissional_nome: string
          profissional_registro: string | null
          queixa_principal: string | null
          realizado_em: string
          risco: string | null
          spo2: number | null
          temperatura: number | null
          updated_at: string
          timeline_triagem_resumo: string | null
        }
        ComputedFields: "timeline_triagem_resumo"
        Insert: {
          agendamento_id?: string | null
          alergias?: string | null
          altura?: number | null
          consulta_id?: string | null
          created_at?: string
          dor?: number | null
          fc?: number | null
          fluxo_id?: string | null
          fr?: number | null
          glicemia?: number | null
          id?: string
          id_medico?: string
          medicamentos?: string | null
          motivo_alteracao?: string | null
          observacoes?: string | null
          pa_diastolica?: number | null
          pa_sistolica?: number | null
          paciente_id: string
          peso?: number | null
          profissional_nome: string
          profissional_registro?: string | null
          queixa_principal?: string | null
          realizado_em?: string
          risco?: string | null
          spo2?: number | null
          temperatura?: number | null
          updated_at?: string
        }
        Update: {
          agendamento_id?: string | null
          alergias?: string | null
          altura?: number | null
          consulta_id?: string | null
          created_at?: string
          dor?: number | null
          fc?: number | null
          fluxo_id?: string | null
          fr?: number | null
          glicemia?: number | null
          id?: string
          id_medico?: string
          medicamentos?: string | null
          motivo_alteracao?: string | null
          observacoes?: string | null
          pa_diastolica?: number | null
          pa_sistolica?: number | null
          paciente_id?: string
          peso?: number | null
          profissional_nome?: string
          profissional_registro?: string | null
          queixa_principal?: string | null
          realizado_em?: string
          risco?: string | null
          spo2?: number | null
          temperatura?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "triagens_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_consulta_id_fkey"
            columns: ["consulta_id"]
            isOneToOne: false
            referencedRelation: "consulta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_fluxo_id_fkey"
            columns: ["fluxo_id"]
            isOneToOne: false
            referencedRelation: "atendimento_fluxo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "triagens_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      tuss_procedimentos: {
        Row: {
          classe: string | null
          codigo_tuss: string
          created_at: string
          dados_originais: NonNullable<Json>
          descricao: string | null
          fim_implantacao: string | null
          fim_vigencia: string | null
          grupo: string | null
          id: string
          inicio_vigencia: string | null
          nome: string
          status: string | null
          subgrupo: string | null
          tabela: string
          ultima_sincronizacao: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classe?: string | null
          codigo_tuss: string
          created_at?: string
          dados_originais?: NonNullable<Json>
          descricao?: string | null
          fim_implantacao?: string | null
          fim_vigencia?: string | null
          grupo?: string | null
          id?: string
          inicio_vigencia?: string | null
          nome: string
          status?: string | null
          subgrupo?: string | null
          tabela?: string
          ultima_sincronizacao?: string | null
          updated_at?: string
        }
        Update: {
          classe?: string | null
          codigo_tuss?: string
          created_at?: string
          dados_originais?: NonNullable<Json>
          descricao?: string | null
          fim_implantacao?: string | null
          fim_vigencia?: string | null
          grupo?: string | null
          id?: string
          inicio_vigencia?: string | null
          nome?: string
          status?: string | null
          subgrupo?: string | null
          tabela?: string
          ultima_sincronizacao?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tuss_sync_log: {
        Row: {
          created_at: string
          data_fim: string | null
          data_inicio: string
          id: string
          mensagem_erro: string | null
          paginas_processadas: number
          paginas_total: number
          quantidade_atualizadas: number
          quantidade_erros: number
          quantidade_novas: number
          quantidade_processada: number
          status: string
          tabela: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          id?: string
          mensagem_erro?: string | null
          paginas_processadas?: number
          paginas_total?: number
          quantidade_atualizadas?: number
          quantidade_erros?: number
          quantidade_novas?: number
          quantidade_processada?: number
          status?: string
          tabela?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          id?: string
          mensagem_erro?: string | null
          paginas_processadas?: number
          paginas_total?: number
          quantidade_atualizadas?: number
          quantidade_erros?: number
          quantidade_novas?: number
          quantidade_processada?: number
          status?: string
          tabela?: string
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_conversas: {
        Row: {
          created_at: string
          id: string
          id_medico: string
          mensagens: NonNullable<Json>
          paciente_id: string | null
          telefone: string
          ultima_interacao: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          id_medico: string
          mensagens?: NonNullable<Json>
          paciente_id?: string | null
          telefone: string
          ultima_interacao?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          id_medico?: string
          mensagens?: NonNullable<Json>
          paciente_id?: string | null
          telefone?: string
          ultima_interacao?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["paciente_id"]
          },
          {
            foreignKeyName: "whatsapp_conversas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes_cadastro"
            referencedColumns: ["paciente_id"]
          },
        ]
      }
      whatsapp_messages: {
        Row: {
          content: string | null
          created_at: string
          direction: string
          id: string
          message_type: string
          wa_from: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          direction: string
          id?: string
          message_type?: string
          wa_from: string
          wa_message_id?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string
          direction?: string
          id?: string
          message_type?: string
          wa_from?: string
          wa_message_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      pacientes_cadastro: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          complemento: string | null
          convenio: string | null
          cpf: string | null
          created_at: string | null
          data_nascimento: string | null
          email: string | null
          endereco: string | null
          etnia: string | null
          grupo: string | null
          logradouro: string | null
          mae: string | null
          medico: string | null
          name: string | null
          naturalidade: string | null
          numero: string | null
          ocupacao: string | null
          paciente_id: string | null
          pai: string | null
          raca_cor: string | null
          sexo: string | null
          sus: string | null
          telefone: string | null
          uf: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          convenio?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          etnia?: string | null
          grupo?: string | null
          logradouro?: string | null
          mae?: string | null
          medico?: string | null
          name?: string | null
          naturalidade?: string | null
          numero?: string | null
          ocupacao?: string | null
          paciente_id?: string | null
          pai?: string | null
          raca_cor?: string | null
          sexo?: string | null
          sus?: string | null
          telefone?: string | null
          uf?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          convenio?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          etnia?: string | null
          grupo?: string | null
          logradouro?: string | null
          mae?: string | null
          medico?: string | null
          name?: string | null
          naturalidade?: string | null
          numero?: string | null
          ocupacao?: string | null
          paciente_id?: string | null
          pai?: string | null
          raca_cor?: string | null
          sexo?: string | null
          sus?: string | null
          telefone?: string | null
          uf?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acesso_bloqueado: { Args: { uid: string }; Returns: boolean }
      agenda_online_novo_link: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      agenda_online_preparar: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      agenda_publica_reservar: {
        Args: {
          p_cpf: string
          p_email: string
          p_inicio: string
          p_ip_hash: string
          p_medico_id: string
          p_nome: string
          p_telefone: string
          p_token: string
        }
        Returns: Json
      }
      ajuda_sem_acento: { Args: { t: string }; Returns: string }
      aplicar_agendamentos_assinatura: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      atendimento_cobrancas: {
        Args: { p_ids: string[] }
        Returns: {
          desconto: number
          id: string
          pago: boolean
          produto_id: string
          valor: number
        }[]
      }
      atendimento_etapas_garantir: {
        Args: Record<PropertyKey, never>
        Returns: {
          acao_ao_entrar: string
          arquivada: boolean
          atalho: string
          cor: string
          created_at: string
          destinos_permitidos: string[]
          encaminhar_para: string | null
          exige_pagamento: boolean
          gatilho_cobranca: boolean
          gatilho_confirmar: boolean
          gatilho_notificar: boolean
          id: string
          id_medico: string
          limite_minutos: number | null
          nome: string
          ordem: number
          tipo: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "atendimento_etapas"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      avaliar_condicao: {
        Args: { p_condicao: Json; p_resultado: Json }
        Returns: boolean
      }
      avaliar_resultado_exame: {
        Args: {
          p_exame_id: string
          p_paciente_id: string
          p_resultado: Json
          p_tuss_procedimento_id: string
        }
        Returns: {
          protocolo_id: string
          protocolo_titulo: string
          regra_id: string
          status_protocolo: string
          tarefa_id: string
        }[]
      }
      avaliar_resultado_tarefa: {
        Args: { p_resultado: Json; p_tarefa_id: string }
        Returns: {
          regra_id: string
          status: string
          tarefas_criadas: number
        }[]
      }
      buscar_base_conhecimento: {
        Args: {
          p_ia: string
          p_limit?: number
          p_medico_id: string
          p_mensagem: string
        }
        Returns: {
          base_nome: string
          conteudo: string
          rank: number
        }[]
      }
      buscar_base_conhecimento_sistema: {
        Args: { p_limit?: number; p_mensagem: string }
        Returns: {
          conteudo: string
          rank: number
          titulo: string
        }[]
      }
      buscar_cid10: {
        Args: { p_limit?: number; termo: string }
        Returns: {
          codigo: string
          descricao: string
        }[]
      }
      buscar_comerciais: {
        Args: { termo: string }
        Returns: {
          composicao: string
          fabricante: string
          nome_comercial: string
          qtd_apresentacoes: number
        }[]
      }
      buscar_genericos: {
        Args: { termo: string }
        Returns: {
          grupo_busca: string
          id_substancia: string
          nome_exibicao: string
          qtd_fabricantes: number
        }[]
      }
      buscar_pacientes: {
        Args: { p_limit?: number; termo: string }
        Returns: {
          cpf: string
          data_nascimento: string
          name: string
          paciente_id: string
          sobrenome: string
        }[]
      }
      buscar_parentes_possiveis: {
        Args: { p_limit?: number; p_paciente_id: string }
        Returns: {
          cpf: string
          data_nascimento: string
          motivo: string
          name: string
          paciente_id: string
          parentesco_sugerido: string
        }[]
      }
      buscar_tuss:
        | {
            Args: { p_limit?: number; p_tabela?: string; termo: string }
            Returns: {
              classe: string
              codigo_tuss: string
              descricao: string
              grupo: string
              id: string
              nome: string
              subgrupo: string
            }[]
          }
        | {
            Args: {
              p_limit?: number
              p_tabela?: string
              p_usar_alias?: boolean
              p_user_id?: string
              termo: string
            }
            Returns: {
              classe: string
              codigo_tuss: string
              descricao: string
              grupo: string
              id: string
              nome: string
              subgrupo: string
            }[]
          }
      cid_compativel: {
        Args: { p_cid_paciente: string; p_cid_protocolo: string }
        Returns: boolean
      }
      clinica_convidar: {
        Args: {
          p_email: string
          p_nome: string
          p_papel: string
          p_registro?: string
        }
        Returns: string
      }
      clinica_id: { Args: Record<PropertyKey, never>; Returns: string }
      clinica_membro_atualizar: {
        Args: {
          p_id: string
          p_nome?: string
          p_papel?: string
          p_registro?: string
          p_status?: string
        }
        Returns: undefined
      }
      clinica_membro_remover: { Args: { p_id: string }; Returns: undefined }
      consolidar_interacoes_crfmg: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      convite_aceitar: { Args: { p_token: string }; Returns: Json }
      convite_info: { Args: { p_token: string }; Returns: Json }
      formulario_publico: { Args: { p_id: string }; Returns: Json }
      gerar_tarefas_protocolo: {
        Args: { p_vinculo_id: string }
        Returns: undefined
      }
      grafo_familiar: { Args: { p_paciente_id?: string }; Returns: Json }
      grau_do_parentesco: { Args: { termo: string }; Returns: string }
      grupo_busca_substancia: { Args: { nome_dcb: string }; Returns: string }
      historico_familiar_cids: {
        Args: { p_paciente_id: string }
        Returns: {
          cid_code: string
          cid_descricao: string
          grau: string
          parente_id: string
          parente_nome: string
          parentesco: string
        }[]
      }
      listar_apresentacoes_comercial: {
        Args: { p_fabricante?: string; p_nome_comercial: string }
        Returns: {
          apresentacao: string
          apresentacao_original: string
          posologia_padrao: string
        }[]
      }
      listar_apresentacoes_generico: {
        Args: { p_fabricante?: string; p_id_substancia: string }
        Returns: {
          apresentacao: string
          apresentacao_original: string
          posologia_padrao: string
        }[]
      }
      listar_fabricantes_generico: {
        Args: { p_id_substancia: string }
        Returns: {
          fabricante: string
        }[]
      }
      minha_clinica: { Args: Record<PropertyKey, never>; Returns: Json }
      normaliza_substancia: { Args: { t: string }; Returns: string }
      paciente_atende_criterio: {
        Args: { p_criterio: Json; p_paciente_id: string }
        Returns: boolean
      }
      paciente_cadastro_salvar: {
        Args: { p_dados: Json; p_id: string }
        Returns: string
      }
      papel_clinica: { Args: Record<PropertyKey, never>; Returns: string }
      parentesco_papel: { Args: { termo: string }; Returns: string }
      parentesco_papel_composto: {
        Args: { papel1: string; papel2: string }
        Returns: string
      }
      parentesco_papel_oposto: { Args: { papel: string }; Returns: string }
      parentesco_reciproco: { Args: { termo: string }; Returns: string }
      parentesco_termo_por_papel: { Args: { papel: string }; Returns: string }
      prontuario_nome_autor: { Args: { uid: string }; Returns: string }
      registrar_consumo: {
        Args: {
          p_assinatura_id: string
          p_quantidade: number
          p_recurso: string
        }
        Returns: number
      }
      relatorio_protocolos: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          action_type: string
          age: number
          cid: string
          doctor: string
          due: string
          id: string
          late: boolean
          notice_desc: string
          notice_type: string
          paciente_id: string
          patient: string
          protocol: string
          protocolo_id: string
          specialty: string
          status: string
        }[]
      }
      salvar_protocolo: { Args: { p_payload: Json }; Returns: Json }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sincronizar_apresentacao_legivel: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sincronizar_protocolo: {
        Args: { p_protocolo_id: string }
        Returns: undefined
      }
      sincronizar_protocolos_paciente: {
        Args: { p_paciente_id: string }
        Returns: undefined
      }
      sncr_concluir_numero: {
        Args: { p_id: string; p_status: string; p_uso?: Json }
        Returns: undefined
      }
      sncr_registrar_numeracoes: {
        Args: {
          p_ambiente: string
          p_conselho: string
          p_documento: string
          p_fim?: string
          p_inicio?: string
          p_numeros?: string[]
          p_tipo: string
          p_uf: string
        }
        Returns: number
      }
      sncr_reservar_numero: {
        Args: { p_ambiente: string; p_tipo: string }
        Returns: {
          id: string
          numero: string
        }[]
      }
      sobrenome_paciente: { Args: { nome: string }; Returns: string }
      termo_publico: { Args: { p_id: string }; Returns: Json }
      timeline_dia: { Args: { ts: string }; Returns: string }
      timeline_hora: { Args: { ts: string }; Returns: string }
      timeline_registrar: {
        Args: {
          p_clinica: string
          p_icone: string
          p_paciente: string
          p_quando: string
          p_ref_id: string
          p_ref_type: string
          p_sub: string
          p_tipo: string
          p_titulo: string
        }
        Returns: undefined
      }
      timeline_triagem_resumo: {
        Args: {
          t: Omit<
            Database["public"]["Tables"]["triagens"]["Row"],
            Database["public"]["Tables"]["triagens"]["ComputedFields"]
          >
        }
        Returns: string
      }
      unaccent: { Args: { "": string }; Returns: string }
      verificar_interacoes: {
        Args: { p_termos: string[] }
        Returns: {
          acao: string
          farmaco_1: string
          farmaco_2: string
          id: string
          mecanismo_efeito: string
          recomendacoes: string
        }[]
      }
      verificar_interacoes_selecionados: {
        Args: { p_medicamento_ids: string[] }
        Returns: {
          descricao: string
          fonte: string
          gravidade: string
          id_interacao: string
          medicamento_a: string
          medicamento_b: string
          substancia_a: string
          substancia_b: string
        }[]
      }
      vincular_crfmg_substancias: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
