import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { confirmationsPdf } = await import("./confirmations");

const row = { what: "Train Łódź ✈️", when: "1 May", number: "AB".repeat(40), paid: "80 €", cancelBy: "" };

describe("confirmations PDF", () => {
  it("puts the summary first, then each original", async () => {
    const one = await PDFDocument.create();
    one.addPage();
    one.addPage();
    const out = await confirmationsPdf({
      title: "Rome", headers: row, rows: [row], unreadable: "cannot read",
      originals: [{ title: "Flight", pdf: await one.save() }, { title: "Hotel", text: "line\n".repeat(100) }, { title: "Broken", pdf: new Uint8Array([1, 2, 3]) }],
    });
    // summary + 2 copied + 2 pages of text + 1 note
    expect((await PDFDocument.load(out)).getPageCount()).toBe(6);
  });
});
