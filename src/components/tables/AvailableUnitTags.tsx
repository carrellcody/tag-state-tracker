import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { parseUnitTagsCsv, tagsForUnit, TAG_SPECIES } from "@/lib/unitTags";
import { CSV_VERSION } from "@/utils/csvVersion";

export function AvailableUnitTags({ unit }: { unit: string }) {
  const { session, user } = useAuth();
  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ["map-unit-tags", CSV_VERSION, user?.id ?? "anonymous"],
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serve-csv?file=tags_by_unit.csv&v=${CSV_VERSION}`,
        { signal, cache: "no-store", headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} },
      );
      if (response.status === 401) throw new Error("Sign in to view available tags.");
      if (response.status === 403) throw new Error("Pro membership is required to view available tags.");
      if (response.status === 404) throw new Error("Tag lists are not available yet. Please check back after tags_by_unit.csv is uploaded.");
      if (!response.ok) throw new Error("Unable to load available tags. Please try again.");
      return parseUnitTagsCsv(await response.text());
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  // Hide previous data while refreshing so a replaced upload is never presented as current.
  const tags = tagsForUnit(data ?? [], unit);
  const rowCount = Math.max(...TAG_SPECIES.map((species) => tags[species].length));

  return (
    <section className="w-[min(420px,70vw)] bg-background text-foreground font-sans text-sm">
      <h2 className="font-semibold text-base mb-1">Unit {unit}</h2>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="font-semibold">Available tags</h3>
        <button onClick={() => refetch()} disabled={isFetching} className="text-primary underline text-xs disabled:opacity-50">Refresh tags</button>
      </div>
      {isPending || isFetching ? <p role="status">Loading available tags…</p> : error ? (
        <div className="space-y-2">
          <p role="alert">{error.message}</p>
          {error.message.startsWith("Sign in") ? <Link to="/auth" className="text-primary underline">Sign in</Link>
            : error.message.startsWith("Pro membership") ? <Link to="/subscription" className="text-primary underline">Get Pro access</Link>
            : <button onClick={() => refetch()} className="text-primary underline">Try again</button>}
        </div>
      ) : (
        <>
          <div role="region" aria-label={`Available tags for Unit ${unit}`} tabIndex={0}
            className="max-h-64 overflow-y-auto overscroll-contain border border-border rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            onWheel={(event) => event.stopPropagation()} onTouchMove={(event) => event.stopPropagation()}>
            <table aria-label={`Unit ${unit} tags by species`} className="w-full table-fixed text-xs">
              <thead className="sticky top-0 bg-muted">
                <tr>{TAG_SPECIES.map((species) => <th key={species} scope="col" className="px-2 py-2 text-left font-semibold border-b border-border">{species}</th>)}</tr>
              </thead>
              <tbody>
                {Array.from({ length: rowCount }, (_, index) => (
                  <tr key={index} className="border-b border-border last:border-0">
                    {TAG_SPECIES.map((species) => <td key={species} className="px-2 py-1.5 align-top break-all">{tags[species][index] ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rowCount === 0 && <p className="mt-2 text-muted-foreground">No available tags listed for this unit.</p>}
        </>
      )}
    </section>
  );
}