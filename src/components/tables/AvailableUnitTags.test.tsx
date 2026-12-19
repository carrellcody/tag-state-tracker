import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AvailableUnitTags } from "./AvailableUnitTags";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function mockTagFetch(fetcher: ReturnType<typeof vi.fn>, infoCsv = 'Unit,Acres,Acres Public,percent_public\n12,999,888,77\n002,123456,65432,53.5') {
  vi.stubGlobal("fetch", vi.fn((url, options) => String(url).includes("file=UnitInfo.csv")
    ? Promise.resolve(new Response(infoCsv))
    : fetcher(url, options)));
}

function show(unit = "2", client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<MemoryRouter><QueryClientProvider client={client}><AvailableUnitTags unit={unit} /></QueryClientProvider></MemoryRouter>);
}

describe("Available tags popup", () => {
  it("renders three species columns with one tag per cell and empty cells for shorter lists", async () => {
    mockTagFetch(vi.fn().mockResolvedValue(new Response('Unit,Elk,Deer,Pronghorn\n2,"E1,E2,E3",D1,"P1,P2"\n12,wrong,wrong,wrong')));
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
    const stats = await screen.findByLabelText("Land statistics for Unit 2");
    expect(within(stats).getByText("Total Acres")).toBeInTheDocument();
    expect(within(stats).getByText("123,456")).toBeInTheDocument();
    expect(within(stats).getByText("Public Acres")).toBeInTheDocument();
    expect(within(stats).getByText("65,432")).toBeInTheDocument();
    expect(within(stats).getByText("Percent Public Land")).toBeInTheDocument();
    expect(within(stats).getByText("53.5%")).toBeInTheDocument();
  });
  it("shows an empty-unit message without fabricating tags", async () => {
    mockTagFetch(vi.fn().mockResolvedValue(new Response("Unit,Elk,Deer,Pronghorn\n12,E1,D1,P1")), "Unit,Acres,Acres Public,percent_public\n12,999,888,77");
    show();
    expect(await screen.findByText("No available tags listed for this unit.")).toBeInTheDocument();
    expect(await screen.findByText("No land statistics listed for this unit.")).toBeInTheDocument();
  });
  it("requests public tag lists without credentials or a membership requirement", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("Unit,Elk,Deer,Pronghorn\n2,E1,D1,P1"));
    mockTagFetch(fetcher);
    show();
    expect(await screen.findByRole("table", { name: "Unit 2 tags by species" })).toBeInTheDocument();
    expect(fetcher.mock.calls[0][1]).not.toHaveProperty("headers");
    const infoRequest = vi.mocked(fetch).mock.calls.find(([url]) => String(url).includes("file=UnitInfo.csv"));
    expect(infoRequest?.[1]).not.toHaveProperty("headers");
    expect(infoRequest?.[1]?.cache).toBe("no-store");
    expect(screen.queryByRole("link", { name: /Sign in|Get Pro access/ })).not.toBeInTheDocument();
  });
  it("requests fresh data when the popup is reopened after a new upload", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,old,D1,P1"))
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,new,D1,P1"));
    mockTagFetch(fetcher);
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
    mockTagFetch(vi.fn()
      .mockResolvedValueOnce(new Response("Unit,Elk,Deer,Pronghorn\n2,old,D1,P1"))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishRefresh = resolve; })));
    show();
    expect(await screen.findByText("old")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh tags" }));
    expect(await screen.findByText("Loading available tags…")).toBeInTheDocument();
    expect(screen.queryByText("old")).not.toBeInTheDocument();
    finishRefresh(new Response("Unit,Elk,Deer,Pronghorn\n2,new,D1,P1"));
    expect(await screen.findByText("new")).toBeInTheDocument();
  });
  it("keeps tag links available when the land statistics file has not been uploaded", async () => {
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(String(url).includes("file=UnitInfo.csv")
      ? new Response("", { status: 404 })
      : new Response("Unit,Elk,Deer,Pronghorn\n2,E1,D1,P1"))));
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("after UnitInfo.csv is uploaded");
    expect(await screen.findByRole("link", { name: "D1" })).toHaveAttribute("href", "/deer-draw?huntCode=D1");
  });
  it("refreshes land statistics after a replaced upload without showing old values while loading", async () => {
    let finishRefresh: (response: Response) => void;
    const infoFetcher = vi.fn()
      .mockResolvedValueOnce(new Response("Unit,Acres,Acres Public,percent_public\n2,123456,65432,53.5"))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishRefresh = resolve; }));
    vi.stubGlobal("fetch", vi.fn((url) => String(url).includes("file=UnitInfo.csv")
      ? infoFetcher()
      : Promise.resolve(new Response("Unit,Elk,Deer,Pronghorn\n2,E1,D1,P1"))));
    show();
    expect(await screen.findByText("123,456")).toBeInTheDocument();
    await screen.findByRole("link", { name: "D1" });
    fireEvent.click(screen.getByRole("button", { name: "Refresh tags" }));
    expect(await screen.findByText("Loading land statistics…")).toBeInTheDocument();
    expect(screen.queryByText("123,456")).not.toBeInTheDocument();
    finishRefresh(new Response("Unit,Acres,Acres Public,percent_public\n2,200000,100000,50"));
    expect(await screen.findByText("200,000")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });
});