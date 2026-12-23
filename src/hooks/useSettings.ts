import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export function useSettings() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['settings'],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('settings')
        .select('*')
        .eq('id', 1)
        .single();
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });
}
