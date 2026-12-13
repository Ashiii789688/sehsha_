// Builds the production version for a plain Node server and runs it on this computer.
// Usage: npm run start:local   (then open http://localhost:3000)
import { spawnSync } from "node:child_process";

const env = { ...process.env, NITRO_PRESET: "node-server" };

for (const command of ["npm run build", "node .output/server/index.mjs"]) {
  const { status } = spawnSync(command, { stdio: "inherit", shell: true, env });
  if (status) process.exit(status);
}
