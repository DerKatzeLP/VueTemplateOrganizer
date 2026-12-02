# VueTemplateOrganizer v1.3.3

## 🐛 Fixes

- **Keep self-closing components self-closing.** Tags such as `<Card :loadingState="loading" />` no longer expand to
  opening and closing tag pairs when attributes are sorted.
- **Preserve explicitly empty attribute values.** `title=""` no longer becomes bare `title`. Attributes that were
  already bare, such as `disabled` and `v-else`, stay bare.

## 📦 Upgrade

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.3.3
```
