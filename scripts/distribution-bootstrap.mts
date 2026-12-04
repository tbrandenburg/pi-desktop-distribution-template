// Build-time distribution overlay; runs before Pi imports are evaluated.
import { app } from "electron";
import { constants, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const bundled = join(process.resourcesPath, "distribution-profile");
const identity = JSON.parse(readFileSync(join(bundled, "identity.json"), "utf8")) as { profileId: string };
const agentDir = resolve(process.env.PI_CODING_AGENT_DIR || join(app.getPath("appData"), identity.profileId, "pi-agent"));
mkdirSync(agentDir, { recursive: true });
process.env.PI_CODING_AGENT_DIR = agentDir;
for (const name of ["models.json", "settings.json"]) {
  try { copyFileSync(join(bundled, name), join(agentDir, name), constants.COPYFILE_EXCL); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
}
const extensions = join(bundled, "extensions");
if (existsSync(extensions)) cpSync(extensions, join(agentDir, "extensions"), { recursive: true, force: false, errorOnExist: false });
