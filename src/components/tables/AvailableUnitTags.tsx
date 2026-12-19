import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { parseUnitTagsCsv, tagsForUnit, parseUnitInfoCsv, infoForUnit, formatUnitInfoValue, TAG_SPECIES, type TagSpecies } from "@/lib/unitTags";
import { CSV_VERSION } from "@/utils/csvVersion";

const DRAW_PATHS: Record<TagSpecies, string> = {
  Elk: "/elk-draw",
  Deer: "/deer-draw",
  Pronghorn: "/antelope-draw",
};

export function AvailableUnitTags({ unit }: { unit: string }) {
  const unitInfo = useQuery({
    queryKey: ["map-unit-info", CSV_VERSION],
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serve-csv?file=UnitInfo.csv&v=${CSV_VERSION}`,
        { signal, cache: "no-store" },
      );
      if (response.status === 404) throw new Error("Land statistics are not available yet. Please check back after UnitInfo.csv is uploaded.");
      if (!response.ok) throw new Error("Unable to load land statistics. Please try again.");
      return parseUnitInfoCsv(await response.text());
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const info = infoForUnit(unitInfo.data ?? [], unit);
  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ["map-unit-tags", CSV_VERSION],
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serve-csv?file=tags_by_unit.csv&v=${CSV_VERSION}`,
        { signal, cache: "no-store" },
      );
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
    <section className="w-full bg-background text-foreground font-sans text-[21px] leading-normal">
      <h2 className="font-semibold text-2xl mb-1">Unit {unit}</h2>
      <div className="mb-3">
        {unitInfo.isPending || unitInfo.isFetching ? <p role="status">Loading land statistics…</p> : unitInfo.error ? (
          <div className="space-y-1">
            <p role="alert">{unitInfo.error.message}</p>
            <button onClick={() => unitInfo.refetch()} className="text-primary underline text-lg">Retry land statistics</button>
          </div>
        ) : (
          <>
            <dl aria-label={`Land statistics for Unit ${unit}`} className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted p-2 text-lg">
              <div><dt>Total Acres</dt><dd className="font-semibold mt-1">{formatUnitInfoValue(info?.Acres)}</dd></div>
              <div><dt>Public Acres</dt><dd className="font-semibold mt-1">{formatUnitInfoValue(info?.["Acres Public"])}</dd></div>
              <div><dt>Percent Public Land</dt><dd className="font-semibold mt-1">{formatUnitInfoValue(info?.percent_public, true)}</dd></div>
            </dl>
            {!info && <p className="mt-1 text-muted-foreground text-lg">No land statistics listed for this unit.</p>}
          </>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="font-semibold">Available tags</h3>
        <button onClick={() => { refetch(); unitInfo.refetch(); }} disabled={isFetching || unitInfo.isFetching} className="text-primary underline text-lg disabled:opacity-50">Refresh tags</button>
      </div>
      {isPending || isFetching ? <p role="status">Loading available tags…</p> : error ? (
        <div className="space-y-2">
          <p role="alert">{error.message}</p>
          <button onClick={() => refetch()} className="text-primary underline">Try again</button>
        </div>
      ) : (
        <>
          <div role="region" aria-label={`Available tags for Unit ${unit}`} tabIndex={0}
            className="max-h-64 overflow-y-auto overscroll-contain border border-border rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            onWheel={(event) => event.stopPropagation()} onTouchMove={(event) => event.stopPropagation()}>
            <table aria-label={`Unit ${unit} tags by species`} className="w-full table-fixed text-lg">
              <thead className="sticky top-0 bg-muted">
                <tr>{TAG_SPECIES.map((species) => <th key={species} scope="col" className="px-2 py-2 text-left font-semibold border-b border-border">{species}</th>)}</tr>
              </thead>
              <tbody>
                {Array.from({ length: rowCount }, (_, index) => (
                  <tr key={index} className="border-b border-border last:border-0">
                    {TAG_SPECIES.map((species) => {
                      const tag = tags[species][index];
                      return (
                        <td key={species} className="px-2 py-1.5 align-top break-all">
                          {tag ? (
                            <Link
                              to={`${DRAW_PATHS[species]}?huntCode=${encodeURIComponent(tag)}`}
                              onClick={(event) => event.stopPropagation()}
                              className="text-primary font-medium hover:underline"
                            >
                              {tag}
                            </Link>
                          ) : "—"}
                        </td>
                      );
                    })}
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