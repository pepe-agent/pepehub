import { describe, expect, it } from 'vitest';
import { apiMessage } from '../src/i18n/apiMessages';
import { LOCALES } from '../src/i18n/locales';
import { parseManifest } from '../src/lib/manifest';
import { POST as reportPost } from '../src/pages/api/v1/packages/[owner]/[pkg]/reports';

const req = (headers: Record<string, string> = {}) => new Request('http://test/x', { headers });

describe('mensagens de erro no idioma de quem chama', () => {
  it('sem cookie nem Accept-Language, fica em português do Brasil (o que a CLI sempre recebeu)', () => {
    expect(apiMessage(req(), 'notFound', { name: '@a/b' })).toBe('Pacote "@a/b" não encontrado.');
  });

  it('segue o cookie do site e o Accept-Language', () => {
    expect(apiMessage(req({ cookie: 'pepehub_locale=es' }), 'versionExists', { version: '1.0.0' })).toBe(
      'La versión 1.0.0 ya está publicada.',
    );
    expect(apiMessage(req({ 'accept-language': 'en-US,en;q=0.9' }), 'summaryTooLong', { max: 280 })).toBe(
      'summary cannot be longer than 280 characters.',
    );
    expect(apiMessage(req({ 'accept-language': 'pt-PT' }), 'namespaceMismatch', { owner: '@x' })).toBe(
      'Não pode publicar em "@x".',
    );
  });

  it('nenhum {marcador} fica sem preencher, em nenhum idioma', () => {
    const vars = { name: 'n', max: 1, version: 'v', owner: 'o', expected: 'e' };
    for (const locale of LOCALES) {
      for (const key of [
        'notFound',
        'summaryTooLong',
        'versionNotFound',
        'namespaceMismatch',
        'nameReserved',
        'versionExists',
        'artifactFormat',
        'manifestSummary',
      ] as const) {
        expect(apiMessage(req({ cookie: `pepehub_locale=${locale}` }), key, vars)).not.toMatch(/[{}]/);
      }
    }
  });

  it('o erro de manifesto carrega a chave para sair traduzido', () => {
    const error: any = parseManifest({ kind: 'plugin', version: 'x' });
    expect(error.field).toBe('version');
    expect(error.key).toBe('manifestVersion');
    expect(apiMessage(req({ cookie: 'pepehub_locale=en' }), error.key)).toBe('version must be a valid semver');
  });

  it('um endpoint da página responde no idioma do cookie', async () => {
    const res = await reportPost({
      request: new Request('http://test/x', { method: 'POST', headers: { cookie: 'pepehub_locale=es' } }),
      params: { owner: '@a', pkg: 'b' },
    } as any);
    expect(res.status).toBe(401);
    expect(((await res.json()) as any).message).toBe('Sesión ausente, no válida o caducada.');
  });
});
