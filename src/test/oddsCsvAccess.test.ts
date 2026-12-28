import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

describe("Odds CSV serving", () => {
  const source = readFileSync("supabase/functions/serve-csv/index.ts", "utf8")
    .replace(/^import .*;\n/gm, "")
    .replace("body: Record<string, string>, status: number", "body, status")
    .replace(/Deno\.env\.get\(([^)]+)\)!/g, "Deno.env.get($1)")
    .replace(/authHeader!/g, "authHeader");

  it.each(["Ant_28_Odds.csv", "Elk_28_Odds.csv", "Deer_28_Odds.csv"])(
    "recognizes %s while keeping it protected",
    async (filename) => {
      let handler: (req: Request) => Promise<Response>;
      runInNewContext(source, {
        serve: (callback: typeof handler) => { handler = callback; },
        URL, Response, console,
      });
      const response = await handler!(new Request(`https://example.com/?file=${filename}`));
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Unauthorized" });
    },
  );
});