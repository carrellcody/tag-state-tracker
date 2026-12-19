import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { usePersistedState } from "./usePersistedState";

/**
 * Applies a hunt code supplied by a map link and resets filters that could hide it.
 * Normal visits keep the existing session-persisted filter behavior.
 */
export function useLinkedHuntCodeFilter(storageKey: string, resetOtherFilters: () => void) {
  const [selected, setSelected] = usePersistedState<string[]>(storageKey, []);
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedHuntCode = (searchParams.get("huntCode") ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toUpperCase();

  const resetRef = useRef(resetOtherFilters);
  resetRef.current = resetOtherFilters;

  useEffect(() => {
    if (!linkedHuntCode) return;
    resetRef.current();
    setSelected([linkedHuntCode]);
  }, [linkedHuntCode, setSelected]);

  const handleChange = useCallback((next: string[]) => {
    setSelected(next);
    if (!linkedHuntCode) return;
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      params.delete("huntCode");
      return params;
    }, { replace: true });
  }, [linkedHuntCode, setSelected, setSearchParams]);

  return [selected, handleChange, linkedHuntCode] as const;
}
