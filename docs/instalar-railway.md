# Instalar a versão Web (Railway)

> **Em espera.** A Ateliê não usa Google Workspace, então a opção "Interno" abaixo não existe
> para ela. Sem ela, o app fica "Externo" em modo de teste, com o aviso de "não verificado" e
> cada colega cadastrado como usuário de teste. Veja `docs/DECISOES.md`.

São duas partes: (A) criar o login do Google no Google Cloud e (B) publicar no Railway.
A parte A não gera cobrança neste uso. A parte B segue o plano da sua conta no Railway.

> Os nomes dos menus do Google Cloud mudam de tempos em tempos. Se algo não bater, procure
> pelo nome aproximado ou mande um print para o agente que estiver te ajudando.

## A. Google Cloud: criar o login

Use a conta @ateliemedia.ag. Para escolher o tipo **Interno** (só contas da empresa), o projeto
precisa estar dentro da organização ateliemedia.ag. Se essa opção não aparecer, peça ajuda ao
administrador do Google Workspace.

1. Abra https://console.cloud.google.com e crie um projeto chamado **pente-fino-drive**.
   Em "Local", deixe a organização **ateliemedia.ag**.
2. Ative a API: menu **APIs e serviços** > **Biblioteca** > procure **Google Drive API** > **Ativar**.
3. Configure a tela de login: **APIs e serviços** > **Tela de permissão OAuth** (ou "Google Auth Platform").
   - Nome do app: **Pente fino: links abertos**
   - E-mail de suporte: o seu
   - Público-alvo / Tipo de usuário: **Interno**
   - Em **Acesso a dados / Escopos**, adicione **só** `https://www.googleapis.com/auth/drive.metadata.readonly`
4. Crie a credencial: **Clientes** (ou **Credenciais** > **Criar credenciais** > **ID do cliente OAuth**).
   - Tipo: **Aplicativo da Web**
   - Nome: **pente-fino-railway**
   - **Origens JavaScript autorizadas**: adicione o endereço do Railway (parte B, passo 4), por exemplo
     `https://pente-fino-drive-production.up.railway.app`, e, para testes locais, `http://localhost:3000`.
   - **URIs de redirecionamento**: deixe vazio. Este projeto não usa.
5. Copie o **ID do cliente**, que termina em `.apps.googleusercontent.com`. Não existe "chave secreta" a guardar.

## B. Railway: publicar

1. Em https://railway.com, crie um projeto: **New Project** > **Deploy from GitHub repo** >
   escolha **meutarot/pente-fino-drive**.
2. No serviço criado, em **Settings** > **Root Directory**, coloque `web`.
3. Em **Variables**, adicione:
   - `GOOGLE_CLIENT_ID` = o ID do cliente copiado na parte A
   - `DOMINIO_PERMITIDO` = `ateliemedia.ag`
4. Em **Settings** > **Networking**, clique em **Generate Domain**. Copie o endereço e volte à
   parte A, passo 4, para colocá-lo nas **Origens JavaScript autorizadas**.
5. (Opcional) Domínio próprio, como `pentefino.ateliemedia.ag`: adicione em **Custom Domain**,
   crie o registro DNS que o Railway indicar e inclua esse endereço também nas Origens JavaScript.
6. Abra o endereço, clique em **Verificar meu Drive** e teste com a sua conta.

Cada novo merge na `main` faz o Railway publicar de novo sozinho.

## Se algo der errado
- **"GOOGLE_CLIENT_ID não configurado"**: falta a variável no Railway (passo B3).
- **Erro `origin_mismatch` na janela do Google**: o endereço da página não está nas Origens
  JavaScript autorizadas (A4). Ele precisa ser idêntico, com `https://` e sem barra no final.
- **Erro `org_internal`**: a pessoa entrou com uma conta de fora da empresa.
- **"Drive respondeu 403 … accessNotConfigured"**: a Google Drive API não foi ativada (A2).
- **A janela de login não abre**: o navegador bloqueou o popup. Permita popups para o site.
