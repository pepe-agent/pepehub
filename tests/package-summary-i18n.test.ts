import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { extractSummaryI18n, localizedSummary, translatedSummaryFrom } from '../src/lib/packageI18n';
import { GET as readmeGet } from '../src/pages/api/v1/packages/[owner]/[pkg]/versions/[version]/readme';
import { POST as publishPost } from '../src/pages/api/v1/packages/[owner]/[pkg]/versions';
import { createExecutionContext } from 'cloudflare:test';
import { buildTarGz, seedPackage, seedVersion, sessionTokenFor } from './helpers';

const enc = (s: string) => new TextEncoder().encode(s);
const file = (path: string, text: string) => ({ path, content: enc(text) });

describe('descrição traduzida do plugin', () => {
  const manifest = JSON.stringify({
    description: 'English',
    i18n: { 'pt-BR': { description: 'Português' }, es: { description: 'Español' }, fr: { description: '  ' } },
  });

  it('extrai as descrições por idioma, em minúsculas e sem as vazias', () => {
    expect(JSON.parse(extractSummaryI18n([file('manifest.json', manifest)]))).toEqual({ 'pt-br': 'Português', es: 'Español' });
    expect(extractSummaryI18n([])).toBe('{}');
    expect(extractSummaryI18n([file('manifest.json', '{quebrado')])).toBe('{}');
  });

  it('escolhe pelo idioma, com pt-pt caindo no pt-br e en no original', () => {
    const json = extractSummaryI18n([file('manifest.json', manifest)]);
    expect(translatedSummaryFrom(json, 'pt-br')).toBe('Português');
    expect(translatedSummaryFrom(json, 'pt-pt')).toBe('Português');
    expect(translatedSummaryFrom(json, 'es')).toBe('Español');
    expect(translatedSummaryFrom(json, 'en')).toBeNull();
    expect(translatedSummaryFrom(null, 'es')).toBeNull();
    expect(translatedSummaryFrom('não é json', 'es')).toBeNull();
  });

  it('o card usa a tradução e cai no resumo guardado quando não há', () => {
    const json = extractSummaryI18n([file('manifest.json', manifest)]);
    expect(localizedSummary({ summary: 'English', summary_i18n: json }, 'es')).toBe('Español');
    expect(localizedSummary({ summary: 'English', summary_i18n: json }, 'en')).toBe('English');
    expect(localizedSummary({ summary: 'English', summary_i18n: null }, 'es')).toBe('English');
    expect(localizedSummary({ summary: null, summary_i18n: '{}' }, 'es')).toBeNull();
  });

  it('abrir o README de um pacote antigo calcula e guarda a tradução', async () => {
    const { packageId, name } = await seedPackage({ ownerHandle: 'si18n-owner', pkgSlug: 'antigo', kind: 'plugin', summary: 'English' });
    const tar = buildTarGz([
      { path: 'manifest.json', content: manifest },
      { path: 'README.md', content: '# x' },
    ]);
    await seedVersion({ packageId, version: '1.0.0', content: tar, r2Key: `test/${name}/1.0.0.tgz` });
    const before = await env.DB.prepare('SELECT summary_i18n FROM packages WHERE id = ?').bind(packageId).first<{ summary_i18n: string | null }>();
    expect(before!.summary_i18n).toBeNull();

    const [owner, pkg] = name.split('/');
    const res = await readmeGet({
      request: new Request('http://test/readme'),
      url: new URL('http://test/readme?lang=es'),
      params: { owner, pkg, version: '1.0.0' },
    } as any);
    expect(((await res.json()) as any).summary).toBe('Español');
    const after = await env.DB.prepare('SELECT summary_i18n FROM packages WHERE id = ?').bind(packageId).first<{ summary_i18n: string }>();
    expect(JSON.parse(after!.summary_i18n)).toEqual({ 'pt-br': 'Português', es: 'Español' });
  });

  it('publicar um plugin guarda as descrições traduzidas, e uma nova versão as atualiza', async () => {
    const token = await sessionTokenFor('si18n-pub');
    const publish = async (version: string, i18n: Record<string, unknown>) => {
      const tar = buildTarGz([{ path: 'manifest.json', content: JSON.stringify({ description: 'x', i18n }) }]);
      const form = new FormData();
      form.set('manifest', JSON.stringify({ kind: 'plugin', version, category: 'tool' }));
      form.set('artifact', new File([tar as BlobPart], 'a.tgz', { type: 'application/gzip' }));
      return publishPost({
        request: new Request('http://test/p', { method: 'POST', body: form, headers: { Authorization: `Bearer ${token}` } }),
        params: { owner: '@si18n-pub', pkg: 'novo' },
        locals: { cfContext: createExecutionContext() },
      } as any);
    };
    const stored = async () =>
      JSON.parse(
        (await env.DB.prepare("SELECT summary_i18n FROM packages WHERE name = '@si18n-pub/novo'").first<{ summary_i18n: string }>())!
          .summary_i18n,
      );

    expect((await publish('1.0.0', { es: { description: 'Uno' } })).status).toBe(201);
    expect(await stored()).toEqual({ es: 'Uno' });
    expect((await publish('1.1.0', { es: { description: 'Dos' }, 'pt-BR': { description: 'Dois' } })).status).toBe(201);
    expect(await stored()).toEqual({ es: 'Dos', 'pt-br': 'Dois' });
  });
});
