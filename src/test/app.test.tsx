import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";

describe("TabZen Clipper App integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders Clip Studio, switches templates, clips pasted HTML, and saves to searchable Vault", async () => {
    render(<App />);

    // Wait for starter vault bootstrap
    await waitFor(() => {
      expect(screen.getByText(/Vault \(3\)/)).toBeInTheDocument();
    });

    const output = screen.getByTestId("markdown-output");
    expect(output.textContent).toContain("Zero-Drop Graceful Shutdown in Tokio");
    expect(output.textContent).toContain("```rust");

    // Switch to Paste HTML mode and enter custom raw HTML
    fireEvent.click(screen.getByRole("button", { name: /Paste \/ Drop \.html/i }));
    const textarea = screen.getByLabelText("Raw HTML Input");
    fireEvent.change(textarea, {
      target: {
        value:
          '<article><h1>DuckDB Local Parquet Tips</h1><div class="ad-slot">Buy now</div><p>Use predicate pushdown to scan gigabytes in milliseconds.</p><pre><code class="language-sql">SELECT count(*) FROM read_parquet(\'events.parquet\');</code></pre></article>',
      },
    });

    await waitFor(() => {
      expect(screen.getByTestId("markdown-output").textContent).toContain("DuckDB Local Parquet Tips");
      expect(screen.getByTestId("markdown-output").textContent).toContain("```sql");
      expect(screen.getByTestId("markdown-output").textContent).not.toContain("Buy now");
    });

    // Save custom clip to Vault
    fireEvent.click(screen.getByRole("button", { name: /Save to Vault/i }));

    await waitFor(() => {
      expect(screen.getByText(/Vault \(4\)/)).toBeInTheDocument();
    });

    // Navigate to Vault and full-text search for the newly saved clip
    fireEvent.click(screen.getByRole("button", { name: /Vault \(4\)/i }));
    const searchInput = screen.getByLabelText("Search vault clips");
    fireEvent.change(searchInput, { target: { value: "predicate pushdown" } });

    await waitFor(() => {
      expect(screen.getAllByText("DuckDB Local Parquet Tips").length).toBeGreaterThanOrEqual(1);
    });
  });
});
