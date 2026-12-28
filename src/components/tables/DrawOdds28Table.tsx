import { formatOdds28Value, type OddsRow } from "@/lib/drawOdds28";

export function DrawOdds28Table({ rows }: { rows: OddsRow[] }) {
  if (rows.length === 0) return null;

  return (
    <div className="mt-4">
      <h4 className="mb-2 text-center text-sm font-semibold">2028 Draw Odds by Preference Points</h4>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-sm">
          <thead className="gradient-primary">
            <tr>
              <th className="border p-2 text-primary-foreground">Preference points</th>
              <th className="border p-2 text-primary-foreground">Odds to draw with preference points</th>
              <th className="border p-2 text-primary-foreground">Odds to draw in bonus point draw</th>
              <th className="border p-2 text-primary-foreground">Total odds to draw</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.Tag}-${row.Class}-${row.ppApplicant}-${index}`}>
                <td className="border p-2">{row.ppApplicant}</td>
                <td className="border p-2">{formatOdds28Value(row.PP_Odds)}</td>
                <td className="border p-2">{formatOdds28Value(row.Bonus_Odds)}</td>
                <td className="border p-2">{formatOdds28Value(row.Total_Odds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
