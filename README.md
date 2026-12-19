# Pente fino: links abertos no meu Drive

Página para os colaboradores da Ateliê descobrirem quais arquivos **deles** no Google Drive estão
abertos para **qualquer pessoa com o link** ou **públicos na web**, e decidirem o que fechar.

Para quem usa: abrir o link, entrar com a conta Google, clicar em **"Listar meus links abertos"**,
marcar o que não precisa ficar aberto e confirmar **"Mudar para Restrito"** (com opção de desfazer).

O link divulgado à equipe é o do app **"Pente fino: fechar links"** ([guia](docs/instalar-fechar-links.md)).
A página de verificação só leitura continua no repositório, mas não está publicada.

A página mostra:
- quantos arquivos estão abertos, separando "públicos na web" e "qualquer pessoa com o link";
- no topo, os que merecem atenção primeiro: os que deixam **qualquer pessoa editar**, os públicos
  na web e os que, pelo nome, parecem ter dados sensíveis (contrato, CPF, salário, senha, cliente, proposta…);
- busca, filtros, um botão para baixar a lista em CSV e o passo a passo para fechar o link.

## Fechar links pela ferramenta

O app **"Pente fino: fechar links"** (o link da equipe) marca arquivos e muda todos para **Restrito**
de uma vez, com confirmação antes e botão de desfazer. Ele pede uma permissão maior do Google
("ver, editar, criar e excluir"), porque é a única que deixa mudar compartilhamento. Na prática, ele
só muda o que a pessoa marcar e confirmar. Instalação e mensagem para a equipe:
[docs/instalar-fechar-links.md](docs/instalar-fechar-links.md).

## Segurança

- A página de verificação só **lê informações** dos arquivos (nome, tipo, compartilhamento), com a permissão
  `drive.metadata.readonly`. Ela não abre o conteúdo, não muda compartilhamento e não apaga nada.
- Cada pessoa vê só os próprios arquivos. Ninguém, nem quem instalou, vê o resultado dos outros.
- Na versão web, a consulta acontece no navegador de quem usa. O servidor não recebe a lista.

## Limites

A lista inclui só os arquivos que a pessoa **é dona**. Ficam de fora os arquivos de outras pessoas
compartilhados com ela e os arquivos de Drives compartilhados. Para uma visão da empresa inteira,
o caminho é o administrador do Google Workspace usar os relatórios de exposição de arquivos no Admin Console.

## Duas versões, mesma tela

| | Apps Script | Web (Railway) |
|---|---|---|
| Onde fica | Google hospeda (`script.google.com/...`) | Railway (pode ter domínio próprio) |
| Configuração | Copiar 3 arquivos e publicar | Projeto no Google Cloud + deploy no Railway |
| Situação | **Em uso** | Em espera (exige Google Workspace, ver DECISOES) |
| Custo | Grátis | Google Cloud grátis neste uso; Railway conforme o plano |
| Guia | [fechar links](docs/instalar-fechar-links.md) (link da equipe) · [verificação só leitura](docs/instalar-apps-script.md) | [docs/instalar-railway.md](docs/instalar-railway.md) |

## Para quem desenvolve (pessoas ou agentes de IA)

Leia **[AGENTS.md](AGENTS.md)** antes de mudar qualquer coisa. Resumo:

```bash
npm install
npm run montar   # gera apps-script/, apps-script-fechar/ e web/public/ (Index.html) a partir de src/
npm run testar
```

Decisões tomadas: [docs/DECISOES.md](docs/DECISOES.md). O que falta fazer: [docs/TAREFAS.md](docs/TAREFAS.md).
