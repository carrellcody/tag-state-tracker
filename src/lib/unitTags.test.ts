import { describe, expect, it } from "vitest";
import { parseUnitTagsCsv, tagsForUnit } from "./unitTags";

describe("map unit tag lists", () => {
  it("matches the Unit column exactly, without including unit 12 for unit 2", () => {
    expect(tagsForUnit([{ Unit: "12", Elk: "wrong" }, { Unit: " 002 ", Elk: "right" }], "2").Elk).toEqual(["right"]);
  });
  it("splits the three species' comma-separated tags into trimmed, nonempty rows", () => {
    const rows = parseUnitTagsCsv('\uFEFFUnit,Elk,Deer,Pronghorn\n2,"E1, E2, ,E3",D1,"P1,P2"');
    expect(tagsForUnit(rows, "2")).toEqual({ Elk: ["E1", "E2", "E3"], Deer: ["D1"], Pronghorn: ["P1", "P2"] });
  });
  it("returns empty lists for an unmatched unit or blank species cells", () => {
    const rows = parseUnitTagsCsv("Unit,Elk,Deer,Pronghorn\n2,,,");
    expect(tagsForUnit(rows, "2")).toEqual({ Elk: [], Deer: [], Pronghorn: [] });
    expect(tagsForUnit(rows, "3")).toEqual({ Elk: [], Deer: [], Pronghorn: [] });
  });
  it("rejects missing required columns rather than treating broken data as no tags", () => {
    expect(() => parseUnitTagsCsv("Unit,Elk\n2,E1")).toThrow("must contain Unit, Elk, Deer, and Pronghorn");
  });
});