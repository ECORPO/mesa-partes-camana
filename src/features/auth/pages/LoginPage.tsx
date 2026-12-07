import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, KeyRound, Wand2, Building2 } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { loginSchema, type LoginInput } from '../schemas/auth.schema';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PATHS } from '@/routes/paths';
import { getErrorMessage } from '@/lib/errors';
import {
  CATEGORIAS_ORGANIGRAMA,
  ORGANIGRAMA,
  PASSWORD_AREA,
  emailArea,
} from '@/lib/organigrama';

const ADMINISTRADORES = [
  { email: 'edsonpc700@gmail.com', label: 'Administrador principal' },
  { email: 'admin@municamana.gob.pe', label: 'Administrador municipal' },
];

export function LoginPage() {
  const { session, signIn, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState('');
  const from = (location.state as any)?.from?.pathname || PATHS.dashboard;
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  if (!loading && session) return <Navigate to={from} replace />;

  const onSubmit = async (data: LoginInput) => {
    setError(null);
    try { await signIn(data.email, data.password); navigate(from, { replace: true }); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  const aplicarCredenciales = (email: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', PASSWORD_AREA, { shouldValidate: true });
  };

  const onSeleccionarArea = (value: string) => {
    setSeleccion(value);
    if (!value) return;
    const [tipo, dato] = value.split(':');
    aplicarCredenciales(tipo === 'admin' ? dato : emailArea(dato));
  };

  const autocompletar = () => {
    if (seleccion) {
      const [tipo, dato] = seleccion.split(':');
      aplicarCredenciales(tipo === 'admin' ? dato : emailArea(dato));
      return;
    }
    aplicarCredenciales(ADMINISTRADORES[0].email);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 via-slate-50 to-primary-100 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-primary-100 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/escudo-camana.png" alt="Escudo de Camaná" className="mb-3 h-16 w-16 object-contain" />
          <h1 className="text-2xl font-bold text-primary-900">Mesa de Partes IA</h1>
          <p className="mt-1 text-sm text-slate-500">Municipalidad Provincial de Camaná</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Correo electrónico" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
          <Input label="Contraseña" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <LogIn className="h-4 w-4" />{isSubmitting ? 'Ingresando...' : 'Ingresar'}
          </Button>
        </form>

        <div className="mt-5 rounded-xl border border-primary-100 bg-primary-50/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-800">
            <KeyRound className="h-3.5 w-3.5" />Credenciales de acceso por área
          </div>
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
              <Building2 className="h-3.5 w-3.5" />Elige tu gerencia, subgerencia u oficina
            </span>
            <select
              value={seleccion}
              onChange={(e) => onSeleccionarArea(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
            >
              <option value="">Selecciona un área del organigrama...</option>
              <optgroup label="Administración del sistema">
                {ADMINISTRADORES.map((a) => (
                  <option key={a.email} value={`admin:${a.email}`}>{a.label} — {a.email}</option>
                ))}
              </optgroup>
              {CATEGORIAS_ORGANIGRAMA.map((categoria) => (
                <optgroup key={categoria} label={categoria}>
                  {ORGANIGRAMA.filter((a) => a.categoria === categoria).map((a) => (
                    <option key={a.siglas} value={`area:${a.siglas}`}>
                      {a.siglas} — {a.nombre}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Correo: <span className="font-mono text-slate-700">{seleccion ? (seleccion.startsWith('admin:') ? seleccion.slice(6) : emailArea(seleccion.slice(5))) : 'según el área elegida'}</span>
            {' · '}Clave: <span className="font-mono text-slate-700">{PASSWORD_AREA}</span>
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={autocompletar} className="mt-3 w-full">
            <Wand2 className="h-3.5 w-3.5" />Autocompletar credenciales
          </Button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Consulta ciudadana: <a href={PATHS.portal} className="text-primary-600 hover:underline">ver estado de expediente</a>
        </p>
      </div>
    </div>
  );
}
