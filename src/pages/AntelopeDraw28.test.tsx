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
    { Tag: "AE006W1R", Class: "Adult_Res", ppApplicant: "2", Total_Odds: "0.375", PP_Odds: "0.2", Bonus_Odds: "0.1" },
    { Tag: "AE006W1R", Class: "Adult_Res", ppApplicant: "3", Total_Odds: "0.9", PP_Odds: "0.7", Bonus_Odds: "0.15" },
    { Tag: "AE006W1R", Class: "Adult_NR", ppApplicant: "2", Total_Odds: "0.125", PP_Odds: "0.1", Bonus_Odds: "0.05" },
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
    expect(useDrawOdds28).toHaveBeenCalledWith(false, "test-hunter", "Ant_28_Odds.csv");
  });
  it("shows missing odds as a dash instead of falling back to historical chances", async () => {
    useDrawOdds28.mockReturnValue({ data: [], isPending: false, isError: false });
    show(<AntelopeDraw28 />);
    expect(await screen.findByText("—")).toBeInTheDocument();
    expect(screen.queryByText("37.5%")).not.toBeInTheDocument();
  });
  it("lets the hunter edit points, caps odds above the CSV maximum, and filters by chance", async () => {
    show(<AntelopeDraw28 />);
    const points = await screen.findByRole("spinbutton", { name: "Your Pronghorn Preference Points" });
    expect(points).toHaveValue(2);
    expect(screen.queryByText("Minimum Preference Points: 0")).not.toBeInTheDocument();
    expect(screen.queryByText(/Maximum Preference Points:/)).not.toBeInTheDocument();

    fireEvent.change(points, { target: { value: "3" } });
    expect(await screen.findByText("90%")).toBeInTheDocument();
    const chance = screen.getByLabelText("Minimum chance to draw with 3 preference points: 0% (2028 rules)");
    fireEvent.change(chance, { target: { value: "95" } });
    expect(await screen.findByText("0 tags match")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Minimum chance to draw with 3 preference points: 95% (2028 rules)"), { target: { value: "90" } });
    expect(await screen.findByText("90%")).toBeInTheDocument();

    fireEvent.change(points, { target: { value: "4" } });
    expect(await screen.findAllByText("100%")).toHaveLength(2);
    expect(screen.getByLabelText("Minimum chance to draw with 4 preference points: 90% (2028 rules)")).toBeInTheDocument();
  });
  it("drops the 2026 drawn-out-level columns and labels the chance column with its year", async () => {
    sessionStorage.setItem("antelopeDraw28_showPreviousYears", "true");
    show(<AntelopeDraw28 />);
    expect(await screen.findByText("2026 Chance with your preference points")).toBeInTheDocument();
    expect(screen.queryByText("Chance with your preference points")).not.toBeInTheDocument();
    expect(screen.queryByText("Drawn Out Level")).not.toBeInTheDocument();
    expect(screen.queryByText("Chance at DOL")).not.toBeInTheDocument();
    expect(screen.queryByText("2026")).not.toBeInTheDocument();
    expect(screen.queryByText("See previous year draw results")).not.toBeInTheDocument();
    expect(screen.queryByText("2023")).not.toBeInTheDocument();
  });
  it("keeps the 2026 drawn-out-level columns and plain chance header on the original page", async () => {
    show(<AntelopeDrawNew />);
    expect(await screen.findByText("Chance with your preference points")).toBeInTheDocument();
    expect(screen.queryByText("2026 Chance with your preference points")).not.toBeInTheDocument();
    expect(screen.getByText("Drawn Out Level")).toBeInTheDocument();
    expect(screen.getByText("Chance at DOL")).toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(screen.getByText("See previous year draw results")).toBeInTheDocument();
  });
  it("shows preference, bonus, and total odds under the expanded tag", async () => {
    show(<AntelopeDraw28 />);
    const huntCode = await screen.findByText("AE006W1R");
    fireEvent.click(huntCode.closest("tr")!);
    expect(await screen.findByRole("dialog", { name: "Hunt code AE006W1R details" })).toBeInTheDocument();
    expect(await screen.findByText("2028 Draw Odds by Preference Points")).toBeInTheDocument();
    expect(screen.getByText("Preference points")).toBeInTheDocument();
    expect(screen.getByText("Odds to draw with preference points")).toBeInTheDocument();
    expect(screen.getByText("Odds to draw in bonus point draw")).toBeInTheDocument();
    expect(screen.getByText("Total odds to draw")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("15%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("AE006W1R")).toBeInTheDocument();
  });
});
