-- Descrição do plugin traduzida (manifest.json, i18n.<idioma>.description), guardada como
-- JSON { "pt-br": "...", "es": "..." } para listas, busca e cards saírem no idioma da página
-- sem abrir o pacote no R2 a cada pedido. NULL = ainda não calculada (pacotes publicados antes
-- desta coluna; a primeira abertura do README preenche); '{}' = calculada, sem traduções.
ALTER TABLE packages ADD COLUMN summary_i18n TEXT;
