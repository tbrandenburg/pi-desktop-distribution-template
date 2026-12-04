# Optional build-time branding

- `icon.png`: Windows/Linux application icon (at least 512×512).
- `icon.icns`: macOS application icon.
- `logo.png`: optional in-app logo displayed next to the packaged application name.
- `styles.css`: optional local stylesheet compiled after the default Pi Desktop and assistant-ui styles. The included example is commented out.

Set both `productName` and `extraMetadata.productName` in `electron-builder.yml` to the same unique name. Omit optional files to keep upstream defaults. No runtime branding configuration, renderer source patch or extension is needed.

Supported desktop-owned selectors: `.pi-desktop-root`, `.pi-desktop-header`, `.pi-desktop-title`, `.pi-desktop-logo`, `.pi-desktop-sidebar`, `.pi-desktop-main`. Sidebar width defaults to 16rem and can be overridden with `--desktop-sidebar-width`. Use existing theme tokens in `:root` and `.dark`; upstream component internals are not a stable customization contract.

Review trusted CSS and image assets, preserve accessible controls and contrast, and test both appearance modes. See the [Pi Desktop branding contract](https://github.com/tbrandenburg/pi-desktop/blob/v0.13.5/docs/distributions.md#build-time-branding).
