import { classifyDocument, extractFields, type Doc } from "./insurance";
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export async function readDocument(file: File): Promise<Doc> {
  if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name}: maximum file size is 10 MB.`);
  const ext = file.name.split(".").at(-1)?.toLowerCase();
  let text = ""; let pages = 1;
  if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    try {
      if (pdf.numPages > 50) throw new Error("Please split PDFs longer than 50 pages before uploading.");
      pages = pdf.numPages;
      for (let pageNum = 1; pageNum <= pages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        text += `[Page ${pageNum}]\n`;
        let lastY: number | undefined;
        for (const item of content.items) {
          if (!("str" in item)) continue;
          const y = item.transform[5];
          text += (lastY !== undefined && Math.abs(y - lastY) > 3 ? "\n" : " ") + item.str;
          if (item.hasEOL) text += "\n";
          lastY = y;
        }
        text += "\n";
      }
    } finally { await pdf.destroy(); }
  } else if (ext === "docx") {
    const mammoth = await import("mammoth/mammoth.browser");
    text = `[Page 1]\n${(await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value}`;
  } else if (["txt", "csv", "md"].includes(ext || "")) {
    text = `[Page 1]\n${await file.text()}`;
  } else throw new Error(`${file.name}: use PDF, DOCX, TXT, CSV, or MD. Scans must be converted to searchable text first.`);
  if (text.replace(/\[Page \d+\]/g, "").trim().length < 30) throw new Error(`${file.name}: not enough readable text. This may be a scan. Run OCR and upload a searchable PDF or paste the text.`);
  if (text.length > 150000) throw new Error(`${file.name}: too much text. Split this document into smaller sections.`);
  return { id: crypto.randomUUID(), name: file.name, text, pages, size: file.size, kind: classifyDocument(text, file.name), fields: extractFields(text) };
}
