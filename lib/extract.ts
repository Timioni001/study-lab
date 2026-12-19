'use client';
// Reads text out of files in the browser. PDFs go through PDF.js; the file never leaves the device.

export interface Extracted { title: string; text: string; pages?: number; kind: 'pdf' | 'file' }

/** Limits that keep a huge or hostile file from freezing the tab. */
export const MAX_FILE_MB = 80;
export const MAX_PAGES = 1500;
export const MAX_CHARS = 3_000_000;

export async function extractPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<Extracted> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  // Text only: no XFA forms. This PDF.js version no longer runs code built from font data.
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), enableXfa: false });
  try {
  const doc = await task.promise;
  const out: string[] = [];
  const pages = Math.min(doc.numPages, MAX_PAGES);
  let chars = 0;
  for (let p = 1; p <= pages && chars < MAX_CHARS; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let line = '';
    let lastY: number | undefined;
    const lines: string[] = [];
    for (const item of content.items as { str?: string; transform?: number[]; hasEOL?: boolean }[]) {
      if (typeof item.str !== 'string') continue;
      const y = item.transform?.[5];
      if (lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 2 && line) { lines.push(line); line = ''; }
      line += (line && !line.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
      if (item.hasEOL) { lines.push(line); line = ''; }
      lastY = y;
    }
    if (line) lines.push(line);
    const pageText = lines.join('\n');
    chars += pageText.length;
    out.push(pageText);
    onProgress?.(p, pages);
  }
  // A file name like "upload-81d4..." or "document (3)" says nothing. Use the PDF's own title, or its first line.
  let title = file.name.replace(/\.pdf$/i, '').trim();
  if (/^(upload|document|file|scan|download|untitled|doc|pdf)?[\s_-]*[\da-f-]{6,}$|^(upload|document|file|scan|download|untitled|doc)[\s_()\d-]*$/i.test(title) || !title) {
    const meta = await doc.getMetadata().catch(() => null);
    const metaTitle = String((meta?.info as { Title?: unknown } | undefined)?.Title ?? '').trim();
    const firstLine = out.join('\n').split('\n').map((l) => l.trim()).find((l) => l.length > 3 && l.length < 120);
    title = metaTitle && !/^(untitled|microsoft word)/i.test(metaTitle) ? metaTitle : firstLine ?? title;
  }
  const text = out.join('\n\n').replace(/[ \t]+/g, ' ').slice(0, MAX_CHARS);
  return { title: title.slice(0, 120), text, pages: doc.numPages, kind: 'pdf' };
  } finally {
    // Free the PDF worker even when reading fails part way.
    await task.destroy().catch(() => {});
  }
}

export async function extractFile(file: File, onProgress?: (done: number, total: number) => void): Promise<Extracted> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${file.name} is over ${MAX_FILE_MB} MB. Split it into smaller PDFs.`);
  if (file.size === 0) throw new Error(`${file.name} is empty.`);
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return extractPdf(file, onProgress);
  if (/\.(txt|md|markdown|csv|tsv|html?|json|rtf|tex)$/i.test(file.name) || file.type.startsWith('text/')) {
    let text = (await file.text()).slice(0, MAX_CHARS);
    if (/\.html?$/i.test(file.name)) text = new DOMParser().parseFromString(text, 'text/html').body.innerText;
    return { title: file.name.replace(/\.[^.]+$/, ''), text, kind: 'file' };
  }
  throw new Error(`${file.name} is not a PDF or a text file. Paste its text instead.`);
}
