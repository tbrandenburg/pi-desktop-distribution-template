import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron as electron } from "playwright";

const root = await mkdtemp(join(tmpdir(), "pi-distribution-smoke-"));
const workspace = join(root, "workspace");
const agent = join(root, "agent");
const data = join(root, "user-data");
const executablePath = resolve("release/win-unpacked/pi-desktop-distribution.exe");
let app;
try {
  await mkdir(workspace);
  const launch = async () => {
    app = await electron.launch({ executablePath, args: [workspace, "--user-data-dir=" + data],
      env: { ...process.env, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1" }, timeout: 45000 });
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
  // The bundled sample needs no external API call. Verify actual model discovery.
  const models = JSON.parse(await readFile(join(agent, "models.json"), "utf8"));
  if (models.providers?.["local-ollama"]?.apiKey === "ollama") {
    const model = models.providers["local-ollama"].models[0];
    await page.locator('[data-slot="model-selector-trigger"]').click();
    await page.locator('[data-slot="model-selector-item"]').filter({ hasText: "local-ollama/" + model.id }).waitFor({ timeout: 30000 });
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
