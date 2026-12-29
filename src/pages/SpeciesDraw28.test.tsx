import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import DeerDraw28 from "./DeerDraw28";
import ElkDraw28 from "./ElkDraw28";

const { useAuth, useDrawOdds28, useCsvData } = vi.hoisted(() => ({ useAuth: vi.fn(), useDrawOdds28: vi.fn(), useCsvData: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth }));
vi.mock("@/hooks/useDrawOdds28", () => ({ useDrawOdds28 }));
vi.mock("@/hooks/useCsvData", () => ({ useCsvData }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useFavorites", () => ({ useFavorites: () => ({ favorites: new Set(), toggleFavorite: vi.fn(), clearAllFavorites: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { deer_preference_points: 2, elk_preference_points: 4, antelope_preference_points: 8, state_residency: "Colorado" }, error: null }) }) }) }) } }));

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  useAuth.mockReturnValue({ user: { id: "hunter" }, loading: false, subscriptionStatus: { product_id: "prod_TQEkp6iEC7tmTK" } });
  useCsvData.mockImplementation((path: string) => ({ loading: false, error: null, data: path.includes("Full") ? [
    { Tag: "TEST-TAG", Class: "A_R", Drawn_out_level: "0", Chance_at_DOL: "65%", "Valid GMUs": "10" },
    { Tag: "TEST-TAG", Class: "A_NR", Drawn_out_level: "None Drawn", Chance_at_DOL: "NA", Chance_with_First_choice: "NA", "Valid GMUs": "10" },
  ] : path.includes("Subtable") ? [{ Unit: "10", "Buck/Doe Ratio": "25", "Bull/Cow ratio": "30" }] : [] }));
  useDrawOdds28.mockImplementation((_enabled, _user, file) => ({ data: [
    { Tag: "TEST-TAG", Class: "Adult_Res", ppApplicant: file === "Deer_28_Odds.csv" ? "2" : "4", Total_Odds: "0.375", PP_Odds: "0.2", Bonus_Odds: "0.1" },
    { Tag: "TEST-TAG", Class: "Adult_NR", ppApplicant: "0", Total_Odds: "0.125", PP_Odds: "0.1", Bonus_Odds: "0.05" },
  ], isPending: false, isError: false }));
});
afterEach(cleanup);

describe.each([
  { label: "Deer", species: "deer", Page: DeerDraw28, points: 2, file: "Deer_28_Odds.csv", base: "FullDeer26Final.csv", ratio: "DAU Buck:Doe ratio" },
  { label: "Elk", species: "elk", Page: ElkDraw28, points: 4, file: "Elk_28_Odds.csv", base: "Fullelk26Final.csv", ratio: "DAU Bull:Cow ratio" },
])("$label 2028 page", ({ label, species, Page, points, file, base, ratio }) => {
  const show = () => render(<MemoryRouter><Page /></MemoryRouter>);
  it("uses its own CSV and profile points, with reactive odds and chance filtering", async () => {
    show();
    expect(await screen.findByText("37.5%")).toBeInTheDocument();
    expect(useDrawOdds28).toHaveBeenCalledWith(true, "hunter", file);
    expect(useCsvData).toHaveBeenCalledWith(expect.stringContaining(base));
    const input = screen.getByRole("spinbutton", { name: `Your ${label} Preference Points` });
    expect(input).toHaveValue(points);
    expect(screen.queryByRole("radio", { name: "Resident Youth" })).not.toBeInTheDocument();
    expect(screen.queryByText("See previous year draw results")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(`Minimum chance to draw with ${points} preference points: 0% (2028 rules)`), { target: { value: "40" } });
    expect(await screen.findByText("0 tags match")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: String(points + 1) } });
    expect(await screen.findByText("1 tags match")).toBeInTheDocument();
    expect(screen.getAllByText("100%")).toHaveLength(2);
    expect(sessionStorage.getItem(`${species}Draw28_userPreferencePoints`)).toBe(String(points + 1));
    expect(sessionStorage.getItem("antelopeDraw28_userPreferencePoints")).toBeNull();
  });
  it("uses resident historical tie odds for None Drawn and shows scrollable per-point details", async () => {
    show();
    await screen.findByText("37.5%");
    fireEvent.click(screen.getByRole("radio", { name: "Non-Resident Adult" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: `Your ${label} Preference Points` }), { target: { value: "0" } });
    expect(await screen.findByText("12.5%")).toBeInTheDocument();
    expect(screen.getByText("65%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View details for TEST-TAG" }));
    const dialog = await screen.findByRole("dialog", { name: "Hunt code TEST-TAG details" });
    expect(within(dialog).getByRole("columnheader", { name: ratio })).toBeInTheDocument();
    expect(within(dialog).getByRole("columnheader", { name: "Total odds to draw" })).toBeInTheDocument();
    expect(within(dialog).getByText("10%")).toBeInTheDocument();
    expect(within(dialog).getByTestId("tag-details-scroll")).toHaveClass("overflow-y-auto");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it.each(["prod_TQEkp6iEC7tmTK", "prod_Tlkqena8Ul3Ezu"])("allows the current and legacy Pro plan (%s)", async product_id => {
    useAuth.mockReturnValue({ user: { id: "hunter" }, loading: false, subscriptionStatus: { product_id } });
    show();
    expect(await screen.findByRole("spinbutton", { name: `Your ${label} Preference Points` })).toBeInTheDocument();
  });
  it.each([false, true])("keeps statistics Pro-only, directing signed-in=%s to the right next step", signedIn => {
    useAuth.mockReturnValue({ user: signedIn ? { id: "hunter" } : null, loading: false, subscriptionStatus: null });
    show();
    expect(screen.getByRole("link", { name: "Sign up for access! - 30 day free trial, cancel anytime" })).toHaveAttribute("href", signedIn ? "/subscription" : "/auth");
    expect(useCsvData).not.toHaveBeenCalled();
    expect(useDrawOdds28).not.toHaveBeenCalled();
  });
});