import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { HuntCodeSearchFilter } from "@/components/tables/HuntCodeSearchFilter";
import { usePersistedState } from "./usePersistedState";
import { useLinkedHuntCodeFilter } from "./useLinkedHuntCodeFilter";

const HUNT_KEY = "linked-hunt-code-test";
const UNIT_KEY = "linked-hunt-code-unit-test";

function LocationSearch() {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
}

function Harness() {
  const [unitSearch, setUnitSearch] = usePersistedState(UNIT_KEY, "12");
  const [selected, onChange, linkedHuntCode] = useLinkedHuntCodeFilter(HUNT_KEY, () => setUnitSearch(""));
  return (
    <>
      <HuntCodeSearchFilter allCodes={["D-E-001-R", "OLD"]} selected={selected} onChange={onChange} />
      <span data-testid="unit-search">{unitSearch || "reset"}</span>
      <span data-testid="linked-hunt-code">{linkedHuntCode || "none"}</span>
      <LocationSearch />
    </>
  );
}

function show(entry = "/deer-draw") {
  return render(<MemoryRouter initialEntries={[entry]}><Harness /></MemoryRouter>);
}

describe("useLinkedHuntCodeFilter", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(cleanup);

  it("selects the linked hunt code and resets other filters that could hide it", async () => {
    sessionStorage.setItem(HUNT_KEY, JSON.stringify(["OLD"]));
    sessionStorage.setItem(UNIT_KEY, JSON.stringify("12"));
    show("/deer-draw?huntCode=d-e-001-r");
    expect(await screen.findByRole("button", { name: "Remove D-E-001-R" })).toBeInTheDocument();
    expect(screen.queryByText("OLD")).not.toBeInTheDocument();
    expect(screen.getByTestId("unit-search")).toHaveTextContent("reset");
    expect(screen.getByTestId("linked-hunt-code")).toHaveTextContent("D-E-001-R");
  });

  it("keeps saved filters unchanged on a normal visit without a linked code", () => {
    sessionStorage.setItem(HUNT_KEY, JSON.stringify(["OLD"]));
    sessionStorage.setItem(UNIT_KEY, JSON.stringify("12"));
    show();
    expect(screen.getByText("OLD")).toBeInTheDocument();
    expect(screen.getByTestId("unit-search")).toHaveTextContent("12");
    expect(screen.getByTestId("linked-hunt-code")).toHaveTextContent("none");
  });

  it("clears the URL code when the user removes the selected filter", async () => {
    show("/deer-draw?huntCode=D-E-001-R");
    const remove = await screen.findByRole("button", { name: "Remove D-E-001-R" });
    fireEvent.click(remove);
    expect(screen.queryByText("D-E-001-R")).not.toBeInTheDocument();
    expect(screen.getByTestId("location-search")).toHaveTextContent("");
  });
});
