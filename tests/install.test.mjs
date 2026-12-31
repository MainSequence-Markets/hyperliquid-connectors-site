import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { build } from "vite";

test("the installed site can target a second organization without source edits", async () => {
  const sources = readdirSync("src", { recursive: true })
    .filter((name) => /\.(?:tsx?|json)$/.test(name))
    .map((name) => readFileSync("src/" + name, "utf8"))
    .join("\n");
  assert.doesNotMatch(
    sources,
    /\b[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}\b|\.main-sequence\.app/i,
  );
  const workflow = readFileSync(
    ".mainsequence/workflows/hyperliquid-connectors-site.yaml",
    "utf8",
  );
  assert.match(
    workflow,
    /VITE_HYPERLIQUID_API_RELEASE_UID:\s+resource_release:\s+repository: \S+\s+key: \S+/,
  );
  const old = [];
  for (let i = 0; i < 2; i++) {
    const uid = randomUUID();
    const host = "https://" + randomUUID() + ".example.org";
    const output = await build({
      logLevel: "error",
      envFile: false,
      define: {
        "import.meta.env.VITE_HYPERLIQUID_API_RELEASE_UID": JSON.stringify(uid),
        "import.meta.env.VITE_COMMAND_CENTER_ORIGINS": JSON.stringify(host),
      },
      build: { write: false },
    });
    const chunks = [output].flat().flatMap((bundle) => bundle.output);
    const js = chunks
      .filter((item) => item.type === "chunk")
      .map((item) => item.code)
      .join("\n");
    assert.ok(js.includes(uid) && js.includes(host));
    for (const prior of old) assert.ok(!js.includes(prior));
    old.push(uid, host);
  }
});
