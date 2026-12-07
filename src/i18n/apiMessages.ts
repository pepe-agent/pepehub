import { errorResponse } from "../lib/http";
import { resolveLocale } from "../lib/locale";
import type { Locale } from "./locales";

// Mensagens de erro que a própria página mostra ao usuário (publicar, editar a descrição,
// denunciar). Chegam no idioma da pessoa (cookie do site ou Accept-Language); sem nenhum dos
// dois, vale o português do Brasil, que é o que a CLI e os testes sempre receberam.
// Os erros que só a CLI ou a administração veem continuam como estão em src/pages/api.
const MESSAGES = {
  unauthorized: {
    "pt-br": "Sessão ausente, inválida ou expirada.",
    "pt-pt": "Sessão ausente, inválida ou expirada.",
    es: "Sesión ausente, no válida o caducada.",
    en: "Session missing, invalid or expired.",
  },
  notFound: {
    "pt-br": 'Pacote "{name}" não encontrado.',
    "pt-pt": 'Pacote "{name}" não encontrado.',
    es: 'Paquete "{name}" no encontrado.',
    en: 'Package "{name}" not found.',
  },
  notOwnerMetadata: {
    "pt-br": "Só o dono do pacote pode editar a metadata.",
    "pt-pt": "Só o dono do pacote pode editar os metadados.",
    es: "Solo el dueño del paquete puede editar los metadatos.",
    en: "Only the package owner can edit the metadata.",
  },
  bodyMustBeJson: {
    "pt-br": "Corpo precisa ser JSON.",
    "pt-pt": "O corpo tem de ser JSON.",
    es: "El cuerpo debe ser JSON.",
    en: "The body must be JSON.",
  },
  bodyMustBeMultipart: {
    "pt-br": "Corpo precisa ser multipart/form-data.",
    "pt-pt": "O corpo tem de ser multipart/form-data.",
    es: "El cuerpo debe ser multipart/form-data.",
    en: "The body must be multipart/form-data.",
  },
  invalidCategory: {
    "pt-br": "category ausente ou fora da lista fixa.",
    "pt-pt": "category ausente ou fora da lista fixa.",
    es: "category ausente o fuera de la lista fija.",
    en: "category is missing or not in the fixed list.",
  },
  summaryNotString: {
    "pt-br": "summary precisa ser string ou null.",
    "pt-pt": "summary tem de ser texto ou null.",
    es: "summary debe ser texto o null.",
    en: "summary must be a string or null.",
  },
  summaryTooLong: {
    "pt-br": "summary não pode ter mais de {max} caracteres.",
    "pt-pt": "summary não pode ter mais de {max} caracteres.",
    es: "summary no puede tener más de {max} caracteres.",
    en: "summary cannot be longer than {max} characters.",
  },
  reasonRequired: {
    "pt-br": "reason é obrigatório.",
    "pt-pt": "reason é obrigatório.",
    es: "reason es obligatorio.",
    en: "reason is required.",
  },
  versionNotFound: {
    "pt-br": 'Versão "{version}" não encontrada para "{name}".',
    "pt-pt": 'Versão "{version}" não encontrada para "{name}".',
    es: 'Versión "{version}" no encontrada para "{name}".',
    en: 'Version "{version}" not found for "{name}".',
  },
  namespaceMismatch: {
    "pt-br": 'Você não pode publicar em "{owner}".',
    "pt-pt": 'Não pode publicar em "{owner}".',
    es: 'No puedes publicar en "{owner}".',
    en: 'You cannot publish under "{owner}".',
  },
  nameReserved: {
    "pt-br": '"{name}" está reservado.',
    "pt-pt": '"{name}" está reservado.',
    es: '"{name}" está reservado.',
    en: '"{name}" is reserved.',
  },
  versionExists: {
    "pt-br": "Versão {version} já publicada.",
    "pt-pt": "Versão {version} já publicada.",
    es: "La versión {version} ya está publicada.",
    en: "Version {version} is already published.",
  },
  manifestNotJson: {
    "pt-br": "manifest precisa ser um JSON válido.",
    "pt-pt": "manifest tem de ser um JSON válido.",
    es: "manifest debe ser un JSON válido.",
    en: "manifest must be valid JSON.",
  },
  artifactMissing: {
    "pt-br": "artifact precisa ser um arquivo (tarball ou zip).",
    "pt-pt": "artifact tem de ser um ficheiro (tarball ou zip).",
    es: "artifact debe ser un archivo (tarball o zip).",
    en: "artifact must be a file (tarball or zip).",
  },
  artifactFormat: {
    "pt-br": "O arquivo enviado não parece ser um {expected} válido.",
    "pt-pt": "O ficheiro enviado não parece ser um {expected} válido.",
    es: "El archivo enviado no parece ser un {expected} válido.",
    en: "The uploaded file does not look like a valid {expected}.",
  },
  // Validação do manifest (src/lib/manifest.ts): a mensagem completa é "campo: texto".
  manifestMissing: {
    "pt-br": "manifesto ausente ou inválido",
    "pt-pt": "manifesto ausente ou inválido",
    es: "manifiesto ausente o no válido",
    en: "manifest missing or invalid",
  },
  manifestKind: {
    "pt-br": 'kind precisa ser "plugin" ou "skill"',
    "pt-pt": 'kind tem de ser "plugin" ou "skill"',
    es: 'kind debe ser "plugin" o "skill"',
    en: 'kind must be "plugin" or "skill"',
  },
  manifestVersion: {
    "pt-br": "version precisa ser um semver válido",
    "pt-pt": "version tem de ser um semver válido",
    es: "version debe ser un semver válido",
    en: "version must be a valid semver",
  },
  manifestCategory: {
    "pt-br": "category ausente ou fora da lista fixa",
    "pt-pt": "category ausente ou fora da lista fixa",
    es: "category ausente o fuera de la lista fija",
    en: "category is missing or not in the fixed list",
  },
  manifestSummary: {
    "pt-br": "summary não pode ter mais de {max} caracteres",
    "pt-pt": "summary não pode ter mais de {max} caracteres",
    es: "summary no puede tener más de {max} caracteres",
    en: "summary cannot be longer than {max} characters",
  },
  manifestRequires: {
    "pt-br": "requires precisa ser um objeto ({ env, bins })",
    "pt-pt": "requires tem de ser um objeto ({ env, bins })",
    es: "requires debe ser un objeto ({ env, bins })",
    en: "requires must be an object ({ env, bins })",
  },
  manifestSource: {
    "pt-br": 'source precisa ser { repo: "owner/repo", ref: "branch-ou-sha" }',
    "pt-pt": 'source tem de ser { repo: "owner/repo", ref: "branch-ou-sha" }',
    es: 'source debe ser { repo: "owner/repo", ref: "rama-o-sha" }',
    en: 'source must be { repo: "owner/repo", ref: "branch-or-sha" }',
  },
} as const satisfies Record<string, Record<Locale, string>>;

export type ApiMessageKey = keyof typeof MESSAGES;

export function apiMessage(
  request: Request,
  key: ApiMessageKey,
  vars: Record<string, string | number> = {},
): string {
  const template: string = MESSAGES[key][resolveLocale(request)];
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

export function apiError(
  request: Request,
  status: number,
  code: string,
  key: ApiMessageKey,
  vars: Record<string, string | number> = {},
): Response {
  return errorResponse(status, code, apiMessage(request, key, vars));
}
