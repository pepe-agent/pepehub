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

function pickPluginReadme<T extends { path: string }>(files: T[], lang: string | null): T | undefined {
  const root = files.filter((f) => !f.path.includes('/'));
  for (const tag of FALLBACKS[(lang ?? '').toLowerCase().replace('_', '-')] ?? []) {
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
  return json({ found: true, html: renderMarkdownSafe(source), sourcePath: readmeFile.path });
};
