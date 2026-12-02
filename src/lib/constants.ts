export const ESTADOS = [
  'registrado', 'validado_ia', 'derivado', 'en_proceso', 'observado', 'atendido', 'archivado',
] as const;
export type EstadoExpediente = typeof ESTADOS[number];

export const ESTADO_LABELS: Record<EstadoExpediente, string> = {
  registrado: 'Registrado',
  validado_ia: 'Validado por IA',
  derivado: 'Derivado',
  en_proceso: 'En proceso',
  observado: 'Observado',
  atendido: 'Atendido',
  archivado: 'Archivado',
};

export const ESTADO_COLORS: Record<EstadoExpediente, string> = {
  registrado: 'bg-slate-100 text-slate-700',
  validado_ia: 'bg-indigo-100 text-indigo-700',
  derivado: 'bg-blue-100 text-blue-700',
  en_proceso: 'bg-amber-100 text-amber-700',
  observado: 'bg-red-100 text-red-700',
  atendido: 'bg-emerald-100 text-emerald-700',
  archivado: 'bg-gray-100 text-gray-600',
};

export const PRIORIDAD_LABELS: Record<string, string> = {
  normal: 'Normal',
  urgente: 'Urgente',
};

export const PRIORIDAD_COLORS: Record<string, string> = {
  normal: 'bg-slate-100 text-slate-700',
  urgente: 'bg-red-100 text-red-700',
};

export const CANAL_LABELS: Record<string, string> = {
  virtual: 'Virtual',
  presencial: 'Presencial',
};

export const ROL_LABELS: Record<string, string> = {
  superadmin: 'Superadministrador',
  admin_municipal: 'Administrador municipal',
  operador_mesa_partes: 'Operador mesa de partes',
  jefe_area: 'Jefe de área',
  funcionario: 'Funcionario',
  auditor: 'Auditor',
};

export const ROLES = Object.keys(ROL_LABELS);
