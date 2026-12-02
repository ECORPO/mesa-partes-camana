import { FileQuestion } from 'lucide-react';
export function EmptyState({ title = 'Sin registros', description }: { title?: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <FileQuestion className="h-10 w-10 text-slate-300" />
      <p className="mt-3 font-medium text-slate-700">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  );
}
