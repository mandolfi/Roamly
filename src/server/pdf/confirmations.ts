import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type SummaryRow = { what: string; when: string; number: string; paid: string; cancelBy: string };
export type Original = { title: string } & ({ pdf: Uint8Array } | { text: string });

const W = 595.28; // A4
const H = 841.89;
const M = 40;
const COLS: Array<[keyof SummaryRow, number]> = [["what", 190], ["when", 100], ["number", 95], ["paid", 60], ["cancelBy", 70]];

/** The built-in fonts only know Western European characters: keep what they can write, approximate the rest. */
function writable(font: PDFFont, s: string): string {
  const ok = new Set(font.getCharacterSet());
  return Array.from(s.replace(/\t/g, "  "), (ch) => {
    if (ok.has(ch.codePointAt(0)!)) return ch;
    const base = ch.normalize("NFKD")[0];
    return ok.has(base.codePointAt(0)!) ? base : "?";
  }).join("");
}

function wrap(font: PDFFont, s: string, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of s.split(/\r?\n/)) {
    let line = "";
    for (let word of writable(font, para).split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
        if (line) { out.push(line); line = ""; }
        out.push(word.slice(0, n));
        word = word.slice(n);
      }
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width) { out.push(line); line = word; }
      else line = next;
    }
    out.push(line);
  }
  return out;
}

/** One PDF: a summary table, then the originals in the order given. */
export async function confirmationsPdf(q: {
  title: string; headers: SummaryRow; rows: SummaryRow[]; originals: Original[]; unreadable: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(q.title);

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const line = (text: string, o: { x?: number; size?: number; f?: PDFFont } = {}) =>
    page.drawText(text, { x: o.x ?? M, y, size: o.size ?? 9, font: o.f ?? font, color: rgb(0.08, 0.19, 0.25) });
  const room = (need: number) => {
    if (y - need >= M) return;
    page = doc.addPage([W, H]);
    y = H - M;
  };
  const row = (r: SummaryRow, f: PDFFont) => {
    const cells = COLS.map(([k, w]) => wrap(f, r[k], 9, w - 6));
    const height = Math.max(...cells.map((c) => c.length)) * 12 + 4;
    room(height);
    let x = M;
    const top = y;
    cells.forEach((c, i) => {
      y = top;
      for (const l of c) { line(l, { x, f }); y -= 12; }
      x += COLS[i][1];
    });
    y = top - height;
    page.drawLine({ start: { x: M, y: y + 9 }, end: { x: W - M, y: y + 9 }, thickness: 0.4, color: rgb(0.8, 0.8, 0.8) });
  };

  for (const l of wrap(bold, q.title, 16, W - 2 * M)) { line(l, { size: 16, f: bold }); y -= 20; }
  y -= 8;
  row(q.headers, bold);
  for (const r of q.rows) row(r, font);

  for (const o of q.originals) {
    let copied = false;
    if ("pdf" in o) {
      try {
        const src = await PDFDocument.load(o.pdf);
        for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p);
        copied = true;
      } catch (e) {
        console.error("confirmationsPdf", e);
      }
    }
    if (copied) continue;
    page = doc.addPage([W, H]);
    y = H - M;
    for (const l of wrap(bold, o.title, 12, W - 2 * M)) { line(l, { size: 12, f: bold }); y -= 16; }
    y -= 6;
    for (const l of wrap(font, "text" in o ? o.text : q.unreadable, 9, W - 2 * M)) {
      room(12);
      if (l) line(l);
      y -= 12;
    }
  }
  return doc.save();
}
