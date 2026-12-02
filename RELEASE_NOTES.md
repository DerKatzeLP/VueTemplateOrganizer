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
