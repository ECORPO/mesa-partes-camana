import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Building2, LogIn } from 'lucide-react';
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
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  if (!loading && session) return <Navigate to={from} replace />;

  const onSubmit = async (data: LoginInput) => {
    setError(null);
    try { await signIn(data.email, data.password); navigate(from, { replace: true }); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 to-primary-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 text-white"><Building2 className="h-6 w-6" /></div>
          <h1 className="text-2xl font-bold text-slate-900">Mesa de Partes IA</h1>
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
        <p className="mt-6 text-center text-xs text-slate-500">
          Consulta ciudadana: <a href={PATHS.portal} className="text-primary-600 hover:underline">ver estado de expediente</a>
        </p>
      </div>
    </div>
  );
}
