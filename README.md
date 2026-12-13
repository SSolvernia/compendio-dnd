# Compendio · D&D 2024 (en español)

Aplicación web (PWA) que reúne un **compendio de Dungeons & Dragons (reglas 2024 / 5.5e) en español**: una biblioteca de conjuros filtrable y guías de clases fáciles de leer. Construida con Next.js (App Router) sobre **Cloudflare Workers** (Vinext + D1): el compendio es estático y las cuentas guardan fichas y conjuros favoritos.

> Proyecto de fans, sin ánimo de lucro y de código abierto.

## Secciones

- **Inicio** (`/`) — portada con acceso a las secciones.
- **Grimorio** (`/grimorio`) — 391 conjuros filtrables por clase, nivel de conjuro, escuela, ritual, concentración y componentes, con buscador y ficha de detalle (unidades en pies/metros).
- **Clases** (`/clases`) — guías de clase con descripción, ficha, equipo, tabla de progresión interactiva, rasgos en acordeón y subclases. Disponibles: **Bárbaro, Bardo, Clérigo, Hechicero, Monje, Pícaro** (las clases lanzadoras incluyen tabla de espacios de conjuro).
- **Ficha** (`/personaje`) — hoja de personaje interactiva con **cálculo automático**, con un diseño inspirado en la hoja oficial 2024: banda de identidad+combate arriba, columna de características con salvaciones y habilidades agrupadas por característica, y stats/rasgos/conjuros/equipo a la derecha. Modificadores, bonificador por competencia, CA, salvaciones, habilidades, PG, percepción pasiva, CD y ataque de conjuros y espacios de conjuro se calculan solos (reglas 2024), con ayudas explicativas al pasar el cursor. Incluye selector de conjuros (integrado con el Grimorio), equipo, armas y dotes, y el linaje de cada especie (legado infernal del tiefling, linaje élfico y gnomo, ascendencia dracónida y de gigante) con sus conjuros por nivel. Sin sesión la ficha vive en memoria; con cuenta se guarda en ella (`/personaje/<id>`) y los selectores de subclase, trasfondo y dote añaden los del *Manual del jugador 2024* (ver abajo).

- **Cuentas** (`/entrar`, `/registro`, `/cuenta`, `/admin`) — acceso solo por invitación: un admin genera códigos de un solo uso y cada persona crea su cuenta con usuario y contraseña. En la cuenta: fichas guardadas, conjuros favoritos (★ en el Grimorio) y cambio de contraseña. El panel de admin gestiona invitaciones y miembros.
- **Combate** (`/combate`, requiere cuenta; aparece en la barra de navegación solo con sesión iniciada. `/turno` redirige aquí) — a partir de una de tus fichas guardadas muestra qué puedes hacer en tu turno: movimiento, acción (con tus ataques calculados), acción adicional, reacción y efectos sin coste, según especie, clase, subclase, nivel, dotes, armas y conjuros preparados. Ver más abajo.

## Cómo ejecutarlo

```bash
npm ci
cp .dev.vars.example .dev.vars        # y pon un BETTER_AUTH_SECRET aleatorio
npm run db:migrate:local             # D1 local (.cloudflare/state)
npm run admin:create -- --target local   # admin "Shiru"; contraseña en ~/.grimorio/
npm run dev                          # http://localhost:3000 (workerd local)
```

Tests end-to-end en workerd con D1 local desechable: `npm run test:workers`.
Despliegue, recursos de Cloudflare y recuperación: ver [`docs/cloudflare.md`](docs/cloudflare.md).

## Combate (sección privada)

`/combate` y los selectores de la ficha usan, además del SRD, las **subclases, los trasfondos y las dotes de origen del *Manual del jugador 2024***, que **no** son contenido libre.
Por eso **no están en este repositorio**: viven en el repo privado `SSolvernia/compendio-dnd-phb`.

- La página exige **sesión** (cualquier cuenta; las cuentas solo existen por invitación). Sin sesión
  redirige a `/entrar`.
- `src/lib/phb` (`server-only`) las descarga del repo privado con la API de GitHub usando el secreto del
  Worker `PHB_GITHUB_TOKEN` (token *fine-grained* de solo lectura sobre ese repo; caché de 1 h por
  isolate) y llegan al navegador **después** de comprobar la sesión: como props en `/combate` y, en la
  ficha, desde `GET /api/phb/subclases/<clase>` y `GET /api/phb/origenes` (trasfondos y dotes; privados,
  `no-store`); nunca forman parte de los
  bundles. El guard de despliegue (`scripts/check-deploy-build.mjs`) comprueba que el build no contiene
  texto del PHB. La ruta no se indexa ni se cachea (ni en el CDN ni en el service worker).
- En `npm run dev`, sin token, se leen de `src/data/phb/` (`subclases/`, `trasfondos.json`, `dotes.json`; ignorada por git; copia del repo
  privado). Los builds nunca la incluyen. Sin ninguna de las dos fuentes, `/combate` funciona solo con el SRD.
