# Raw HTML

## Collapsed details must print expanded

A `<details>` element that stays closed prints as a bare summary line, silently
hiding its body. The renderer forces every one of them open.

<details>
<summary>Only needed on Node 18 — the <code>tsconfig.build.json</code> workaround</summary>

On Node **18**, the missing `extends` base plus `bundler` resolutionMode caused
all declaration files to be skipped. The workaround was a dedicated config:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "resolutionMode": "node" }
}
```

This is no longer needed on Node 20 and later.

</details>

<details>
<summary>A second collapsed block, containing a table</summary>

| Setting | Old | New |
|---|---|---|
| `resolutionMode` | `bundler` | `node` |
| `extends` | absent | `./tsconfig.json` |

</details>

## Inline HTML in prose

Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to abort. Water is H<sub>2</sub>O and the
area is r<sup>2</sup>. Some <b>bold</b>, <i>italic</i>, and <code>code</code>.

<div align="center">
This block is centred with a raw div.
</div>

## HTML line breaks inside table cells

Common in generated API and module documentation.

| Name | Type | Default |
|---|---|---|
| `cluster_config` | <pre>object({<br/>  name = string<br/>  version = string<br/>})</pre> | `null` |
| `tags` | `map(string)` | `{}` |
| `subnet_ids` | `list(string)`<br/>one per zone | `[]` |

## HTML-looking text inside code spans must stay text

This is a high-severity failure mode: a loose raw-HTML passthrough swallows the
rest of the document here.

Check the §8 schema snippet: each `('<table>', 'is_active')` should be present,
and `<div class="x">` must not open an element. Neither should `</article>`
close one.

## HTML comments are stripped

<!-- BEGIN_GENERATED -->
This paragraph sits between two sentinel comments and must survive.
<!-- END_GENERATED -->

## An HTML table

<table>
  <thead>
    <tr><th>Stage</th><th>Owner</th></tr>
  </thead>
  <tbody>
    <tr><td>Ingest</td><td>Platform</td></tr>
    <tr><td>Rendering</td><td>Maps</td></tr>
  </tbody>
</table>
