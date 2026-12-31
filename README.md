# Stylist Svelte

[![npm version](https://img.shields.io/npm/v/stylist-svelte.svg)](https://www.npmjs.com/package/stylist-svelte)
[![npm downloads](https://img.shields.io/npm/dm/stylist-svelte.svg)](https://www.npmjs.com/package/stylist-svelte)
[![License](https://img.shields.io/npm/l/stylist-svelte.svg)](https://github.com/Godmy/stylist-svelte/blob/main/LICENSE)

**Svelte 5 components and an AI-oriented development ecosystem powered by SAMO.**

[Website](https://stylist-svelte.online/) · [npm](https://www.npmjs.com/package/stylist-svelte) · [Source](https://github.com/Godmy/stylist-svelte)

`stylist-svelte` is a Svelte 5 component library with TypeScript types, a theme
system. Its SvelteKit site lives in the sibling `stylist-svelte.online` repository. It is organised by the **SAMO** methodology
(SOLID · Atomic Design · Morphological box · Orchestration): every entity has a
strict address, so people and AI agents can tell what a file is and where its
dependencies may flow just by reading its path.

This repository is an **umbrella**. The code itself lives in **modules** —
separate Git repositories under `modules/`, each owning a group of domains.
[modules.json](modules.json) is the registry that maps every domain to exactly
one owner.

- npm: [`stylist-svelte`](https://www.npmjs.com/package/stylist-svelte) — `2.0.0` is the current `latest`
- Sandbox: [stylist-svelte.online](https://stylist-svelte.online) — built from public modules only

## Development workspace

Standalone clones restore `standalone/yarn.lock` as `yarn.lock` before installation; CI does this automatically. The parent workspace uses only its root lockfile.

The library builds and publishes independently using `yarn build` / `yarn package`.
It does not depend on SvelteKit, a deployment adapter or Wrangler.
Within the parent `stylist` workspace, run `yarn dev` for the separate site,
`yarn build:site` for its Node server, and `yarn build` for this npm library.
The site consumes the private source workspace `@stylist/source` in `modules/`;
it does not consume the built npm package. No source files are copied for the site.

## Installation and usage

```sh
npm install stylist-svelte svelte
```

```bash
npm install stylist-svelte
```

Svelte `^5.0.0` is the required peer dependency. `marked` `^17` is an optional
peer: install it only if you use `domain/component/organism/markdown-renderer`
(or `domain-file-preview`, which renders `.md` files with it). Import components by subpath —
the path is the component's SAMO address:

```svelte
<script lang="ts">
	import ThemeProvider from 'stylist-svelte/theme/component/atom/theme-provider/index.svelte';
	import Button from 'stylist-svelte/button/component/atom/button/index.svelte';
</script>

<ThemeProvider themeMode="light" themeScheme="minimal">
	<Button>Get started</Button>
</ThemeProvider>
```

Theme modes are `default` (system preference), `light` and `dark`; schemes are
`minimal`, `ocean`, `forest`, `sunset` and `weoracle`. `ThemeProvider` publishes
the theme through Svelte context and applies it as CSS variables (`--color-*`).

### What the package contains

The npm package ships the **public** modules only: runtime components, `.d.ts`
typings and theme tokens. Internal implementations that public components
depend on stay in the package even when their domain is absent from the root
export.

It excludes private modules (customer, network, management, global, business and its
children — travel, wbd, spanish, sakartvelo, farm — and geo), the sandbox
`server` domain, stories, tests, JSON metadata and the full workspace
entrypoint `src/lib/index.full.ts`. Version 2.0.0 removed the business domains
from the package; projects that import them must stay on 1.0.1 (see the
[changelog](CHANGELOG.md)).

A release publishes this same tarball twice: as `stylist-svelte` on npm and as
`@godmy/stylist-svelte` on GitHub Packages. Only the package name differs.
A full package with private modules is never published; it is built locally
with `node scripts/package-modules.mjs --full --out <dir>`.

## Architecture

### The SAMO address

```text
modules/<module>/<domain>/<cluster>/<joint>/<family>/index.ts
        └ owner ┘ └──────────── SAMO address ────────────┘
```

| Coordinate | Defines                                | Examples                                                               |
| ---------- | -------------------------------------- | ---------------------------------------------------------------------- |
| `domain`   | The subject area                       | `theme`, `button`, `chart`                                             |
| `cluster`  | The language form                      | `data`, `const`, `type`, `interface`, `class`, `function`, `component` |
| `joint`    | The logical role in the cluster        | `recipe`, `manager`, `transform`, `molecule`                           |
| `family`   | The concrete entity, refined by traits | `theme` → `theme-mode` → `theme-mode-toggle`                           |

The module is **ownership, not a fifth coordinate**: imports never mention it.

```ts
// physical file
modules / interaction / button / component / atom / button / index.svelte;
// workspace import
import Button from '$stylist/button/component/atom/button/index.svelte';
// package import
import Button from 'stylist-svelte/button/component/atom/button/index.svelte';
```

Dependencies flow one way: `data → const → type → interface → class → function → component`.
Inside `interface/`, the DSIAP pattern assembles `behavior` / `slot` / optional
`contract` into a `recipe`. Components follow Atomic Design as the joint of the
`component` cluster: `atom`, `molecule`, `organism`, `template`, `page`. Each
file exports exactly one entity. The full rules are in [AGENTS.md](AGENTS.md);
the sandbox landing and its **How it works** page explain them with examples.

### Modules

| Module        | Path                    | Visibility | Domains                                                                                                                                      |
| ------------- | ----------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| design-system | `modules/design-system` | public     | theme, typography, localization, svg, mathml, html, design-token, color                                                                      |
| layout        | `modules/layout`        | public     | layout, navigation, menu, hero, section, landing, container, header, accordion                                                               |
| interaction   | `modules/interaction`   | public     | animation, button, control, input, form, calendar, file, search, dialog                                                                      |
| information   | `modules/information`   | public     | list, tree, table, compare, breadcrumb, image, audio, video, notification, content, dashboard                                                |
| visualization | `modules/visualization` | public     | primitive, axis, legend, plot, chart, graph, diagram, map, timeline, matrix, mind-map, flow, set, indicator                                  |
| architecture  | `modules/architecture`  | public     | erd, database, dictionary, idef, workspace, canvas                                                                                           |
| sandbox       | `modules/sandbox`       | public¹    | domain, guide, samo, token, development, audit, server                                                                                       |
| multimedia    | `modules/multimedia`    | private    | footage, montage, monitor, effect, titling, grading, mixer, delivery, studio, camera, world, mesh, shader, hypercube, vitruvian, stylization |
| customer      | `modules/customer`      | private    | avatar, account, profile, rating, review, user (+ nested `auth`)                                                                             |
| network       | `modules/network`       | private    | message, chat, comment, social (+ nested `social-network`, `content-factory`, `blog`, `presentation`)                                        |
| management    | `modules/management`    | private    | management, marketing, portfolio, science                                                                                                    |
| global        | `modules/global`        | private    | commerce, product (+ nested `geo`)                                                                                                           |
| business      | `modules/business`      | private    | container for nested travel, wbd, spanish, sakartvelo, farm                                                                                  |
| prototype     | `modules/prototype`     | private    | container for nested scratch, motion, blender                                                                                                |

¹ `server` is never published, whichever module owns it.

Some domains are Git repositories of their own, registered in the owning
module's `.gitmodules`: `theme`, `svg`, `typography` and `mathml` in
design-system; `auth` in customer; `server` in sandbox; `geo` in global; `travel`, `wbd`, `spanish`,
`sakartvelo` and `farm` in business; `presentation` (repository stylist-svelte-presentation) in network; `scratch` in prototype; `webgl` in multimedia. Sandbox also embeds `tools` (repository
stylist-svelte-tools); its private domain root is `modules/sandbox/tools/src/lib`.
It is excluded from browser root exports and the public npm package.
`travel` and `sakartvelo` are also separate
private Yarn packages. See [modules/readme.md](modules/readme.md) for the
registry format (`path`, `domains`, `sourceRoot`, `domainRoot`, `private`).

### How imports resolve

`scripts/prepare-module-sources.mjs` exports `moduleAliases()`, which reads
`modules.json` and maps `$stylist/<domain>` and `stylist-svelte/<domain>` to the
owning module. Vite and SvelteKit use these aliases directly — no symlinks and
no copies. The umbrella `src/lib` holds **generated entrypoints only**:
`index.ts` (package filter) and `index.full.ts` (full workspace, excluded from
npm).

## Repository map

| Location                               | Responsibility                                         |
| -------------------------------------- | ------------------------------------------------------ |
| [modules/](modules/readme.md)          | Domain implementations in their owning repositories    |
| [modules.json](modules.json)           | Domain → owner registry, public/private visibility     |
| [src/lib/](src/lib/readme.md)          | Generated public and full workspace entrypoints        |
| `../stylist-svelte.online/src/routes/` | Site pages and API routes                              |
| [scripts/](scripts)                    | Module preparation, package assembly, gates and checks |
| [src/test/](src/test)                  | Theme integration tests and harnesses                  |
| `../stylist-svelte.online/static/`     | Site assets, logos and component previews              |
| [adr/](adr)                            | Architecture decision records (submodule)              |

## Local development

Use Node.js 24 (as in CI) and the Yarn version pinned in `package.json`
(`yarn@4.13.0`).

### Work on the library

```sh
git clone https://github.com/Godmy/stylist-svelte.git
cd stylist-svelte
git submodule update --init --recursive \
  modules/design-system modules/interaction modules/information \
  modules/visualization modules/architecture modules/sandbox
node scripts/prepare-module-sources.mjs --public   # validate physical domains
cp standalone/yarn.lock yarn.lock                  # only in a standalone clone
yarn install --immutable
npm ci --prefix modules/sandbox/tools              # generation tools
yarn build                                         # standalone npm library
```

Private modules and ADR use `update = none` in `.gitmodules`, so automatic
recursive checkout can prepare the public sandbox without requesting private
repositories. Developers with access can explicitly initialize them with
`git submodule update --init --recursive --checkout -- adr modules/business
modules/customer modules/management modules/global modules/prototype`, then
run `prepare-module-sources.mjs` without `--public`. The separate site runs on **5183**.

### Work on the shared site

Clone the parent `stylist` workspace with its submodules and run commands from its root:

```sh
yarn install
yarn dev          # sibling stylist-svelte.online, localhost:5183
yarn build:site   # adapter-node server
```

The site depends on `@stylist/source` through `workspace:*`. That private package
exports the physical source owners under `modules/`, including their stories.
The source plugin resolves logical imports and globs; no library build or source
mirror is required. Private modules are checked out explicitly and selected with
`STYLIST_MODULES`; they never enter the public npm library.

### Choose modules

One selection rule is shared by the aliases, `prepare-module-sources.mjs` and
the indexer (`stylist-indexation`): `all` (default), `public`, or a comma-separated list of
registry keys.

```sh
node scripts/prepare-module-sources.mjs --public
node scripts/prepare-module-sources.mjs --modules=design-system,interaction
node scripts/prepare-module-sources.mjs --exclude-modules=business
STYLIST_MODULES=public STYLIST_EXCLUDE_MODULES=management yarn --cwd .. dev
```

The shared site uses every module by default (`workspaceSandbox({ modules: 'all' })`);
set `STYLIST_MODULES=public` to check it with public modules only.

## Making changes

1. **Find the address.** Choose domain, cluster, joint and family; `modules.json`
   tells which module owns the domain.
2. **Write one entity per file** in the owning module, respecting the assembly
   direction. Never create copies or links under `src/lib`.
3. **Regenerate and check.** Barrels and the sandbox manifest are generated, and
   the tree-wide CLIs are run by the maintainer, not by agents. From a site root:

   | Command                 | Purpose                                          |
   | ----------------------- | ------------------------------------------------ |
   | `yarn stylist:index`    | Regenerate barrel `index.ts` files               |
   | `yarn stylist:manifest` | Regenerate the sandbox manifest (new components) |
   | `yarn stylist:errors`   | Unified TypeScript + Svelte error report         |

   Workspace generation commands launch `modules/sandbox/tools/scripts/` from
   the library root. Indexation reports go to `../.stylist/indexation/output/`,
   as configured in `stylist-indexation.config.json`; generated barrels and
   manifests stay in their source locations. Analysis is provided separately
   by `stylist-samo-analyze`.

4. **Commit up the nesting.** Commit in the repository that owns the file, then
   record its revision in the owning module, then in the umbrella:

   ```sh
   cd modules/design-system/theme && git commit …   # nested repository
   cd .. && git add theme && git commit …             # owner module
   cd ../.. && git add modules/design-system && git commit …   # umbrella
   ```

Library scripts: `yarn lint`, `yarn format`, `yarn check`, `yarn test:unit`,
`yarn test:package-source`, `yarn gate` (public boundary, generated files and
package closure; also the pre-push hook — `yarn hooks:install`). Package builds
and npm publication are maintainer operations; see the release runbook referenced
in the [changelog](CHANGELOG.md).

## Sandbox

`yarn dev` from the parent workspace starts the separate SvelteKit site. The floating menu switches between:

- **Landing** — the library and the SAMO methodology: address decoder, SOLID,
  assembly direction, nested methodologies, the morphological box, governance
  and practice;
- **Components** — the domain explorer with stories next to their source,
  markdown and JSON structure, with device viewport presets;
- **Diagnostics** — domain and file diagnostics;
- **How it works (`?`)** — the life of a change, extending a real component,
  the umbrella and its modules, local development, the platform, risks and adoption;
- **Settings** and the theme mode toggle.

The site [stylist-svelte.online](https://stylist-svelte.online) has its own Node server configuration in the sibling repository. The library neither builds nor deploys that server.

## Documentation

- [Documentation index](src/index.md)
- [Architecture](src/architecture.md)
- [Module ownership and checkout](modules/readme.md)
- [Release backlog](src/backlog.md)
- [Changelog](CHANGELOG.md)
- [Contribution rules](AGENTS.md) and [contributor guide](CONTRIBUTING.md)

## License

[MIT](LICENSE)