- Las etiquetas de economía de acción de los rasgos del SRD viven en `src/data/srd/acciones/` (públicas) y el
  cálculo en `src/lib/character/turn.js` (puro, sin React). La ficha se elige entre las guardadas en tu cuenta.

## PWA

- `src/app/manifest.js` genera el `manifest.webmanifest` (instalable, tema oscuro, iconos en `public/`).
- `public/sw.js` es un service worker con estrategia *stale-while-revalidate* para GET del mismo origen: tras la primera visita, las páginas y recursos ya vistos funcionan sin conexión. Las rutas de cuenta, `/combate` y `/api/*` van siempre a la red. Se registra desde `src/app/layout.js` (sin `useEffect`).

## Stack

- **Next.js 16.5** (App Router) + **React 19.3**, compilado con **Vinext** (Vite) para **Cloudflare Workers**
- **Cloudflare D1** (cuentas, fichas, favoritos) + **Better Auth** (usuario y contraseña, sesiones en D1)
- **Tailwind CSS v4**
- Datos estáticos en `src/data/` · filtrado y acordeones con `useState`/`useMemo`; estado de sesión con `useSyncExternalStore` (sin `useEffect`)

## Estructura

```
src/
  app/
    layout.js · page.js · manifest.js · icon.png · apple-icon.png
    grimorio/page.js
    clases/page.js · clases/<slug>/page.js
    personaje/page.js
    combate/page.js                  (sección privada: requiere cuenta)
    entrar · registro · cuenta · admin  (cuentas por invitación)
    personaje/[id]/page.js           (ficha guardada)
    api/  auth/[...all] (Better Auth) · session · favorites · sheets · register · admin/*
  proxy.js      política de hosts, CSRF y cabeceras de caché
  components/   SiteNav · SpellLibrary · Filters · SpellCard · SpellDetail · ClassGuide · FavoriteButton
    account/    LoginForm · RegisterForm · AccountActions · AdminControls · PageHeader
    character/  CharacterSheet + Identity · AbilityColumn · CombatBar · StatsRow ·
                Spells · SpellPicker · Equipment · WeaponPicker · Features · SheetToolbar · ui
    turn/       TurnPlanner · TurnParts
  lib/          dnd.js (conjuros) · clases.js (índice de clases)
    character/  constants · calculations · derive · turn · schema (motor de cálculo, puro y sin React)
    phb/        carga server-only de los datos del PHB 2024 (repo privado)
    auth/       store de sesión y favoritos del cliente (useSyncExternalStore)
    server/     auth (Better Auth) · hosts · http · env · data/ (consultas D1, siempre por usuario)
  data/
    spells.json
    clases/     monje.json · picaro.json · hechicero.json   (guías editoriales)
    srd/        clases.json · especies.json · trasfondos.json · dotes.json · herramientas.json · equipo.json  (datos mecánicos del SRD)
      acciones/ basicas · especies · dotes · <clase>.json  (economía de acción de los rasgos del SRD)
    phb/        (ignorada por git) copia local opcional del repo privado del PHB
scripts/        extract-srd.mjs · slice-srd.mjs · assemble-classes.mjs · validate-srd.mjs · class-tables.mjs
                create-admin.mjs · check-deploy-build.mjs · d1/backup.mjs
migrations/     migraciones D1 numeradas (se aplican a mano, nunca en el deploy)
worker/         entrada del Worker (delegada en Vinext)
tests/workers/  tests end-to-end en workerd con D1 local
reference/      material local NO versionado (PDF fuente, texto extraído); solo se versiona ATRIBUCION.txt
public/         sw.js · icon-192.png · icon-512.png · icon-512-maskable.png
```

> Convención del código: identificadores y nombres de archivo en inglés; el contenido (textos
> de UI, claves de los JSON de datos del SRD y códigos de dominio como `FUE/DES`) en español.

## Datos del SRD (pipeline reproducible)

Los datos mecánicos de la ficha (`src/data/srd/`, **commiteados**) se extraen del **SRD 5.2.1
en español** una sola vez con `pdftotext` (poppler). La carpeta `reference/` es material de
trabajo local y **no se versiona**: la app solo necesita los JSON ya commiteados. Para
regenerarlos:

```bash
cp ~/Downloads/SP_SRD_CC_v5.2.1.pdf reference/   # copia el fuente (no se versiona)
npm run srd:extract      # pdftotext -> reference/clean/*.txt + secciones troceadas
# (la prosa de clases/especies/trasfondos/dotes se transforma a JSON en src/data/srd/)
npm run srd:build        # ensambla clases.json y valida invariantes (12 clases, salvaciones, lanzadores…)
```

