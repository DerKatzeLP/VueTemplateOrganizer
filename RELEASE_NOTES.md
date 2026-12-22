# VueTemplateOrganizer v1.4.1

## 🐛 Fixes

- Sort inline HTML templates even when their opening `<template>` tag has attributes. The Vue SFC parser keeps
  nested templates and template-like text in other blocks from being mistaken for the outer block boundary.
- Leave external templates and non-HTML template languages such as Pug untouched.

## 📦 Upgrade

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.4.1
```

# VueTemplateOrganizer v1.4.0

## ✨ Improvements

- **Standardized formatting.** Source code, tests, and documentation now follow a consistent style.
- **Updated package metadata.** The package and lockfile now use version `1.4.0`.

## 📦 Upgrade

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.4.0
```

# VueTemplateOrganizer v1.3.3

## 🐛 Fixes

- **Keep self-closing components self-closing.** Tags such as `<Card :loadingState="loading" />` no longer expand to
  opening and closing tag pairs when attributes are sorted.
- **Preserve explicitly empty attribute values.** Empty values such as `alt=""` on an image, `data-label=""` on an
  SVG element, or `title=""` on a Vue component retain their `=""`. Bare attributes such as `disabled` and `v-else`
  stay bare.

## 📦 Upgrade

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.3.3
```
