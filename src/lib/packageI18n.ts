import type { Locale } from '../i18n/locales';

// pt-pt cai no pt-br (como o resto do Pepe resolve); os demais só usam o próprio idioma.
const FALLBACKS: Record<string, string[]> = {
  'pt-br': ['pt-br'],
  'pt-pt': ['pt-pt', 'pt-br'],
  es: ['es'],
};

export function tagsFor(lang: string | null | undefined): string[] {
  return FALLBACKS[(lang ?? '').toLowerCase().replace('_', '-')] ?? [];
}

const normalizeTag = (tag: string) => tag.toLowerCase().replace('_', '-');

// A descrição de cada idioma que o manifest.json do plugin traz (i18n.<idioma>.description),
// como JSON de { idioma: texto }. '{}' quando não há nenhuma ou o manifest não é legível.
export function extractSummaryI18n(files: { path: string; content: Uint8Array }[]): string {
  const manifest = files.find((f) => f.path === 'manifest.json');
  const found: Record<string, string> = {};
  if (manifest) {
    try {
      const data = JSON.parse(new TextDecoder().decode(manifest.content));
      for (const [tag, value] of Object.entries(data?.i18n ?? {})) {
        const text = (value as { description?: unknown } | null)?.description;
        if (typeof text === 'string' && text.trim()) found[normalizeTag(tag)] = text;
      }
    } catch {
      // manifest ilegível: ficam só o resumo original
    }
  }
  return JSON.stringify(found);
}

// O texto de um JSON de extractSummaryI18n para o idioma, ou null se não houver.
export function translatedSummaryFrom(json: string | null | undefined, lang: string | null | undefined): string | null {
  if (!json) return null;
  try {
    const map = JSON.parse(json) as Record<string, unknown>;
    for (const tag of tagsFor(lang)) {
      const text = map[tag];
      if (typeof text === 'string' && text) return text;
    }
  } catch {
    // coluna corrompida: usa o resumo original
  }
  return null;
}

// O que um card ou a página mostra como resumo: a tradução do idioma, senão o resumo guardado.
export function localizedSummary(
  row: { summary: string | null; summary_i18n?: string | null },
  locale: Locale,
): string | null {
  return translatedSummaryFrom(row.summary_i18n, locale) ?? row.summary;
}
