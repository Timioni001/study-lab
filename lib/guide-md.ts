import type { Notebook } from './types';

/** The study guide as a Markdown file, to print or keep elsewhere. */
export function guideMarkdown(nb: Notebook): string {
  const g = nb.guide;
  if (!g) return `# ${nb.title}\n`;
  const part = (title: string, lines: string[]) => (lines.length ? `## ${title}\n\n${lines.join('\n')}` : '');
  return [
    `# ${nb.title}`,
    g.overview,
    part('Key points', g.keyPoints.map((p, i) => `${i + 1}. ${p}`)),
    ...g.sections.map((s) => part(s.heading, s.points.map((p) => `- ${p}`))),
    part('Concepts', g.concepts.map((c) => `- **${c.term}**: ${c.definition}`)),
    part('Easy to confuse', g.confusions.map((c) => `- **${c.a}** and **${c.b}**: ${c.difference}`)),
    part('Ask why', g.why.map((w) => `- **${w.q}** ${w.a}`)),
  ].filter(Boolean).join('\n\n') + '\n';
}
