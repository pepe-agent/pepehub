import type { Locale } from '../i18n/locales';
import { ui } from '../i18n/ui';

// O PepeHub não duplica a documentação do formato do manifesto, ela mora no
// site do Pepe (ver proposal.md e specs/browse-site/spec.md).
export const PEPE_SITE_URL = 'https://pepe-agent.com';

// pepe-agent.com prefixa a URL pelo idioma (inclusive o pt-br, que não é
// "default sem prefixo" lá, diferente do PepeHub que usa cookie); mapeamento
// direto porque os dois sites compartilham o mesmo conjunto de 4 idiomas.
const PEPE_SITE_LOCALE_PREFIX: Record<Locale, string> = {
  'pt-br': 'pt-br',
  'pt-pt': 'pt-pt',
  es: 'es',
  en: 'en',
};

export function pepeSiteUrl(locale: Locale): string {
  return `${PEPE_SITE_URL}/${PEPE_SITE_LOCALE_PREFIX[locale]}`;
}

export function pepeSkillsDocsUrl(locale: Locale): string {
  return `${pepeSiteUrl(locale)}/docs/skills`;
}

export function pepePluginsDocsUrl(locale: Locale): string {
  return `${pepeSiteUrl(locale)}/docs/plugins`;
}

// Domínio canônico de produção. O redirect_uri do OAuth do GitHub precisa
// bater exatamente com o que está cadastrado no GitHub OAuth App (só o
// domínio custom, nunca o *.workers.dev). Derivar isso de request.url
// quebra o login pra quem acessa pelo domínio de preview da Cloudflare.
export const SITE_URL = 'https://hub.pepe-agent.com';

// Rótulos de categoria por idioma vivem no dicionário de i18n (src/i18n/ui.ts)
// pra não duplicar tradução em dois lugares; essa função só reexpõe como o
// Record<string, string> que o resto do código já espera.
export function categoryLabels(locale: Locale): Record<string, string> {
  return ui[locale].category;
}
