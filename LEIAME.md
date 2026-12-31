# Tarefas e finanças

App para celular com lista de tarefas, controle financeiro mensal e trabalho com aplicativo de transporte. É HTML puro, sem etapa de build, hospedado no GitHub Pages, com os dados no Firestore.

- `index.html`: telas (Tarefas, Finanças e Ajustes) e regras do app.
- `trabalho.js`: página Trabalho (ganhos por dia, custos, peças, planejamento e resumo por ano).
- `dados.js`: login do Google, Firestore e cópia de segurança.
- `firebase-config.js`: dados do projeto Firebase.
- `firestore.rules`: quem pode ler e gravar.
- `instalar.js`: botão de instalar e passo a passo do iPhone.
- `sw.js` e `manifest.webmanifest`: instalação na tela inicial e uso sem internet.

**Este repositório é público. Não coloque nele lançamentos, valores nem e-mail.**

## Ligar ao Firebase

1. No [console do Firebase](https://console.firebase.google.com), crie um projeto.
2. Em Authentication, ative o login do Google. Em Configurações → Domínios autorizados, adicione o domínio do GitHub Pages (`usuario.github.io`).
3. Em Firestore Database, crie o banco em modo de produção. Na aba Regras, cole o conteúdo de `firestore.rules`, troque `SEU_EMAIL` pelo seu e-mail e `OUTRO_EMAIL_1` e `OUTRO_EMAIL_2` pelos e-mails das outras contas, em minúsculas, e publique. Cada conta tem os próprios dados e não vê os das outras.
4. Em Configurações do projeto → Seus apps, crie um app Web e copie os valores para `firebase-config.js`.

## Testar no computador

`python3 -m http.server` nesta pasta. Com os emuladores do Firebase ligados, abra `http://localhost:8000/?emulador`.
