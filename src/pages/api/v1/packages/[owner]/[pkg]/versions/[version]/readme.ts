import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { extractPackageFiles } from '../../../../../../../../lib/archive';
import { json } from '../../../../../../../../lib/http';
import { renderMarkdownSafe } from '../../../../../../../../lib/markdown';
import { loadVersionArtifact } from '../../../../../../../../lib/packageArtifact';

export const prerender = false;

// O README de um plugin pode vir traduzido: README.pt-BR.md, README.pt-PT.md, README.es.md
// ao lado do README.md em inglês. Vale o idioma pedido; se não houver, o mais próximo
// (pt-pt cai no pt-br, que é como o resto do Pepe resolve) e por fim o README.md.
const FALLBACKS: Record<string, string[]> = {
  'pt-br': ['pt-br'],
  'pt-pt': ['pt-pt', 'pt-br'],
  es: ['es'],
};

function tagsFor(lang: string | null): string[] {
  return FALLBACKS[(lang ?? '').toLowerCase().replace('_', '-')] ?? [];
}

// A descrição do plugin traduzida no manifest (i18n.<idioma>.description). O resumo guardado
// no hub é um texto só, no idioma de quem publicou; quando o manifest traz a tradução para o
// idioma da página, ela é a que aparece.
function translatedSummary(files: { path: string; content: Uint8Array }[], lang: string | null) {
  const manifest = files.find((f) => f.path === 'manifest.json');
  if (!manifest) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(manifest.content));
    const i18n: Record<string, { description?: unknown }> = {};
    for (const [key, value] of Object.entries(data.i18n ?? {})) i18n[key.toLowerCase().replace('_', '-')] = value as never;
    for (const tag of tagsFor(lang)) {
      const text = i18n[tag]?.description;
      if (typeof text === 'string' && text.trim()) return text;
    }
  } catch {
    // manifest ilegível: fica o resumo original
  }
  return null;
}

function pickPluginReadme<T extends { path: string }>(files: T[], lang: string | null): T | undefined {
  const root = files.filter((f) => !f.path.includes('/'));
  for (const tag of tagsFor(lang)) {
    // README.pt-BR.md, README.pt_br.md, readme.PT-br.md: maiúsculas e - ou _ tanto faz.
    const found = root.find((f) => f.path.toLowerCase().replace('_', '-') === `readme.${tag}.md`);
    if (found) return found;
  }
  return root.find((f) => f.path.toLowerCase() === 'readme.md');
}

export const GET: APIRoute = async ({ params, url }) => {
  const name = `${params.owner}/${params.pkg}`;
  const loaded = await loadVersionArtifact(env.DB, env.ARTIFACTS, name, params.version!);
  if ('error' in loaded) return loaded.error;
  const { pkg, buffer } = loaded;

  const files = extractPackageFiles(buffer, pkg.kind);

  // Skill: ou um único <nome>.md solto na raiz do zip, ou uma pasta
  // <nome>/ com SKILL.md dentro (ver docs de skills: "lido exatamente como
  // um <nome>.md solto"), possivelmente ao lado de scripts/ ou outras
  // subpastas (references/, etc.) que não contam como o doc de entrada.
  // Plugin: um README.md (case-insensitive) na raiz do tarball, se existir;
  // nem sempre existe (manifest.json + .exs bastam).
  const readmeFile =
    pkg.kind === 'skill'
      ? (files.find((f) => !f.path.includes('/') && /\.md$/i.test(f.path)) ??
        files.find((f) => {
          const parts = f.path.split('/');
          return parts.length === 2 && parts[1].toLowerCase() === 'skill.md';
        }))
      : pickPluginReadme(files, url.searchParams.get('lang'));

  if (!readmeFile) {
    return json({ found: false, html: null, sourcePath: null });
  }

  const source = new TextDecoder().decode(readmeFile.content);
  const summary = pkg.kind === 'plugin' ? translatedSummary(files, url.searchParams.get('lang')) : null;
  return json({ found: true, html: renderMarkdownSafe(source), sourcePath: readmeFile.path, summary });
};
