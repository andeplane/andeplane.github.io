/**
 * Placeholder entry point: loads the committed data and prints a small table, so that
 * the build has something to bundle. The map UI replaces this file.
 */
import { DataLoader, METRICS, SCRIPT_MODES, pairScore } from './core/index.ts';

const SAMPLE = ['en', 'nb', 'da', 'sv', 'de', 'es', 'pt', 'ru', 'uk', 'zh-Hans', 'ja'];

async function main(): Promise<void> {
  const app = document.querySelector<HTMLElement>('#app')!;
  const loader = new DataLoader(import.meta.env.BASE_URL + 'data/');
  const [languages, scores] = await Promise.all([loader.languages(), loader.scores()]);
  const name = new Map(languages.map((l) => [l.id, l.name]));

  const lines: string[] = [
    'Language Similarity Map — data check',
    `${languages.length} languages, ${scores.languages.length} with scores`,
  ];
  for (const metric of METRICS) {
    for (const mode of SCRIPT_MODES) {
      lines.push('', `${metric} / ${mode}: similarity to ${name.get(SAMPLE[0]!)}`);
      for (const id of SAMPLE.slice(1)) {
        const score = pairScore(scores, metric, mode, SAMPLE[0]!, id);
        lines.push(`  ${(name.get(id) ?? id).padEnd(22)} ${score === null ? '—' : score.toFixed(3)}`);
      }
    }
  }
  const pre = document.createElement('pre');
  pre.textContent = lines.join('\n');
  app.replaceChildren(pre);
}

main().catch((error: unknown) => {
  document.querySelector('#app')!.textContent = `Could not load the data: ${String(error)}`;
});
