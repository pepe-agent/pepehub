import { isCategory, type Category } from './categories';

// Sem limite, um resumo vira um parágrafo inteiro na listagem e no card do
// pacote (nenhum dos dois tem line-clamp). 200 caracteres cabe folgado no
// exemplo real mais longo que já vimos (~113 caracteres, 2 linhas no hero).
export const MAX_SUMMARY_LENGTH = 200;

export interface PublishSource {
  repo: string;
  ref: string;
}

export interface PublishManifest {
  kind: 'plugin' | 'skill';
  version: string;
  category: Category;
  summary: string | null;
  changelog: string | null;
  tag: string;
  requiresJson: string | null;
  source: PublishSource | null;
}

export type ManifestValidationError = {
  field: string;
  message: string;
  // Chave do catálogo de src/i18n/apiMessages.ts, para a mensagem sair no idioma de quem publica.
  key?:
    | 'manifestMissing'
    | 'manifestKind'
    | 'manifestVersion'
    | 'manifestCategory'
    | 'manifestSummary'
    | 'manifestRequires'
    | 'manifestSource';
  vars?: Record<string, string | number>;
};

export function parseManifest(raw: unknown): PublishManifest | ManifestValidationError {
  if (typeof raw !== 'object' || raw === null) {
    return { field: 'manifest', message: 'manifesto ausente ou inválido', key: 'manifestMissing' };
  }
  const data = raw as Record<string, unknown>;

  if (data.kind !== 'plugin' && data.kind !== 'skill') {
    return { field: 'kind', message: 'kind precisa ser "plugin" ou "skill"', key: 'manifestKind' };
  }
  if (typeof data.version !== 'string' || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(data.version)) {
    return { field: 'version', message: 'version precisa ser um semver válido', key: 'manifestVersion' };
  }
  if (!isCategory(data.category)) {
    return { field: 'category', message: 'category ausente ou fora da lista fixa', key: 'manifestCategory' };
  }
  if (typeof data.summary === 'string' && data.summary.length > MAX_SUMMARY_LENGTH) {
    return {
      field: 'summary',
      message: `summary não pode ter mais de ${MAX_SUMMARY_LENGTH} caracteres`,
      key: 'manifestSummary',
      vars: { max: MAX_SUMMARY_LENGTH },
    };
  }

  let requiresJson: string | null = null;
  if (data.requires !== undefined) {
    if (typeof data.requires !== 'object' || data.requires === null || Array.isArray(data.requires)) {
      return { field: 'requires', message: 'requires precisa ser um objeto ({ env, bins })', key: 'manifestRequires' };
    }
    // Guardado verbatim: o PepeHub não valida se os valores fazem sentido,
    // só quem instala confere presença (ver design.md "Requisitos declarados").
    requiresJson = JSON.stringify(data.requires);
  }

  let source: PublishSource | null = null;
  if (data.source !== undefined) {
    const rawSource = data.source;
    if (
      typeof rawSource !== 'object' ||
      rawSource === null ||
      typeof (rawSource as Record<string, unknown>).repo !== 'string' ||
      !/^[^/\s]+\/[^/\s]+$/.test((rawSource as Record<string, unknown>).repo as string) ||
      typeof (rawSource as Record<string, unknown>).ref !== 'string' ||
      !(rawSource as Record<string, unknown>).ref
    ) {
      return { field: 'source', message: 'source precisa ser { repo: "owner/repo", ref: "branch-ou-sha" }', key: 'manifestSource' };
    }
    source = {
      repo: (rawSource as Record<string, unknown>).repo as string,
      ref: (rawSource as Record<string, unknown>).ref as string,
    };
  }

  return {
    kind: data.kind,
    version: data.version,
    category: data.category,
    summary: typeof data.summary === 'string' ? data.summary : null,
    changelog: typeof data.changelog === 'string' ? data.changelog : null,
    tag: typeof data.tag === 'string' && data.tag ? data.tag : 'latest',
    requiresJson,
    source,
  };
}

export function isManifestError(value: PublishManifest | ManifestValidationError): value is ManifestValidationError {
  return 'field' in value;
}
