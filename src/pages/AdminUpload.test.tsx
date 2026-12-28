import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminUpload from "./AdminUpload";

const { upload, rpc } = vi.hoisted(() => ({ upload: vi.fn(), rpc: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "admin-user" }, loading: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc, storage: { from: () => ({ upload }) } },
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));

describe("Odds CSV uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpc.mockResolvedValue({ data: true, error: null });
    upload.mockResolvedValue({ error: null });
  });

  it.each(["Ant_28_Odds.csv", "Elk_28_Odds.csv", "Deer_28_Odds.csv"])(
    "allows an administrator to upload %s",
    async (filename) => {
      const { container } = render(<AdminUpload />);
      await screen.findByText("Drop CSV files here");
      const file = new File(["Unit,Odds\n12,50"], filename, { type: "text/csv" });
      fireEvent.change(container.querySelector('input[type="file"]')!, {
        target: { files: [file] },
      });
      fireEvent.click(screen.getByRole("button", { name: "Upload 1 file" }));
      await waitFor(() => expect(upload).toHaveBeenCalledWith(filename, file, { upsert: true }));
      await screen.findByText("Uploaded successfully");
    },
  );
});