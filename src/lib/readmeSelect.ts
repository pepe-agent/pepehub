// Qual arquivo do pacote vira a página de documentação, no idioma de quem visita.
//
// Um pacote pode trazer, na raiz, README.pt-BR.md, README.pt-PT.md, README.es.md
// ao lado do documento principal (README.md num plugin, SKILL.md numa skill).
// Quem visita em português vê o README em português, se existir; a ordem de
// preferência cai para o idioma mais próximo e, por fim, para o documento
// principal. O SKILL.md fica em inglês de propósito: é o texto que o agente
// lê, e o inglês gasta menos tokens. O texto para pessoas vai no README.<idioma>.md.

export interface PackageFile {
  path: string;
  content: Uint8Array;
}

// Para cada idioma da interface, os sufixos aceitos em README.<sufixo>.md, do
// preferido ao menos preferido. O inglês não tem sufixo: é o documento principal.
const LOCALE_CHAIN: Record<string, string[]> = {
  'pt-br': ['pt-br'],
  'pt-pt': ['pt-pt', 'pt-br'],
  es: ['es'],
  en: [],
};

const LOCALIZED_README = /^readme\.([a-z]{2}(?:-[a-z]{2})?)\.md$/i;

function rootFiles(files: PackageFile[]): PackageFile[] {
  return files.filter((f) => !f.path.includes('/'));
}

function localizedReadme(files: PackageFile[], locale: string): PackageFile | undefined {
  const chain = LOCALE_CHAIN[locale.toLowerCase()] ?? [];
  const roots = rootFiles(files);
  for (const tag of chain) {
    const found = roots.find((f) => LOCALIZED_README.exec(f.path)?.[1].toLowerCase() === tag);
    if (found) return found;
  }
  return undefined;
}

function mainSkillDoc(files: PackageFile[]): PackageFile | undefined {
  const roots = rootFiles(files).filter((f) => /\.md$/i.test(f.path) && !LOCALIZED_README.test(f.path));
  return (
    roots.find((f) => f.path.toLowerCase() === 'skill.md') ??
    roots[0] ??
    files.find((f) => {
      const parts = f.path.split('/');
      return parts.length === 2 && parts[1].toLowerCase() === 'skill.md';
    })
  );
}

export function selectReadme(files: PackageFile[], kind: string, locale: string | null): PackageFile | undefined {
  const localized = locale ? localizedReadme(files, locale) : undefined;
  if (localized) return localized;
  if (kind === 'skill') return mainSkillDoc(files);
  return rootFiles(files).find((f) => f.path.toLowerCase() === 'readme.md');
}
