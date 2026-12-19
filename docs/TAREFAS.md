# Tarefas

Este arquivo é o **backlog** do projeto (e o histórico do que foi concluído). Para evitar conflitos,
o "Em andamento" fica nas **Issues do GitHub**: cada tarefa ganha uma Issue própria e o agente a
reserva comentando `[Agente] Pegando esta tarefa, branch <agente>/<assunto>`. O PR referencia
`Closes #N` e move o item para "Feito" ao concluir.

## A fazer
- [ ] **Testar com 2 ou 3 colegas** (Renan): mandar o link do **app de fechar** com a
      mensagem-modelo de `docs/instalar-fechar-links.md` e anotar o que confundiu, principalmente
      no aviso e no pedido de permissão do Drive.
- [ ] **Publicar no Railway**: em espera. Sem Workspace, a versão Web teria o mesmo aviso
      e o modo "Teste" (ver `docs/DECISOES.md`).
- [ ] **Incluir "qualquer pessoa da Ateliê com o link"** (`domainWithLink` / `domainCanFind`) como
      categoria opcional, de menor prioridade. Precisa de decisão: mostrar sempre ou num filtro?
- [ ] **Revisar a lista de palavras sensíveis** (`SENSIVEL` em `src/logica.js`) com a equipe,
      para reduzir falsos alarmes como "acesso" e "documento".

## Feito
- [x] Identidade visual do Atelier Media: tema Papel, tipografia local (Helvetica Neue / Menlo),
      marca em versão "só o nome" e token cobre ativo nos filtros, sem recursos externos (gemini, 2026-12-19, Issue #15)
- [x] Acessibilidade (WCAG 2.2 AA): contraste de controles/foco, trava de foco no modal,
      regiões vivas, rótulos e tabela acessível, com testes automatizados (gemini, 2026-12-19, Issue #9)
- [x] Publicar a versão Apps Script e testar com a conta do Renan: busca confirmada com um
      arquivo de teste (claude + Renan, 2026-12-18, Issue #3)
- [x] Versão Apps Script e versão Web com a mesma interface, testes com dados falsos (claude, 2026-12-18)
