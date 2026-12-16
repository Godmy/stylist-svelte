# Story migration report: architecture / idef

|           | Families | Legacy before | No story before | Contract only | Contract + render | Legacy left | No story left | Recipe in component, state and story | New recipes | Token options |
| --------- | -------: | ------------: | --------------: | ------------: | ----------------: | ----------: | ------------: | -----------------------------------: | ----------: | ------------: |
| idef |        7 |             7 |               0 |             1 |                 6 |           0 |             0 |                                    7 |           0 |             0 |

| Family                     | Before | After             | Recipe                   | State uses recipe | Controls | Presets | Token options | Layout |
| -------------------------- | ------ | ----------------- | ------------------------ | ----------------- | -------: | ------: | ------------- | ------ |
| `atom/idef-connector`     | legacy | contract + render | `RecipeIdefConnector`   | yes               |        3 |       1 | —             | padded |
| `atom/idef-function-box`  | legacy | contract + render | `RecipeIdefFunctionBox` | yes               |        2 |       0 | —             | padded |
| `atom/idef-port-label`    | legacy | contract + render | `RecipeIdefPortLabel`   | yes               |        2 |       0 | —             | padded |
| `molecule/idef-black-box` | legacy | contract + render | `RecipeIdefBlackBox`    | yes               |        2 |       0 | —             | padded |
| `molecule/idef-inputs`    | legacy | contract + render | `RecipeIdefIo`          | yes               |        0 |       0 | —             | padded |
| `molecule/idef-outputs`   | legacy | contract + render | `RecipeIdefIo`          | yes               |        0 |       0 | —             | padded |
| `organism/idef-diagram`   | legacy | contract          | `RecipeIdefDiagram`     | yes               |        2 |       0 | —             | padded |

## Custom renders

- `atom/idef-connector`: the connector is an SVG fragment that needs an svg parent.
- `atom/idef-function-box`: the function box is an SVG fragment that needs an svg parent.
- `atom/idef-port-label`: the label is an SVG text element that needs an svg parent.
- `molecule/idef-black-box`: the black box is an SVG group that needs an svg parent.
- `molecule/idef-inputs`: the connectors are an SVG group drawn against a box outline.
- `molecule/idef-outputs`: the connectors are an SVG group drawn against a box outline.

[architecture](README.md) · [All modules](../README.md)
