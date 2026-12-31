# modules - source ownership

`../modules.json` maps logical domain imports to physical repository owners. All checkouts preserve separate Git histories.

| Owner                  | Physical path                   | Domains                                                                                                                                                                  |
| ---------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| design-system          | `modules/design-system`         | theme, typography, localization, svg, mathml, html, design-token, color                                                                                                  |
| layout                 | `modules/layout`                | layout, navigation, menu, hero, section, landing, container, header, accordion                                                                                           |
| interaction            | `modules/interaction`           | animation, button, control, input, form, calendar, file, search, dialog                                                                                                  |
| information            | `modules/information`           | list, tree, table, compare, breadcrumb, image, audio, video, notification, content, dashboard                                                                            |
| business (private)     | `modules/business`              | Nested repository container                                                                                                                                              |
| multimedia (private)   | `modules/multimedia`            | footage, montage, monitor, effect, titling, grading, mixer, delivery, studio, camera, world, mesh, shader, hypercube, vitruvian, stylization                             |
| customer (private)     | `modules/customer`              | avatar, account, profile, rating, review, user (+ nested auth)                                                                                                           |
| auth (private)         | `modules/customer/auth`         | auth                                                                                                                                                                     |
| visualization          | `modules/visualization`         | primitive, axis, legend, plot, chart, graph, diagram, map, timeline, matrix, mind-map, flow, set, indicator                                                              |
| architecture           | `modules/architecture`          | erd, database, dictionary, idef, workspace, canvas                                                                                                                       |
| science                | `modules/science`               | chemistry, marketing, brand-management, copywriting, storytelling, content-management, sales-funnels, media-planning, semiotics, visual-design, ux, education, analytics |
| sandbox                | `modules/sandbox`               | domain, guide, samo, token, server, development, audit                                                                                                                   |
| tools (private)        | `modules/sandbox/tools/src/lib` | tools                                                                                                                                                                    |
| travel (private)       | `modules/business/travel`       | booking, travel-commerce, travel-admin                                                                                                                                   |
| sakartvelo (private)   | `modules/business/sakartvelo`   | tea-commerce                                                                                                                                                             |
| geo (private)          | `modules/global/geo`            | geo                                                                                                                                                                      |
| wbd (private)          | `modules/business/wbd`          | wbd                                                                                                                                                                      |
| spanish (private)      | `modules/business/spanish`      | spanish                                                                                                                                                                  |
| farm (private)         | `modules/business/farm`         | farm                                                                                                                                                                     |
| yoga (private)         | `modules/business/yoga`         | yoga                                                                                                                                                                     |
| management (private)   | `modules/management`            | management, portfolio                                                                                                                                                    |
| global (private)       | `modules/global`                | commerce, product                                                                                                                                                        |
| prototype (private)    | `modules/prototype`             | Nested repository container                                                                                                                                              |
| network (private)      | `modules/network`               | message, chat, comment, social (+ nested social-network, content-factory, blog, presentation)                                                                            |
| presentation (private) | `modules/network/presentation`  | presentation                                                                                                                                                             |
| scratch (private)      | `modules/prototype/scratch`     | scratch                                                                                                                                                                  |

Business groups nested Git submodules `wbd`, `travel`, `booking`, `admin`, `spanish`, `sakartvelo`, `farm`, and `yoga`; global groups the nested `geo` submodule alongside its direct `commerce` and `product` domains. Prototype groups the nested `scratch` submodule and network the nested `presentation` submodule (repository stylist-svelte-presentation); all of them are private. Their registrations are in the owning business/global/prototype/network `.gitmodules`, not the umbrella `.gitmodules`.

Nested repositories retain their own registry keys. Module selection uses these keys, for example `travel` or `geo`; the `business` container has no direct domains.

Customer owns avatar/account/profile/rating/review/comment/message/chat/user/social and embeds the `auth` repository
(`stylist-svelte-auth`), registered in customer's `.gitmodules`. Auth has its
own registry key with `domainRoot: true` and remains private in module selection.
Management owns management/portfolio. These and global remain private, as do all business children.
Science (repository stylist-svelte-science) is public and groups chemistry, marketing and the framework domains (brand-management, copywriting, storytelling, content-management, sales-funnels, media-planning, semiotics, visual-design, ux, education, analytics); it took over the former private `management/science` (renamed `chemistry`) and `management/marketing`.

Grouped domains are direct children of their owner (`sourceRoot: "."`). Single-domain repositories use `domainRoot: true`. The existing domain/cluster/joint/family structure and logical `$stylist/<domain>` imports are unchanged.

Travel and sakartvelo remain separate private packages at `modules/business/travel` and `modules/business/sakartvelo`. Site portal dependencies resolve these physical paths. Refresh the consuming site's Yarn installation after path changes.

Design-system embeds theme/svg/typography/mathml, and sandbox embeds server and tools (repository stylist-svelte-tools). The tools domain root is the nested repository's `src/lib`, registered separately with `domainRoot: true` and `private: true`. It is excluded from browser root exports and the public npm package. Edit files and run Git operations inside the physical owning repository. An umbrella commit records owner revisions; owner commits record nested submodule revisions.

Preparation validates physical paths without creating source projections. Public module selection excludes private domains, server is never published, and generated roots/manifests come from the existing Stylist tooling. Source mirrors omit Git metadata. Packaging uses an ignored staging directory.
