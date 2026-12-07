import type { Tables } from './database.types';

export type Perfil = Tables<'perfiles'>;
export type Area = Tables<'areas'>;
export type Expediente = Tables<'expedientes'>;
export type Administrado = Tables<'administrados'>;
export type TupaProcedimiento = Tables<'tupa_procedimientos'>;
export type TupaRequisito = Tables<'tupa_requisitos'>;
export type ExpedienteDocumento = Tables<'expediente_documentos'>;
export type ExpedienteMovimiento = Tables<'expediente_movimientos'>;
export type ExpedienteRequisito = Tables<'expediente_requisitos'>;
export type Notificacion = Tables<'notificaciones'>;

export type ExpedienteConRelaciones = Expediente & {
  administrado?: Administrado | null;
  area_actual?: Pick<Area, 'id' | 'nombre' | 'codigo' | 'siglas'> | null;
  area_sugerida_ia?: Pick<Area, 'id' | 'nombre' | 'codigo' | 'siglas'> | null;
  responsable_actual?: Pick<Perfil, 'id' | 'nombres' | 'apellidos' | 'cargo'> | null;
  tupa?: Pick<TupaProcedimiento, 'id' | 'codigo' | 'denominacion'> | null;
};
