import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AvailableUnitTags } from "./AvailableUnitTags";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function show(unit = "2", client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<MemoryRouter><QueryClientProvider client={client}><AvailableUnitTags unit={unit} /></QueryClientProvider></MemoryRouter>);
}

describe("Available tags popup", () => {
  it("renders three species columns with one tag per cell and empty cells for shorter lists", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('Unit,Elk,Deer,Pronghorn\n2,"E1,E2,E3",D1,"P1,P2"\n12,wrong,wrong,wrong')));
    show();
    const table = await screen.findByRole("table", { name: "Unit 2 tags by species" });
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Elk", "Deer", "Pronghorn"]);
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getAllByRole("row")[2].textContent).toBe("E2—P2");
    expect(within(table).getByRole("link", { name: "E2" })).toHaveAttribute("href", "/elk-draw?huntCode=E2");
    expect(within(table).getByRole("link", { name: "D1" })).toHaveAttribute("href", "/deer-draw?huntCode=D1");
    expect(within(table).getByRole("link", { name: "P2" })).toHaveAttribute("href", "/antelope-draw?huntCode=P2");
    expect(within(table).queryByText("wrong")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Available tags for Unit 2" })).toHaveAttribute("tabindex", "0");
  });
  it("shows an empty-unit message without fabricating tags", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Unit,Elk,Deer,Pronghorn\n12,E1,D1,P1")));
    show();
    expect(await screen.findByText("No available tags listed for this unit.")).toBeInTheDocument();
  });
  it("requests public tag lists without credentials or a membership requirement", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("Unit,Elk,Deer,Pronghorn\n2,E1,D1,P1"));
    vi.stubGlobal("fetch", fetcher);
    show();
    expect(await screen.findByRole("table", { name: "Unit 2 tags by species" })).toBeInTheDocument();
    expect(fetcher.mock.calls[0][1]).not.toHaveProperty("headers");
    expect(screen.queryByRole("link", { name: /Sign in|Get Pro access/ })).not.toBeInTheDocument();
  });
  it("requests fresh data when the popup is reopened after a new upload", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,old,D1,P1"))
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,new,D1,P1"));
    vi.stubGlobal("fetch", fetcher);
    const client = new QueryClient();
    const first = show("2", client);
    expect(await screen.findByText("old")).toBeInTheDocument();
    first.unmount();
    show("2", client);
    expect(await screen.findByText("new")).toBeInTheDocument();
    expect(screen.queryByText("old")).not.toBeInTheDocument();
    expect(fetcher.mock.calls[1][1].cache).toBe("no-store");
  });
  it("lets an open popup refresh after an upload and hides old tags during the refresh", async () => {
    let finishRefresh: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,old,D1,P1"))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishRefresh = resolve; })));
    show();
    expect(await screen.findByText("old")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh tags" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Loading available tags…");
    expect(screen.queryByText("old")).not.toBeInTheDocument();
    finishRefresh(new Response("Unit,Elk,Deer,Pronghorn\n2,new,D1,P1"));
    expect(await screen.findByText("new")).toBeInTheDocument();
  });
});