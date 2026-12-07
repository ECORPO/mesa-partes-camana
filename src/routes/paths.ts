export const PATHS = {
  login: '/login',
  portal: '/portal',
  app: '/app',
  dashboard: '/app/dashboard',
  expedientes: '/app/expedientes',
  expedienteNuevo: '/app/expedientes/nuevo',
  expedienteDetalle: (id = ':id') => `/app/expedientes/${id}`,
  bandeja: '/app/bandeja',
  metricas: '/app/metricas',
} as const;
