---
'@backstage/core-components': patch
---

Fixed an issue where text selected in the `LogViewer` was lost whenever the surrounding page re-rendered, for example while a log was still being streamed.
