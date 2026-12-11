# Planejador de marketing

Planejador compartilhado da equipe de marketing da **apice**: calendário navegável, agenda filtrável (próximas, atrasadas e concluídas) e comunicado editável com botão para copiar.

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

O planejador salva alterações reconstruindo o próprio documento e publicando-o de novo. Por isso, a versão publicada precisa ser **um único arquivo** com CSS, JavaScript, logo e dados embutidos.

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

## Cuidados

- **Dados ao vivo:** depois de publicado, as alterações da equipe ficam no artefato, não em `src/data/estado-inicial.json`. Antes de republicar uma nova versão do código, atualize esse JSON com o estado atual para não perder agendamentos.
- **IDs no HTML:** o script depende de `#app`, `#main`, `#state` e `style#css`. Não renomeie esses elementos.
