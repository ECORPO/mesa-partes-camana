export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      municipalidades: {
        Row: { id: string; ubigeo: string; nombre: string; tipo: 'provincial' | 'distrital'; provincia: string | null; departamento: string; ruc: string | null; direccion: string | null; telefono: string | null; email_contacto: string | null; zona_horaria: string; logo_url: string | null; activo: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; ubigeo: string; nombre: string; tipo?: 'provincial' | 'distrital'; provincia?: string | null; departamento?: string; ruc?: string | null; direccion?: string | null; telefono?: string | null; email_contacto?: string | null; zona_horaria?: string; logo_url?: string | null; activo?: boolean; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['municipalidades']['Insert']>;
        Relationships: [];
      };
      areas: {
        Row: { id: string; municipalidad_id: string; parent_id: string | null; codigo: string; nombre: string; tipo: string; siglas: string | null; email: string | null; telefono: string | null; responsable_id: string | null; activo: boolean; orden: number; created_at: string; updated_at: string };
        Insert: { id?: string; municipalidad_id: string; parent_id?: string | null; codigo: string; nombre: string; tipo?: string; siglas?: string | null; email?: string | null; telefono?: string | null; responsable_id?: string | null; activo?: boolean; orden?: number; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['areas']['Insert']>;
        Relationships: [];
      };
      perfiles: {
        Row: { id: string; municipalidad_id: string | null; area_id: string | null; rol: 'superadmin' | 'admin_municipal' | 'operador_mesa_partes' | 'jefe_area' | 'funcionario' | 'auditor'; nombres: string; apellidos: string | null; dni: string | null; cargo: string | null; telefono: string | null; activo: boolean; created_at: string; updated_at: string };
        Insert: { id: string; municipalidad_id?: string | null; area_id?: string | null; rol?: Database['public']['Tables']['perfiles']['Row']['rol']; nombres: string; apellidos?: string | null; dni?: string | null; cargo?: string | null; telefono?: string | null; activo?: boolean; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['perfiles']['Insert']>;
        Relationships: [];
      };
      administrados: {
        Row: { id: string; municipalidad_id: string; tipo_persona: 'natural' | 'juridica'; numero_documento: string; nombres: string | null; apellidos: string | null; razon_social: string | null; email: string | null; telefono: string | null; direccion: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; municipalidad_id: string; tipo_persona?: 'natural' | 'juridica'; numero_documento: string; nombres?: string | null; apellidos?: string | null; razon_social?: string | null; email?: string | null; telefono?: string | null; direccion?: string | null; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['administrados']['Insert']>;
        Relationships: [];
      };
      tupa_procedimientos: {
        Row: { id: string; municipalidad_id: string; codigo: string; denominacion: string; descripcion: string | null; area_responsable_id: string | null; plazo_atencion_dias: number; costo: number; silencio_administrativo: string | null; base_legal: string | null; palabras_clave: string[]; version: number; vigente_desde: string; vigente_hasta: string | null; activo: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; municipalidad_id: string; codigo: string; denominacion: string; descripcion?: string | null; area_responsable_id?: string | null; plazo_atencion_dias?: number; costo?: number; silencio_administrativo?: string | null; base_legal?: string | null; palabras_clave?: string[]; version?: number; vigente_desde?: string; vigente_hasta?: string | null; activo?: boolean; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['tupa_procedimientos']['Insert']>;
        Relationships: [];
      };
      tupa_requisitos: {
        Row: { id: string; tupa_id: string; orden: number; descripcion: string; obligatorio: boolean; tipo_documento: string | null; validable_por_ia: boolean; created_at: string };
        Insert: { id?: string; tupa_id: string; orden?: number; descripcion: string; obligatorio?: boolean; tipo_documento?: string | null; validable_por_ia?: boolean; created_at?: string };
        Update: Partial<Database['public']['Tables']['tupa_requisitos']['Insert']>;
        Relationships: [];
      };
      expedientes: {
        Row: { id: string; municipalidad_id: string; codigo_unico: string; numero_secuencial: number; anio: number; administrado_id: string; tupa_id: string | null; tipo_tramite: string; asunto: string; descripcion: string | null; folios: number; canal: 'virtual' | 'presencial'; estado: 'registrado' | 'validado_ia' | 'derivado' | 'en_proceso' | 'observado' | 'atendido' | 'archivado'; prioridad: 'normal' | 'urgente'; area_actual_id: string | null; area_sugerida_ia_id: string | null; ia_confianza_area: number | null; prioridad_sugerida_ia: 'normal' | 'urgente' | null; resumen_ia: string | null; ia_estado: 'pendiente' | 'procesando' | 'completado' | 'error' | 'omitido'; ia_modelo: string | null; ia_requisitos_completos: boolean | null; ia_confianza_requisitos: number | null; responsable_actual_id: string | null; respuesta: string | null; numero_resolucion: string | null; observacion: string | null; registrado_por: string | null; fecha_registro: string; fecha_validacion: string | null; fecha_derivacion: string | null; fecha_inicio_proceso: string | null; fecha_atencion: string | null; fecha_archivo: string | null; fecha_limite: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; municipalidad_id: string; codigo_unico?: string; numero_secuencial?: number; anio?: number; administrado_id: string; tupa_id?: string | null; tipo_tramite: string; asunto: string; descripcion?: string | null; folios?: number; canal?: 'virtual' | 'presencial'; estado?: Database['public']['Tables']['expedientes']['Row']['estado']; prioridad?: 'normal' | 'urgente'; area_actual_id?: string | null; area_sugerida_ia_id?: string | null; ia_confianza_area?: number | null; prioridad_sugerida_ia?: 'normal' | 'urgente' | null; resumen_ia?: string | null; ia_estado?: Database['public']['Tables']['expedientes']['Row']['ia_estado']; ia_modelo?: string | null; ia_requisitos_completos?: boolean | null; ia_confianza_requisitos?: number | null; responsable_actual_id?: string | null; respuesta?: string | null; numero_resolucion?: string | null; observacion?: string | null; registrado_por?: string | null; fecha_registro?: string; fecha_validacion?: string | null; fecha_derivacion?: string | null; fecha_inicio_proceso?: string | null; fecha_atencion?: string | null; fecha_archivo?: string | null; fecha_limite?: string | null; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['expedientes']['Insert']>;
        Relationships: [];
      };
      expediente_documentos: {
        Row: { id: string; expediente_id: string; municipalidad_id: string; tipo: string; nombre_archivo: string; storage_path: string; mime_type: string; tamano_bytes: number | null; paginas: number | null; hash_sha256: string | null; texto_extraido: string | null; ocr_usado: boolean; es_principal: boolean; visible_portal: boolean; generado_por_ia: boolean; subido_por: string | null; created_at: string };
        Insert: { id?: string; expediente_id: string; municipalidad_id: string; tipo?: string; nombre_archivo: string; storage_path: string; mime_type?: string; tamano_bytes?: number | null; paginas?: number | null; hash_sha256?: string | null; texto_extraido?: string | null; ocr_usado?: boolean; es_principal?: boolean; visible_portal?: boolean; generado_por_ia?: boolean; subido_por?: string | null; created_at?: string };
        Update: Partial<Database['public']['Tables']['expediente_documentos']['Insert']>;
        Relationships: [];
      };
      expediente_movimientos: {
        Row: { id: number; expediente_id: string; municipalidad_id: string; estado_anterior: string | null; estado_nuevo: string; area_origen_id: string | null; area_destino_id: string | null; usuario_id: string | null; accion: string; comentario: string | null; metadata: Json; created_at: string };
        Insert: { id?: number; expediente_id: string; municipalidad_id: string; estado_anterior?: string | null; estado_nuevo: string; area_origen_id?: string | null; area_destino_id?: string | null; usuario_id?: string | null; accion?: string; comentario?: string | null; metadata?: Json; created_at?: string };
        Update: Partial<Database['public']['Tables']['expediente_movimientos']['Insert']>;
        Relationships: [];
      };
      expediente_requisitos: {
        Row: { id: string; expediente_id: string; municipalidad_id: string; requisito_id: string | null; descripcion: string; obligatorio: boolean; cumple: boolean | null; verificado_por_ia: boolean; confianza: number | null; evidencia: string | null; corregido_por_usuario: boolean; verificado_por: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; expediente_id: string; municipalidad_id: string; requisito_id?: string | null; descripcion: string; obligatorio?: boolean; cumple?: boolean | null; verificado_por_ia?: boolean; confianza?: number | null; evidencia?: string | null; corregido_por_usuario?: boolean; verificado_por?: string | null; created_at?: string; updated_at?: string };
        Update: Partial<Database['public']['Tables']['expediente_requisitos']['Insert']>;
        Relationships: [];
      };
      ia_analisis: {
        Row: { id: string; municipalidad_id: string; expediente_id: string | null; documento_id: string | null; tipo_analisis: string; proveedor: string; modelo: string; prompt_version: string; estado: string; latencia_ms: number | null; tokens_entrada: number | null; tokens_salida: number | null; costo_estimado_usd: number | null; respuesta_raw: Json | null; resumen: string | null; area_sugerida_id: string | null; confianza_area: number | null; prioridad_sugerida: string | null; confianza_prioridad: number | null; requisitos_completos: boolean | null; requisitos_faltantes: Json; error_mensaje: string | null; created_at: string };
        Insert: Record<string, unknown>; Update: Record<string, unknown>; Relationships: [];
      };
      ia_feedback: {
        Row: { id: string; municipalidad_id: string; analisis_id: string | null; expediente_id: string; campo: string; valor_sugerido: string | null; valor_aceptado: string | null; aceptado: boolean; motivo_correccion: string | null; usuario_id: string | null; created_at: string };
        Insert: { id?: string; municipalidad_id: string; analisis_id?: string | null; expediente_id: string; campo: string; valor_sugerido?: string | null; valor_aceptado?: string | null; aceptado: boolean; motivo_correccion?: string | null; usuario_id?: string | null; created_at?: string };
        Update: Partial<Database['public']['Tables']['ia_feedback']['Insert']>;
        Relationships: [];
      };
      configuracion_ia: {
        Row: { municipalidad_id: string; proveedor: string; modelo: string; prompt_version: string; umbral_confianza_area: number; umbral_confianza_req: number; max_tokens: number; temperatura: number; activo: boolean; updated_at: string };
        Insert: Record<string, unknown>; Update: Record<string, unknown>; Relationships: [];
      };
      notificaciones: {
        Row: { id: string; municipalidad_id: string; destinatario_id: string; expediente_id: string | null; tipo: string; titulo: string; mensaje: string | null; leida: boolean; created_at: string };
        Insert: Record<string, unknown>; Update: { leida?: boolean }; Relationships: [];
      };
    };
    Views: {
      vw_kpi_tiempos_expediente: { Row: { id: string; municipalidad_id: string; codigo_unico: string; estado: string; prioridad: string; canal: string; min_recepcion: number | null; min_derivacion: number | null; min_asignacion: number | null; min_atencion: number | null; min_total: number | null; dentro_sla: boolean | null; fecha_registro: string }; Relationships: [] };
      vw_kpi_embudo_estado: { Row: { municipalidad_id: string; estado: string; total: number; horas_promedio_desde_registro: number | null }; Relationships: [] };
      vw_kpi_volumen_diario: { Row: { municipalidad_id: string; dia: string; canal: string; total: number; urgentes: number }; Relationships: [] };
      vw_kpi_acierto_ia: { Row: { municipalidad_id: string; periodo: string; campo: string; total_sugerencias: number; aceptadas: number; tasa_acierto_pct: number | null }; Relationships: [] };
      vw_kpi_tiempo_por_etapa: { Row: { municipalidad_id: string; etapa: string; transiciones: number; horas_promedio: number | null }; Relationships: [] };
      vw_kpi_cuellos_botella: { Row: { municipalidad_id: string; area_destino_id: string; area: string; expedientes: number; horas_promedio_permanencia: number | null; mediana_horas: number | null }; Relationships: [] };
      vw_kpi_resumen_municipalidad: { Row: { municipalidad_id: string; total_expedientes: number; en_tramite: number; atendidos: number; archivados: number; urgentes_pendientes: number; vencidos: number; horas_promedio_total: number | null }; Relationships: [] };
    };
    Functions: {
      fn_consultar_expediente_publico: {
        Args: { p_codigo: string; p_documento: string; p_ubigeo?: string | null };
        Returns: Json;
      };
      fn_recepcionar_expediente: {
        Args: { p_expediente_id: string };
        Returns: Json;
      };
      fn_derivar_expediente: {
        Args: { p_expediente_id: string; p_area_destino_id: string; p_comentario?: string | null };
        Returns: Json;
      };
      fn_atender_expediente: {
        Args: { p_expediente_id: string; p_respuesta: string; p_numero_resolucion?: string | null };
        Returns: Json;
      };
    };
    Enums: {
      rol_usuario: 'superadmin' | 'admin_municipal' | 'operador_mesa_partes' | 'jefe_area' | 'funcionario' | 'auditor';
      estado_expediente: 'registrado' | 'validado_ia' | 'derivado' | 'en_proceso' | 'observado' | 'atendido' | 'archivado';
      prioridad_expediente: 'normal' | 'urgente';
      canal_expediente: 'virtual' | 'presencial';
      tipo_persona: 'natural' | 'juridica';
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Inserts<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
