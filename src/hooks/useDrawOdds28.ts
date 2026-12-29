import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseOdds28 } from "@/lib/drawOdds28";
import { CSV_VERSION } from "@/utils/csvVersion";

export function useDrawOdds28(enabled: boolean, userId?: string, filename = "Ant_28_Odds.csv") {
  return useQuery({
    queryKey: ["draw-odds-28", filename, CSV_VERSION, userId],
    enabled: enabled && !!userId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in to view 2028 odds.");
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serve-csv?file=${encodeURIComponent(filename)}`,
        { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" },
      );
      if (!response.ok) throw new Error(response.status === 404
        ? `${filename} has not been uploaded yet.`
        : "Unable to load 2028 odds. Please try again.");
      return parseOdds28(await response.text());
    },
  });
}