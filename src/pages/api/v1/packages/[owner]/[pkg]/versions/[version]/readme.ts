import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { extractPackageFiles } from '../../../../../../../../lib/archive';
import { json } from '../../../../../../../../lib/http';
import { renderMarkdownSafe } from '../../../../../../../../lib/markdown';
import { setSummaryI18n } from '../../../../../../../../lib/db';
import { extractSummaryI18n, tagsFor, translatedSummaryFrom } from '../../../../../../../../lib/packageI18n';
import { loadVersionArtifact } from '../../../../../../../../lib/packageArtifact';

export const prerender = false;

// O README de um plugin pode vir traduzido: README.pt-BR.md, README.pt-PT.md, README.es.md
// ao lado do README.md em inglês. Vale o idioma pedido; se não houver, o mais próximo
// (pt-pt cai no pt-br) e por fim o README.md.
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
  // Pacote publicado antes da coluna summary_i18n: calcula agora e guarda, para as listas
  // também passarem a sair traduzidas.
  let summaryI18n = pkg.summary_i18n;
  if (pkg.kind === 'plugin' && summaryI18n === null) {
    summaryI18n = extractSummaryI18n(files);
    await setSummaryI18n(env.DB, pkg.id, summaryI18n);
  }
  const summary = pkg.kind === 'plugin' ? translatedSummaryFrom(summaryI18n, url.searchParams.get('lang')) : null;
  return json({ found: true, html: renderMarkdownSafe(source), sourcePath: readmeFile.path, summary });
};
