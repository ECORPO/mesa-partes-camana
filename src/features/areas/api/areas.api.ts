import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Area } from '@/types';

export async function fetchAreas() {
  const { data, error } = await supabase.from('areas').select('*').eq('activo', true).order('orden');
  if (error) throw error;
  return data as Area[];
}

export function useMiArea() {
  const { perfil } = useAuth();
  const query = useQuery({
    queryKey: ['areas'],
    queryFn: fetchAreas,
    enabled: Boolean(perfil),
  });
  return {
    ...query,
    miArea: query.data?.find((area) => area.id === perfil?.area_id) ?? null,
  };
}
