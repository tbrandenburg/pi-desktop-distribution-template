# Pi Desktop Distribution Template

A lightweight starting point for customized [Pi Desktop](https://github.com/tbrandenburg/pi-desktop) distributions with preconfigured model providers, native Pi extensions and optional branding.

## Design

- Use a pinned upstream Pi Desktop release; do not fork or duplicate its application code.
- Configure providers through native Pi profiles (`models.json`, `settings.json`) and use native Pi extensions only when needed.
- Keep distribution-specific resources and packaging in the derived repository.
- Never embed credentials or shared API keys in distributed executables.

## Status

Repository scaffold only. A packaging workflow and example distribution still need to be implemented and verified against an actual packaged application before use.
