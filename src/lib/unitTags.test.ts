import { describe, expect, it } from "vitest";
import { parseUnitTagsCsv, tagsForUnit, parseUnitInfoCsv, infoForUnit, formatUnitInfoValue } from "./unitTags";

describe("map unit tag lists", () => {
  it("maps exact units to the three land statistics columns, including normalized headers", () => {
    const rows = parseUnitInfoCsv('\uFEFFUnit,Acres,Acres Public,percent_public\n12,999,888,77\n002,"123,456",65432,53.5');
    expect(infoForUnit(rows, "2")).toEqual({ Unit: "002", Acres: "123,456", "Acres Public": "65432", percent_public: "53.5" });
    expect(infoForUnit(rows, "3")).toBeUndefined();
  });
  it("formats acres and percentages without turning missing values into zero", () => {
    expect(formatUnitInfoValue("123456")).toBe("123,456");
    expect(formatUnitInfoValue("53.5", true)).toBe("53.5%");
    expect(formatUnitInfoValue("53.5%", true)).toBe("53.5%");
    expect(formatUnitInfoValue("0")).toBe("0");
    expect(formatUnitInfoValue("", true)).toBe("—");
  });
  it("rejects a land statistics file with missing columns", () => {
    expect(() => parseUnitInfoCsv("Unit,Acres\n2,123")).toThrow("must contain Unit, Acres, Acres Public, and percent_public");
  });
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