import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Building2, LogIn, KeyRound, Wand2 } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { loginSchema, type LoginInput } from '../schemas/auth.schema';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PATHS } from '@/routes/paths';
import { getErrorMessage } from '@/lib/errors';

export function LoginPage() {
  const { session, signIn, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as any)?.from?.pathname || PATHS.dashboard;
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  if (!loading && session) return <Navigate to={from} replace />;

  const onSubmit = async (data: LoginInput) => {
    setError(null);
    try { await signIn(data.email, data.password); navigate(from, { replace: true }); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  const credenciales = { email: 'edsonpc700@gmail.com', password: 'Camana2026!' };

  const autocompletar = () => {
    setValue('email', credenciales.email, { shouldValidate: true });
    setValue('password', credenciales.password, { shouldValidate: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 via-slate-50 to-primary-100 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-primary-100 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-900 text-white"><Building2 className="h-6 w-6" /></div>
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
            <KeyRound className="h-3.5 w-3.5" />Credenciales de acceso rápido
          </div>
          <dl className="space-y-1 text-xs text-slate-600">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Usuario</dt>
              <dd className="truncate font-medium text-slate-700">{credenciales.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Contraseña</dt>
              <dd className="font-medium text-slate-700">{credenciales.password}</dd>
            </div>
          </dl>
          <Button type="button" variant="secondary" size="sm" onClick={autocompletar} className="mt-3 w-full">
            <Wand2 className="h-3.5 w-3.5" />Autocompletar
          </Button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Consulta ciudadana: <a href={PATHS.portal} className="text-primary-600 hover:underline">ver estado de expediente</a>
        </p>
      </div>
    </div>
  );
}
