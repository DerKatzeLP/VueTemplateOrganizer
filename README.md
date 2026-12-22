# VueTemplateOrganizer

[![npm](https://img.shields.io/npm/v/@derkatzelp/vuetemplateorganizer)](https://www.npmjs.com/package/@derkatzelp/vuetemplateorganizer)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Keep Vue templates consistent: VueTemplateOrganizer sorts the **attributes on each element** inside a Vue Single File
Component (SFC) according to a configurable order. It scans the target folder recursively and writes only files whose
template output changed. Vue files without a template are skipped without reporting an error.

## 🚀 Quick start

**Requires Node.js 20.19 or newer.** Install the tool as a development dependency and run it from your project root:

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer
npx tmp-organizer
```

To run it without adding a dependency, pass an absolute project path:

```bash
npx --package @derkatzelp/vuetemplateorganizer tmp-organizer --root /path/to/project
```

`--root` is both the scan directory and the location where the tool looks for project configuration. It overrides
`vueFolderPath`. Use an absolute path because the CLI changes its working directory before resolving relative paths. The
current CLI does not support paths containing spaces; prefer a local installation over a global one.

> The organizer edits files in place and can change template formatting as well as attribute order. Run it on a clean
> working tree so you can review the diff.

## ⚙️ Configuration

Add either or both of the following files to your project root. With `--root`, put them in the directory you pass.
Missing files fall back individually to the package's bundled `config.json` and [`sorting.json`](sorting.json) when
using the CLI.

### `config.tmporg.json`

```json
{
  "showLogFiles": true,
  "showLogFolders": false,
  "sortVueFiles": true,
  "vueFolderPath": "/src"
}
```

| Option           | Bundled value | Description                                                                                                                                                                  |
|------------------|---------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `showLogFiles`   | `true`        | Log each file actually rewritten.                                                                                                                                            |
| `showLogFolders` | `false`       | Log each processed folder.                                                                                                                                                   |
| `sortVueFiles`   | `true`        | Sort template attributes. When `false`, no files are rewritten.                                                                                                              |
| `vueFolderPath`  | `"/"`         | Folder to scan, expressed as a suffix of the project root. Use `"/src"` for the project's `src` directory or `"/"` for the whole project. Ignored when `--root` is supplied. |

### `sorting.tmporg.json`

List attribute names from highest to lowest priority:

```json
["v-if", ":id", "@click", "id", "class", "type"]
```

Names are matched exactly. Unlisted attributes follow the listed ones and retain their relative order. Entries such as
`aria-*` and `@*` are **not** wildcard patterns.

## ✨ Before and after

With the order above, `v-if` comes first, followed by `@click` and `class`:

**Before**

```vue
<template>
  <button class="primary" @click="save" v-if="canSave">Save</button>
</template>
```

**After**

```vue
<template>
  <button v-if="canSave" @click="save" class="primary">Save</button>
</template>
```

## 📌 Current limitations

- Attributes on the top-level `<template>` tag are preserved. Only inline HTML templates are sorted; external
  templates (`src`) and non-HTML template languages such as Pug are skipped.
- Self-closing component tags stay self-closing. Serialization can still normalize formatting, such as spacing
  around attributes. The organizer only replaces the content between the template tags.
- Explicitly empty values such as `alt=""` or `title=""` stay empty on both native elements and Vue components.
  Bare attributes such as `disabled` or `v-else` stay bare.
- If a file or directory cannot be processed, the organizer reports the error and continues where possible. The run
  exits with code `1`; changes already written to other files are not rolled back.

## 🤝 Contributing

Report bugs or suggest improvements in [GitHub Issues](https://github.com/DerKatzeLP/VueTemplateOrganizer/issues). The
organizer uses [`@vue/compiler-sfc`](https://www.npmjs.com/package/@vue/compiler-sfc) to locate the template block,
[htmlparser2](https://github.com/fb55/htmlparser2) to parse its contents, and
[dom-serializer](https://github.com/cheeriojs/dom-serializer) to render them.

Licensed under the [MIT License](LICENSE).
