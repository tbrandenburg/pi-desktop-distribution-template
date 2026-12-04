# Pi Desktop Distribution Template

Build your own Pi Desktop distribution from a pinned [Pi Desktop](https://github.com/tbrandenburg/pi-desktop) release. No application fork or duplicated renderer.

## Layout

```text
extensions/            Native Pi extensions (develop here)
  example-provider.ts  Example provider via registerProvider
models.json            Native Pi provider/model configuration
settings.json          Native Pi defaults
branding/              Optional icon.png and icon.icns
distribution.json      Product name, app ID, profile ID
build/                 Small packaging/first-run/smoke-test glue
.github/workflows/     Cross-platform build and release
```

One repository is one distribution. Use **Use this template** to make a new distribution. Change the product identity, edit the native Pi configuration, and add or remove extensions as needed. No separate plugin SDK, flavor framework or app code. The example shows two alternative ways to register the same local Ollama model (configuration and extension); keep whichever fits your distribution. The extension folder is for trusted self-contained native Pi extensions; external package dependencies are not automatically installed.

## Develop

Develop extensions with the normal Pi extension workflow, in a dedicated writable Pi agent directory. Copy `models.json`, `settings.json` and `extensions/` there and set `PI_CODING_AGENT_DIR` before launching Pi or the original Pi Desktop. Restart after changes. Never use your source checkout as the live writable profile or commit generated credentials/sessions. For the sample, start Ollama and pull `qwen2.5:7b`; the dummy `ollama` key is not a secret.

## Build and release

Run **Actions → Build distribution → Run workflow** to get Windows x64 portable EXE, Linux x64 AppImage and macOS universal DMG/ZIP artifacts. Push your own version tag starting with `v` to build all three and create a draft release. Manually launch the final distributables and test actual provider authentication/inference before publishing. CI launches the real unpacked app on each host and checks profile initialization, sample provider discovery and preservation across restart. macOS smoke uses the native runner architecture before building the universal distributable. Packages are unsigned/unnotarized by default; arrange signing as appropriate.

## Why build glue?

The app bundle is read-only at runtime, but Pi needs a writable agent directory for settings, credentials and sessions. The build workflow checks out the released upstream v0.13.2 commit and applies a small startup import and packaging overlay only in the disposable checkout. At launch the bootstrap copies missing native resources into a dedicated profile under the platform's Electron appData directory (Windows AppData, Linux config directory, macOS Application Support), in `<profileId>/pi-agent`. An explicit `PI_CODING_AGENT_DIR` overrides it. Use a separate profile.

Existing files are not overwritten. Updates seed missing files only; updating existing resources is a user/admin action. Never commit or embed API keys, auth.json or shared tokens. Configuration is not provider-policy enforcement or a sandbox. Extensions execute with OS permissions; review them.

Update the immutable upstream commit in the workflow when needed; review the small overlay if startup or packaging changes. Pi Desktop is MIT-licensed; preserve its license and the upstream UI notices, and review added extension/branding licenses.
