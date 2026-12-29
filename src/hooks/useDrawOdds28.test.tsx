import { renderHook, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDrawOdds28 } from "./useDrawOdds28";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "test-session" } } }) } } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("species odds requests", () => {
  it.each(["Ant_28_Odds.csv", "Deer_28_Odds.csv", "Elk_28_Odds.csv"])("requests %s fresh with the signed-in session", async file => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Tag,Class,ppApplicant,Total_Odds\nTAG,Adult_Res,0,0.5"));
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useDrawOdds28(true, "hunter", file), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(`file=${file}`), { headers: { Authorization: "Bearer test-session" }, cache: "no-store" });
    expect(client.getQueryCache().getAll()[0].queryKey).toContain(file);
  });
});