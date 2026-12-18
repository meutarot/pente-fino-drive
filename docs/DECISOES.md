# Decisões

Registro das decisões que mudam o rumo do projeto. A mais recente fica no topo.
Formato: data, quem decidiu, decisão, motivo.

## 2026-12-18: Renan + Claude: duas versões com a mesma interface
- **Decisão:** manter a versão Apps Script e a versão Web (Railway). A interface fica em `src/` e é
  montada para as duas pelo `scripts/montar.mjs`.
- **Motivo:** o Apps Script não exige nenhuma configuração no Google Cloud, e a versão Web permite
  domínio próprio e evolução como ferramenta interna. Uma interface só evita que as duas divirjam.

## 2026-12-18: Renan + Claude: busca pela Drive API com `visibility`
- **Decisão:** consultar `visibility = 'anyoneCanFind'` e `visibility = 'anyoneWithLink'` na
  Drive API v3, em vez de percorrer todos os arquivos com `DriveApp`.
- **Motivo:** resultado em segundos e sem o limite de 6 minutos. Além disso, permite usar só o escopo
  `drive.metadata.readonly` (o `DriveApp` exigia o escopo completo, com o aviso "ver, editar, criar
  e excluir").

## 2026-12-18: Renan: ferramenta só de verificação
- **Decisão:** a ferramenta lista e explica como fechar o link, mas não altera compartilhamento.
- **Motivo:** segurança e confiança da equipe. Qualquer recurso de alteração precisa de nova decisão aqui.

## 2026-12-18: Renan: repositório privado em `meutarot`
- **Decisão:** `meutarot/pente-fino-drive`, privado.
