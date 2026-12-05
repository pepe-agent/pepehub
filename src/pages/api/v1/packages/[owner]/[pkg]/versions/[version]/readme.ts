import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { extractPackageFiles } from '../../../../../../../../lib/archive';
import { json } from '../../../../../../../../lib/http';
import { renderMarkdownSafe } from '../../../../../../../../lib/markdown';
import { loadVersionArtifact } from '../../../../../../../../lib/packageArtifact';
import { selectReadme } from '../../../../../../../../lib/readmeSelect';

export const prerender = false;

export const GET: APIRoute = async ({ params, request }) => {
  const name = `${params.owner}/${params.pkg}`;
  const loaded = await loadVersionArtifact(env.DB, env.ARTIFACTS, name, params.version!);
  if ('error' in loaded) return loaded.error;
  const { pkg, buffer } = loaded;

  const files = extractPackageFiles(buffer, pkg.kind);

  // Qual arquivo vira a página, no idioma pedido (?locale=pt-br): ver lib/readmeSelect.
  // Skill: o <nome>.md solto na raiz, ou SKILL.md (na raiz ou numa pasta <nome>/).
  // Plugin: README.md na raiz, se existir; nem sempre existe.
  const locale = new URL(request.url).searchParams.get('locale');
  const readmeFile = selectReadme(files, pkg.kind, locale);

  if (!readmeFile) {
    return json({ found: false, html: null, sourcePath: null });
  }

  const source = new TextDecoder().decode(readmeFile.content);
  return json({ found: true, html: renderMarkdownSafe(source), sourcePath: readmeFile.path });
};
