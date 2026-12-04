# Pi Desktop Distribution Template

Build a customized [Pi Desktop](https://github.com/tbrandenburg/pi-desktop) distribution without forking or patching application code. One repository is one distribution.

## Layout

```text
extensions/            Native Pi extensions (develop here)
  example-provider.ts  Example provider via registerProvider
models.json            Native Pi provider/model configuration
settings.json          Native Pi defaults
branding/              Optional platform icons, in-app logo and CSS
electron-builder.yml   Distribution identity and packaging resources
tests/                 Packaged acceptance smoke test
.github/workflows/     Cross-platform build and release
```

Use **Use this template** to make a new distribution. Change the product name (including extraMetadata.productName), app ID and desktop name in electron-builder.yml to unique values. Leave the stable internal Windows/Linux executable name or update the smoke test with it. Edit native Pi configuration and add or remove extensions as needed. The example shows two alternative ways to register the same local Ollama model; keep whichever fits your distribution. The extension folder is for trusted self-contained native Pi extensions; external package dependencies are not automatically installed.

## Branding and authentication

Set the application identity in `electron-builder.yml`. Pi Desktop uses the packaged application name for the window title and visible header. Optional files in [branding/](branding/README.md) customize the logo, colors and layout at build time, without patching application code.

For providers that require a personal API key, users can open **File → Manage API keys…** or follow the contextual setup action if Pi reports missing credentials. Keys are saved in the active native Pi profile (local plaintext storage, not an encrypted vault). Existing Pi credentials, environment variables and providers without personal keys continue to work. No authentication extension or globally configured variable is required for supported single-key providers.

For an OpenAI-compatible gateway using a custom key header, use the same direct environment reference for the provider key and header:

```json
{
  "providers": {
    "enterprise-gateway": {
      "baseUrl": "https://gateway.example.com/v1",
      "api": "openai-completions",
      "apiKey": "$GATEWAY_API_KEY",
      "headers": {
        "x-api-key": "$GATEWAY_API_KEY"
      },
      "models": [{ "id": "example-chat" }]
    }
  }
}
```

This is an illustrative configuration, not a bundled provider. Pi Desktop binds the shared reference using native provider-scoped credentials when the user enters a key. Test actual gateway compatibility before publishing. Multi-field or OAuth setup may still require Pi CLI or native extensions.

## Develop

Develop extensions with the normal Pi extension workflow, in a dedicated writable Pi agent directory. Copy `models.json`, `settings.json` and `extensions/` there and set `PI_CODING_AGENT_DIR` before launching Pi or the original Pi Desktop. Restart after changes. Never use your source checkout as the live writable profile or commit generated credentials/sessions. For the sample, start Ollama and pull `qwen2.5:7b`; the dummy `ollama` key is not a secret.

## Build and release

Run **Actions → Build distribution → Run workflow** to get Windows x64 portable EXE, Linux x64 AppImage and macOS universal DMG/ZIP artifacts. Push your own version tag starting with `v` to build all three and create a draft release. Manually launch the final distributables and test actual provider authentication/inference before publishing. On pull requests, CI validates configuration, builds the unpacked application and runs smoke tests on all three platforms, but skips final distributable packaging and artifact upload. Manual runs and version tags also produce the final distributables; only tags create draft releases. CI launches the real unpacked app on each host and checks packaged identity, optional logo, access to the native API key dialog, seeded profile, sample provider discovery, restart preservation and explicit profile isolation. macOS smoke uses the native runner architecture before building the universal distributable. Packages are unsigned/unnotarized by default; arrange signing as appropriate.

## How it works

The workflow checks out a pinned upstream commit, copies native resources into a temporary `pi-profile/` directory and uses electron-builder configuration inheritance. Pi Desktop's optional bundled-resource convention seeds missing files from `resources/pi-profile/` into `<Electron userData>/pi-agent`. A unique product name gives each distribution a separate profile. No startup patch or distribution-specific runtime code is needed.

An explicit nonempty `PI_CODING_AGENT_DIR` bypasses bundled initialization entirely. Existing files are not overwritten. Updates seed missing files only; updating existing resources is a user/admin action. Never commit or embed API keys, auth.json or shared tokens. Configuration is not provider-policy enforcement or a sandbox. Extensions execute with OS permissions; review them.

The upstream pin targets the released [Pi Desktop v0.13.6](https://github.com/tbrandenburg/pi-desktop/releases/tag/v0.13.6), which includes native bundled-resource support, API key management, build-time branding and the dismissible startup security notice. The notice remains enabled for end users; only disposable CI profiles acknowledge it in advance. Update the immutable release commit in the workflow when needed. Review the inherited packaging configuration on upstream updates. Pi Desktop is MIT-licensed; preserve its license and the upstream UI notices, and review added extension/branding licenses.
