'use client';
// Reads text out of files in the browser. PDFs go through PDF.js; the file never leaves the device.

export interface Extracted { title: string; text: string; pages?: number; kind: 'pdf' | 'file' }

export async function extractPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<Extracted> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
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
    out.push(lines.join('\n'));
    onProgress?.(p, doc.numPages);
  }
  const text = out.join('\n\n').replace(/[ \t]+/g, ' ');
  return { title: file.name.replace(/\.pdf$/i, ''), text, pages: doc.numPages, kind: 'pdf' };
}

export async function extractFile(file: File, onProgress?: (done: number, total: number) => void): Promise<Extracted> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return extractPdf(file, onProgress);
  if (/\.(txt|md|markdown|csv|tsv|html?|json|rtf|tex)$/i.test(file.name) || file.type.startsWith('text/')) {
    let text = await file.text();
    if (/\.html?$/i.test(file.name)) text = new DOMParser().parseFromString(text, 'text/html').body.innerText;
    return { title: file.name.replace(/\.[^.]+$/, ''), text, kind: 'file' };
  }
  throw new Error(`${file.name} is not a PDF or a text file. Paste its text instead.`);
}
