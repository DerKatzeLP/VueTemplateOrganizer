# VueTemplateOrganizer v1.3.1

VueTemplateOrganizer now skips rewriting files whose template output hasn't changed. Repeat runs are faster, and file
modification times stay intact when there's nothing to update.

## What's changed

- **Faster directory scans:** Directory entries provide file types directly, avoiding a separate filesystem lookup for
  each regular entry.
- **Faster attribute sorting:** Attribute priorities are indexed once per run. The configured attribute order has not
  changed.
- **More accurate logging:** With `showLogFiles` enabled, only files that were actually rewritten are logged.
- **Clearer documentation:** The README now includes a quick start, a before-and-after example, and clearer guidance on
  `--root`, `vueFolderPath`, and exact attribute matching.

In a local benchmark with 400 already sorted Vue files and 1,400 other files, the median runtime fell from **897 ms to
376 ms** over five runs per version compared with v1.3.0. Results depend on the directory structure and how many files
need rewriting.

## Upgrading from npm v1.2.2

This release includes updates to `htmlparser2` (12.0.0) and `dom-serializer` (3.1.1). **Node.js 20.19 or newer is
required.**

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.3.1
```