Sin `reference/` presente, `srd:build` no sobrescribe nada: el ensamblador aborta y el
validador solo comprueba el esquema de los JSON commiteados (omite la comparación contra el
PDF). Las tablas de espacios de conjuro 2024 están fijadas como canónicas en
`src/lib/character/constants.js` (3 tablas: completo/semi/pacto), no se parsean del PDF.

## Añadir una clase

1. Crea `src/data/clases/<slug>.json` siguiendo el esquema de los existentes (`descripcion`, `ficha`, `equipo`, `tabla`, `rasgos`, `subclase`, y para lanzadores `magia` y `metamagia`).
2. Marca la clase con `disponible: true` (y `color`/`lema`) en `src/lib/clases.js`.
3. Crea la ruta `src/app/clases/<slug>/page.js` que importe el JSON y renderice `<ClassGuide data={...} />`.

El componente `ClassGuide` se adapta a los datos: no hace falta tocarlo.

## Créditos y licencias

Este proyecto se apoya en trabajo de otras personas y organizaciones. Gracias a todas ellas.

| Recurso | Fuente | Licencia / uso |
| --- | --- | --- |
| Datos de conjuros (español) | [Jtachan/DnD-5.5-Spells-ES](https://github.com/Jtachan/DnD-5.5-Spells-ES) | CC BY 4.0 |
| Reglas base de los conjuros | SRD 5.2, Wizards of the Coast | CC BY 4.0 |
| Datos de juego de la ficha (clases, especies, trasfondos, dotes, equipo) | [SRD 5.2.1 (español)](https://www.dndbeyond.com/srd), Wizards of the Coast | CC BY 4.0 |
| Texto de las clases (español) | [nivel20.com](https://nivel20.com/games/dnd-2024) (TwinCoders) | Marcas/IP de WotC bajo la *Fan Site Policy* |
| Ilustraciones de clase | [D&D Beyond](https://www.dndbeyond.com/) | © Wizards of the Coast |
| Tipografías | [Cinzel](https://fonts.google.com/specimen/Cinzel) y [EB Garamond](https://fonts.google.com/specimen/EB+Garamond) (Google Fonts) | SIL Open Font License 1.1 |
| Subclases del *Manual del jugador 2024* (solo con cuenta: `/combate` y la ficha) | Resúmenes propios en español; estructura de referencia de [AuroraLegacy/elements](https://github.com/AuroraLegacy/elements) | © Wizards of the Coast; uso privado, no se distribuye |
| Icono / favicon | Proyecto propio *dark-dawn-dnd* | Del autor |
| Framework e librerías | [Next.js](https://nextjs.org/), [Vinext](https://github.com/cloudflare/vinext), [React](https://react.dev/), [Better Auth](https://www.better-auth.com/), [Tailwind CSS](https://tailwindcss.com/) | MIT |

### Atribución de los datos de conjuros (CC BY 4.0)

Los conjuros provienen del **SRD 5.2 © Wizards of the Coast**, publicado bajo
**[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)**,
con traducción y estructura del proyecto **DnD-5.5-Spells-ES** (también CC BY 4.0).

### Atribución de los datos de juego de la ficha (SRD 5.2.1, CC BY 4.0)

Los datos mecánicos de la ficha de personaje (`src/data/srd/`) y el texto de
`reference/clean/` derivan del SRD 5.2.1, con la atribución requerida:

> Esta obra incluye material procedente del documento de referencia del sistema
> 5.2.1 ("SRD 5.2.1") de Wizards of the Coast LLC, disponible en
> <https://www.dndbeyond.com/srd>. La licencia sobre el SRD 5.2.1 se concede de
> acuerdo con la licencia internacional de atribución/reconocimiento 4.0 de
> Creative Commons, disponible en <https://creativecommons.org/licenses/by/4.0/legalcode>.

## Licencia

- **Código fuente:** [MIT](./LICENSE).
- **Contenido de juego e ilustraciones:** **no** están cubiertos por la licencia MIT. Pertenecen a Wizards of the Coast (y, en el caso de los textos en español, a nivel20.com / TwinCoders) y se incluyen con fines informativos y no comerciales. Los datos de conjuros se rigen por CC BY 4.0.

Si reutilizas o despliegas este proyecto, mantén las atribuciones y respeta la
[Fan Content Policy de Wizards of the Coast](https://company.wizards.com/en/legal/fancontentpolicy)
y la licencia CC BY 4.0 de los datos de conjuros.

## Aviso legal

Wizards of the Coast, Dungeons & Dragons y sus logotipos son marcas registradas
de Wizards of the Coast LLC. Este proyecto **no está afiliado, avalado ni
patrocinado** por Wizards of the Coast. Es una herramienta de fans, sin ánimo de
lucro, creada bajo la política de contenido de fans de Wizards.

## Contribuir

Las contribuciones son bienvenidas: nuevas clases, correcciones de erratas o
mejoras de interfaz. Abre un *issue* o un *pull request*. Ten en cuenta que el
contenido de juego debe respetar las licencias y atribuciones anteriores.
