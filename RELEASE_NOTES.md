# VueTemplateOrganizer v1.3.2

## 🐛 Fixes

- **Preserve attributes without values.** Vue templates with attributes such as `disabled` or `v-else` are now
  sorted without removing those attributes or failing with `vueFileName is not defined`.
- **Report processing failures correctly.** If a file or directory cannot be processed, the organizer continues where
  possible and exits with code `1` instead of reporting success. Changes already written are kept.

## 📦 Upgrade

```bash
npm install --save-dev @derkatzelp/vuetemplateorganizer@1.3.2
```
