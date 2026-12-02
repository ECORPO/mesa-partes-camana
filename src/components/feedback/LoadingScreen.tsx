export function LoadingScreen({ label = 'Cargando...' }: { label?: string }) {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-200 border-t-primary-600" />
        <p className="text-sm text-slate-600">{label}</p>
      </div>
    </div>
  );
}
