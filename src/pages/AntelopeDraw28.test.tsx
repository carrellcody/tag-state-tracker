import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import AntelopeDraw28 from "./AntelopeDraw28";
import AntelopeDrawNew from "./AntelopeDrawNew";

const { useAuth, useDrawOdds28 } = vi.hoisted(() => ({ useAuth: vi.fn(), useDrawOdds28: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth }));
vi.mock("@/hooks/useDrawOdds28", () => ({ useDrawOdds28 }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useFavorites", () => ({ useFavorites: () => ({ favorites: new Set(), toggleFavorite: vi.fn(), clearAllFavorites: vi.fn() }) }));
vi.mock("@/hooks/useCsvData", () => ({ useCsvData: (path: string) => ({ loading: false, error: null, data: path.includes("Fullant26Final") ? [
  { Tag: "AE006W1R", Class: "A_R", Drawn_out_level: "0" },
  { Tag: "AE006W1R", Class: "A_NR", Drawn_out_level: "0" },
] : [] }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { antelope_preference_points: 2, state_residency: "Colorado" }, error: null }) }) }) }) } }));

beforeEach(() => {
  sessionStorage.clear();
  useAuth.mockReturnValue({ user: { id: "test-hunter" } });
  useDrawOdds28.mockReturnValue({ data: [
    { Tag: "AE006W1R", Class: "Adult_Res", ppApplicant: "2", Total_Odds: "0.375" },
    { Tag: "AE006W1R", Class: "Adult_NR", ppApplicant: "2", Total_Odds: "0.125" },
  ], isPending: false, isError: false });
});
afterEach(cleanup);
const show = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>);

describe("Pronghorn 2028 page", () => {
  it("uses profile points and only offers adult classes, updating odds with residency selection", async () => {
    show(<AntelopeDraw28 />);
    expect(await screen.findByText("37.5%")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Resident Adult" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Non-Resident Adult" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Resident Youth" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Landowner Unrestricted" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Non-Resident Adult" }));
    expect(await screen.findByText("12.5%")).toBeInTheDocument();
    expect(screen.queryByText("37.5%")).not.toBeInTheDocument();
  });
  it("leaves the original page's class choices and columns unchanged", async () => {
    show(<AntelopeDrawNew />);
    expect(await screen.findByText("2", { selector: "span.text-lg" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Resident Youth" })).toBeInTheDocument();
    expect(screen.queryByText("2028 odds with your preference points")).not.toBeInTheDocument();
    expect(useDrawOdds28).toHaveBeenCalledWith(false, "test-hunter");
  });
  it("shows missing odds as a dash instead of falling back to historical chances", async () => {
    useDrawOdds28.mockReturnValue({ data: [], isPending: false, isError: false });
    show(<AntelopeDraw28 />);
    expect(await screen.findByText("—")).toBeInTheDocument();
    expect(screen.queryByText("37.5%")).not.toBeInTheDocument();
  });
});
