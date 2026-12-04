# Pi Desktop Distribution Template

Build a customized Windows portable executable from a pinned, unmodified upstream [Pi Desktop](https://github.com/tbrandenburg/pi-desktop) release. No application fork or copied renderer.

## Quick start

1. Use **Use this template** to create your own repository.
2. Edit `distribution.json` (unique product name, app ID and profile ID) and `profile/models.json` / `profile/settings.json`.
3. Run **Actions → Windows distribution → Run workflow** and download the Windows portable artifact.
4. For a release, push your own version tag starting with `v`. The workflow builds and creates a draft GitHub release containing the EXE; manually smoke-test the portable executable before publishing the draft.

The included example uses Ollama on `http://127.0.0.1:11434/v1`. Install/start Ollama and pull `qwen2.5:7b` to actually chat; the dummy `ollama` key is not a secret. The build does not require Ollama or make inference requests.

## Customization

- **Provider:** use Pi's native [models.json configuration](https://docs.pi.dev/latest/models) for OpenAI-compatible endpoints and supported protocols.
- **Defaults:** edit `profile/settings.json`.
- **Native extension:** add trusted, self-contained Pi extension files to `profile/extensions/`. Extensions execute with the user's OS permissions; review them before distributing. External extension package dependencies are not automatically installed by this template.
- **Branding:** optionally add `branding/icon.png` (Windows icon). Product name and artifact name come from the distribution identity; the stock app's internal UI remains Pi Desktop.
- **Authentication:** never commit credentials, bundle auth.json or embed API keys. For authenticated endpoints use a Pi-supported environment reference or a native provider extension, and provision user credentials separately. Configuration is not an enforcement mechanism.

## How it works

The workflow checks out the released upstream v0.13.2 commit, installs its locked dependencies and applies a small distribution-only startup import plus Electron packaging overlay in the disposable checkout. Upstream source and repository are not changed. The bootstrap copies missing models, settings and extension resources into a writable profile at `%APPDATA%/<profileId>/pi-agent` before Pi initializes; an explicit `PI_CODING_AGENT_DIR` overrides that path. Use a dedicated profile, not your personal Pi profile.

Existing files are never overwritten. Bundled updates seed missing files only; updating an existing profile is an explicit administrator/user operation. Choose a unique profile ID per distribution. The template is not an enterprise policy or sandbox.

## Verification and releases

CI checks types, audits production dependencies, builds, launches the real unpacked Windows application and verifies profile seeding, sample model discovery and preservation across restart. It then builds the portable EXE. The outer portable launcher is not exercised by this automated test; manually launch it and test real provider authentication/inference before publishing. Custom authenticated providers and extensions need their own acceptance checks. Builds are unsigned by default; organizations should arrange Windows code signing as appropriate.

Update the immutable upstream commit in the workflow deliberately and review the small overlay if upstream startup or packaging changes. No separate agent/runtime, authentication store or UI implementation.

## License

Pi Desktop is MIT-licensed. Its license and upstream UI notices are preserved in distributions; review the licenses of added extensions and branding.
