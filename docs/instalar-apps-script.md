# Instalar a versão Apps Script

Quem instala faz isso uma vez só. Depois, é só mandar o link para a equipe.
Use a conta @ateliemedia.ag: assim colegas do mesmo domínio conseguem abrir.

## 1. Criar o projeto
1. Abra https://script.google.com e clique em **Novo projeto**.
2. Clique em **Projeto sem título** e renomeie para **Pente fino links abertos**.

## 2. Mostrar o arquivo de configuração
1. Na barra da esquerda, clique na engrenagem (**Configurações do projeto**).
2. Marque **"Mostrar arquivo de manifesto 'appsscript.json' no editor"**.
3. Volte para o editor (ícone `< >`).

## 3. Colar os três arquivos
1. **appsscript.json**: abra, apague tudo e cole o conteúdo de `apps-script/appsscript.json`.
2. **Código.gs**: apague tudo e cole o conteúdo de `apps-script/Codigo.gs`.
3. **Index**: clique no **+** ao lado de "Arquivos" > **HTML**, dê o nome `Index`
   (sem ".html", com I maiúsculo), apague o conteúdo e cole `apps-script/Index.html`.
4. Salve (ícone de disquete).

## 4. Publicar como app da Web
1. Clique em **Implantar** > **Nova implantação**.
2. Na engrenagem ao lado de "Selecionar tipo", escolha **App da Web**.
3. Descrição: `versão 1`.
4. **Executar como:** *Usuário que acessa o app da Web*.
5. **Quem pode acessar:** *Qualquer pessoa em ateliemedia.ag* (ou o nome do seu domínio).
6. Clique em **Implantar** e autorize. A permissão pedida é só "ver informações sobre seus
   arquivos do Google Drive".
7. Copie o **URL do app da Web**, que termina em `/exec`.

## 5. Testar e compartilhar
1. Abra o link, clique em **Verificar meu Drive** e confira o resultado com a sua conta.
2. Mande o link para a equipe.

## Atualizar depois de uma mudança no repositório
1. Cole os arquivos novos por cima dos antigos e salve.
2. **Implantar** > **Gerenciar implantações** > lápis > **Versão: Nova versão** > **Implantar**.
   O link continua o mesmo.

## Se algo der errado
- **"Não foi possível concluir a verificação… Drive is not defined"**: o `appsscript.json` não foi
  colado ou salvo. Ele é o que ativa o serviço avançado do Drive.
- **Colega não consegue abrir**: confira se "Quem pode acessar" está como o domínio e se a pessoa
  está logada com a conta @ateliemedia.ag. Pode ser preciso usar uma janela anônima.
- **Aviso "O Google não verificou este app"**: pela regra do Google, isso não deveria aparecer para
  contas do mesmo domínio. Se aparecer, o administrador do Workspace pode marcar o app como
  confiável no Admin Console (Segurança > Controles de acesso e de dados > Controles de API).
