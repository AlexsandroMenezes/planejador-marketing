# Planejador de marketing

Planejador compartilhado da equipe de marketing da **apice**: calendário navegável, agenda filtrável (próximas, atrasadas e concluídas) e comunicado editável com botão para copiar.

## Estrutura

```
planejador-marketing/
├── README.md                    # este arquivo
├── package.json                 # script de build (npm run build)
├── .gitignore
├── src/                         # código-fonte: edite aqui
│   ├── index.html               # estrutura da página, com marcadores /*@inline ...*/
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

O `tools/build.mjs` lê `src/index.html` e substitui cada marcador pelo conteúdo correspondente:

| Marcador em `src/index.html`               | Conteúdo inserido                       |
|--------------------------------------------|-----------------------------------------|
| `/*@inline styles/app.css*/`               | estilos                                 |
| `/*@inline-base64 assets/logo.png*/`       | logo em base64                          |
| `/*@inline data/estado-inicial.json*/`     | dados iniciais                          |
| `/*@inline scripts/app.js*/`               | script principal                        |

## Uso

Requer Node.js 18 ou superior.

```bash
npm run build
```

O resultado fica em `dist/planejador-marketing.html`.

## Cuidados

- **Dados ao vivo:** depois de publicado, as alterações da equipe ficam no artefato, não em `src/data/estado-inicial.json`. Antes de republicar uma nova versão do código, atualize esse JSON com o estado atual para não perder agendamentos.
- **IDs no HTML:** o script depende de `#app`, `#main`, `#state` e `style#css`. Não renomeie esses elementos.
