export function download(name: string, content: string, type: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export const fileName = (title: string, fallback = 'study-lab') => title.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().slice(0, 80) || fallback;
