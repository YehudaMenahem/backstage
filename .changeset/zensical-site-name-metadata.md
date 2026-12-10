---
'@backstage/plugin-techdocs-node': patch
'@backstage/plugin-techdocs-zensical-internal': patch
---

Zensical builds now include `site_name` and `site_description` in `techdocs_metadata.json` when configured in the mkdocs.yml file, fixing an issue where the TechDocs reader would show a permanent loading placeholder for the site title.
