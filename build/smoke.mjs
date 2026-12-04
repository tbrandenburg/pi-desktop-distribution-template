import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron as electron } from "playwright";

const config = JSON.parse(await readFile("distribution-profile/identity.json", "utf8"));
const release = resolve("release");
let executablePath;
if (process.platform === "darwin") {
  const dirs = (await readdir(release, { withFileTypes: true })).filter(d => d.isDirectory() && /^mac(?:-|$)/.test(d.name));
  assert.equal(dirs.length, 1, "Expected a single native unpacked macOS build");
  executablePath = join(release, dirs[0].name, config.productName + ".app", "Contents", "MacOS", config.productName);
} else {
  executablePath = join(release, process.platform === "win32" ? "win-unpacked" : "linux-unpacked",
    config.profileId + (process.platform === "win32" ? ".exe" : ""));
}
const root = await mkdtemp(join(tmpdir(), "pi-distribution-smoke-"));
const workspace = join(root, "workspace");
const agent = join(root, "agent");
const data = join(root, "user-data");
let app;
try {
  await mkdir(workspace);
  const launch = async () => {
    const env = Object.fromEntries(["PATH", "DISPLAY", "XAUTHORITY", "LANG", "LC_ALL", "LD_LIBRARY_PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA"].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    app = await electron.launch({ executablePath, args: [workspace, "--user-data-dir=" + data],
      chromiumSandbox: process.platform !== "linux",
      env: { ...env, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1" }, timeout: 45000 });
    const page = await app.firstWindow({ timeout: 45000 });
    await page.getByRole("textbox", { name: "Message input" }).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => typeof window.require + ":" + typeof window.process), "undefined:undefined");
    return page;
  };
  const page = await launch();
  for (const name of ["models.json", "settings.json"]) {
    const expected = JSON.parse(await readFile(join("distribution-profile", name), "utf8"));
    assert.deepEqual(JSON.parse(await readFile(join(agent, name), "utf8")), expected);
  }
  const models = JSON.parse(await readFile(join(agent, "models.json"), "utf8"));
  const expectedModels = [];
  if (models.providers?.["local-ollama"]?.apiKey === "ollama") {
    expectedModels.push("local-ollama/" + models.providers["local-ollama"].models[0].id);
  }
  const example = await readFile("distribution-profile/extensions/example-provider.ts", "utf8").catch(e => {
    if (e.code === "ENOENT") return null;
    throw e;
  });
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
  await app.close(); app = undefined;
  const userSettings = JSON.parse(await readFile(join(agent, "settings.json"), "utf8"));
  userSettings.defaultThinkingLevel = "low";
  await writeFile(join(agent, "settings.json"), JSON.stringify(userSettings));
  await launch();
  assert.deepEqual(JSON.parse(await readFile(join(agent, "settings.json"), "utf8")), userSettings);
  console.log("DISTRIBUTION_SMOKE_OK");
} finally {
  try { await app?.close(); } finally { await rm(root, { recursive: true, force: true }); }
}
