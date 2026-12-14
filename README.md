# Agenda Marketing

Agenda compartilhada da equipe de marketing da **apice**: calendário navegável, com popup para ver as tarefas do dia e abrir mais de uma tarefa na mesma data, agenda de tarefas filtrável por data e por status (aberta, na fila, em andamento ou fechada), com solicitante e setor, e comunicado editável com botão para copiar.

## Estrutura

```
planejador-marketing/
├── README.md                    # este arquivo
├── package.json                 # script de build (npm run build)
├── .gitignore
├── src/                         # código-fonte: edite aqui
│   ├── index.html               # estrutura da página; abre direto no navegador
│   ├── styles/
│   │   └── app.css              # estilos, cores da marca e tema claro/escuro
│   ├── scripts/
│   │   └── app.js               # calendário, agenda, diálogos e salvamento
│   ├── assets/
│   │   └── logo.png             # logo da apice
│   └── data/
│       └── estado-inicial.json  # agendamentos e comunicado iniciais
├── tools/
│   └── build.mjs                # junta tudo em um único HTML
└── dist/
    └── planejador-marketing.html  # versão final para publicar (não editar à mão)
```

## Como funciona o build

A Agenda Marketing salva alterações reconstruindo o próprio documento e publicando-o de novo. Por isso, a versão publicada precisa ser **um único arquivo** com CSS, JavaScript, logo e dados embutidos.

O `src/index.html` referencia os arquivos normalmente, para que a página possa ser visualizada durante a edição. O `tools/build.mjs` lê essas referências e embute o conteúdo de cada uma:

| Referência em `src/index.html`                                   | No arquivo final                  |
|------------------------------------------------------------------|-----------------------------------|
| `<link rel="stylesheet" id="css" href="styles/app.css">`         | `<style id="css">` com os estilos |
| `<img ... src="assets/logo.png">`                                | logo em base64                    |
| `<script type="application/json" id="state" data-src="...">`     | dados iniciais embutidos          |
| `<script data-dev>`                                              | removido                          |
| `<script id="main" src="scripts/app.js">`                        | script principal embutido         |

Se alguma referência ou arquivo estiver faltando, o build para com erro em vez de gerar uma página incompleta.

## Pré-visualização durante a edição

Abra `src/index.html` por um servidor local, como a extensão **Live Server** ou **Live Preview** do VS Code. Assim, estilos, logo, script e dados aparecem como na versão publicada.

Aberto direto do disco (`file://`), o navegador carrega estilos, logo e script, mas bloqueia a leitura do JSON, e a agenda aparece vazia.

Para conferir a versão exata que vai ao ar, abra `dist/planejador-marketing.html` depois do build.

## Uso

Requer Node.js 18 ou superior.

```bash
npm run build
```

O resultado fica em `dist/planejador-marketing.html`.

## Publicação no GitHub Pages

O workflow `.github/workflows/pages.yml` roda o build a cada push na `main` e publica `dist/planejador-marketing.html` como `index.html` em:

https://alexsandromenezes.github.io/planejador-marketing/

Também é possível disparar a publicação manualmente na aba **Actions**, em **Publicar no GitHub Pages**.

**Limitações dessa versão:**

- **Dados não são compartilhados:** fora do artifact não há banco nem identificação de usuário. A página entra no modo de pré-visualização, parte do `estado-inicial.json` e guarda as alterações só no navegador de quem as fez.
- **Acesso público:** o site do GitHub Pages fica aberto a qualquer pessoa com o link, mesmo com o repositório privado (exceto em planos Enterprise). Não coloque dados pessoais, clínicos ou estratégicos em `estado-inicial.json`.

## Cuidados

- **Onde ficam os dados:**
  - **Tarefas e chamados:** no banco compartilhado do artifact, coleção `tarefas`, um documento por tarefa. Republicar a página não apaga esses dados.
  - **Comunicado:** embutido na própria página. Antes de republicar uma nova versão do código, atualize `src/data/estado-inicial.json` com o comunicado atual.
  - **`estado-inicial.json`:** também serve de cópia de segurança das tarefas, usada na pré-visualização e quando o banco não responde.
- **Permissões (definidas no compartilhamento do artifact):**
  - **Editor ou dono:** administra tudo, inclusive status e comunicado.
  - **Colaborador:** abre chamados e edita os que abriu.
  - **Leitor ou comentarista:** só visualiza.
- **Recursos declarados:** a página usa `db` (banco compartilhado) e `user` (identifica quem abre o chamado). Ao publicar uma versão que passe a usar um recurso novo, declare o recurso antes de publicar o código.
- **IDs no HTML:** o script depende de `#app`, `#main`, `#state` e `style#css`. Não renomeie esses elementos.
