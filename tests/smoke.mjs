import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, realpath, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { _electron as electron } from "playwright";

const release = resolve("release");
let executablePath;
if (process.platform === "darwin") {
  const dirs = (await readdir(release, { withFileTypes: true })).filter(d => d.isDirectory() && /^mac(?:-|$)/.test(d.name));
  assert.equal(dirs.length, 1, "Expected a single native unpacked macOS build");
  const dir = join(release, dirs[0].name);
  const apps = (await readdir(dir)).filter(name => name.endsWith(".app"));
  assert.equal(apps.length, 1);
  executablePath = join(dir, apps[0], "Contents", "MacOS", basename(apps[0], ".app"));
} else {
  executablePath = join(release, process.platform === "win32" ? "win-unpacked" : "linux-unpacked",
    "pi-desktop-distribution" + (process.platform === "win32" ? ".exe" : ""));
}
const root = await mkdtemp(join(tmpdir(), "pi-distribution-smoke-"));
const workspace = join(root, "workspace");
const data = join(root, "user-data");
const agent = join(data, "pi-agent");
let app;
const readOptional = async path => {
  try { return await readFile(path, "utf8"); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
};
try {
  const home = join(root, "home");
  const appData = join(root, "app-data");
  await Promise.all([workspace, data, home, appData].map(path => mkdir(path)));
  // Match upstream packaged acceptance: acknowledge the native security notice
  // only in disposable CI profiles. Never seed this preference in a distribution.
  await writeFile(join(data, "preferences.json"), JSON.stringify({ dismissSecurityNotice: true }));
  const launch = async (userData, override) => {
    const env = Object.fromEntries(["PATH", "DISPLAY", "XAUTHORITY", "LANG", "LC_ALL", "LD_LIBRARY_PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP"].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    Object.assign(env, { HOME: home, USERPROFILE: home, APPDATA: appData, LOCALAPPDATA: appData, XDG_CONFIG_HOME: appData, PI_OFFLINE: "1" });
    if (override) env.PI_CODING_AGENT_DIR = override;
    app = await electron.launch({ executablePath, args: [workspace, "--user-data-dir=" + userData],
      chromiumSandbox: process.platform !== "linux", env, timeout: 45000 });
    const page = await app.firstWindow({ timeout: 45000 });
    await page.getByRole("textbox", { name: "Message input" }).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => typeof window.require + ":" + typeof window.process), "undefined:undefined");
    const actual = await app.evaluate(({ app }) => ({
      userData: app.getPath("userData"), agent: process.env.PI_CODING_AGENT_DIR, name: app.getName(),
    }));
    assert.equal(await realpath(actual.userData), await realpath(userData));
    assert.equal(await realpath(actual.agent), await realpath(override ?? join(userData, "pi-agent")));
    await page.waitForFunction(name => document.title === name && document.querySelector(".pi-desktop-title")?.textContent === name, actual.name);
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()), actual.name);
    const logo = await stat("src/renderer/branding/logo.png").then(info => info.isFile(), error => { if (error.code === "ENOENT") return false; throw error; });
    if (logo) await page.waitForFunction(() => document.querySelector(".pi-desktop-logo")?.naturalWidth > 0);
    else assert.equal(await page.locator(".pi-desktop-logo").count(), 0);
    return page;
  };
  const page = await launch(data);
  const resources = await app.evaluate(() => process.resourcesPath);
  assert.equal(await readFile(join(resources, "licenses", "assistant-ui-LICENSE"), "utf8"),
    await readFile("src/renderer/upstream/LICENSE", "utf8"), "Inherited assistant-ui license must be packaged");
  const defaults = {};
  for (const name of ["models.json", "settings.json"]) {
    const expected = await readOptional(join("pi-profile", name));
    if (expected !== null) {
      defaults[name] = JSON.parse(expected);
      assert.deepEqual(JSON.parse(await readFile(join(agent, name), "utf8")), defaults[name]);
    }
  }
  const expectedModels = [];
  if (defaults["models.json"]?.providers?.["local-ollama"]?.apiKey === "ollama") {
    expectedModels.push("local-ollama/" + defaults["models.json"].providers["local-ollama"].models[0].id);
  }
  const example = await readOptional("pi-profile/extensions/example-provider.ts");
  if (example !== null) {
    assert.equal(await readFile(join(agent, "extensions/example-provider.ts"), "utf8"), example);
    expectedModels.push("local-ollama-extension/qwen2.5:7b");
  }
  if (expectedModels.length) {
    await page.locator('[data-slot="model-selector-trigger"]').click();
    for (const model of expectedModels) {
      await page.locator('[data-slot="model-selector-item"]').filter({ hasText: model }).waitFor({ timeout: 30000 });
    }
  }
  // Reuse the native menu/dialog, without real credentials or inference.
  if (expectedModels.length) await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("button", { name: "Manage API keys", exact: true }).count(), 0);
  await app.evaluate(({ Menu, BrowserWindow }) => {
    const file = Menu.getApplicationMenu().items.find(item => item.label === "File");
    const action = file.submenu.items.find(item => item.label === "Manage API keys…");
    action.click(action, BrowserWindow.getFocusedWindow(), {});
  });
  const authDialog = page.getByRole("dialog", { name: "Manage API keys" });
  await authDialog.getByLabel("Provider", { exact: true }).waitFor();
  await authDialog.getByRole("button", { name: "Close", exact: true }).click();
  await app.close(); app = undefined;
  const settings = { ...(defaults["settings.json"] ?? {}), defaultThinkingLevel: "low" };
  await writeFile(join(agent, "settings.json"), JSON.stringify(settings));
  if (example !== null) await writeFile(join(agent, "extensions/example-provider.ts"), example + "\n// user edit\n");
  await launch(data);
  assert.deepEqual(JSON.parse(await readFile(join(agent, "settings.json"), "utf8")), settings);
  if (example !== null) assert.equal(await readFile(join(agent, "extensions/example-provider.ts"), "utf8"), example + "\n// user edit\n");
  await app.close(); app = undefined;

  // A deliberately selected external profile must not receive bundled files.
  const override = join(root, "explicit-agent");
  const otherData = join(root, "other-user-data");
  await Promise.all([override, otherData].map(path => mkdir(path)));
  await writeFile(join(otherData, "preferences.json"), JSON.stringify({ dismissSecurityNotice: true }));
  await writeFile(join(override, "models.json"), '{"providers":{}}');
  await writeFile(join(override, "settings.json"), '{"defaultThinkingLevel":"off"}');
  await launch(otherData, override);
  assert.deepEqual(JSON.parse(await readFile(join(override, "models.json"), "utf8")), { providers: {} });
  assert.deepEqual(JSON.parse(await readFile(join(override, "settings.json"), "utf8")), { defaultThinkingLevel: "off" });
  assert.equal(await readOptional(join(override, "extensions/example-provider.ts")), null);
  await assert.rejects(stat(join(otherData, "pi-agent")), { code: "ENOENT" });
  console.log("DISTRIBUTION_SMOKE_OK");
} finally {
  try { await app?.close(); } finally { await rm(root, { recursive: true, force: true }); }
}
