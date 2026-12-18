# Tarefas

Antes de começar uma tarefa, mova-a para "Em andamento" com o seu nome (`claude` ou `gemini`)
e a branch. Ao abrir o PR, coloque o link. Depois do merge, mova para "Feito".

## Em andamento
_(nada)_

## A fazer
- [ ] **Testar com contas reais** (Renan): publicar o Apps Script, verificar com 2 ou 3 colegas e
      anotar aqui o que confundiu. Isso inclui ver se o aviso de "app não verificado" aparece.
- [ ] **Publicar no Railway** (Renan, com ajuda de um agente): seguir `docs/instalar-railway.md`.
- [ ] **Incluir "qualquer pessoa da Ateliê com o link"** (`domainWithLink` / `domainCanFind`) como
      categoria opcional, de menor prioridade. Precisa de decisão: mostrar sempre ou num filtro?
- [ ] **Revisar a lista de palavras sensíveis** (`SENSIVEL` em `src/logica.js`) com a equipe,
      para reduzir falsos alarmes como "acesso" e "documento".
- [ ] **Acessibilidade**: revisar contraste, navegação por teclado e leitores de tela (WCAG 2.2 AA).
- [ ] **Identidade visual da Ateliê** na página (cores, fonte, logo), sem scripts externos novos.

## Feito
- [x] Versão Apps Script e versão Web com a mesma interface, testes com dados falsos (claude, 2026-12-18)
