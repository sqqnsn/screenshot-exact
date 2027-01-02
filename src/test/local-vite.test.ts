import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createServer, resolveConfig } from "vite";
import { expect, it } from "vitest";
import { localVite } from "../../scripts/local-vite";

it("keeps private files off the loopback dev server while serving application files", async () => {
  const temp = resolve(tmpdir());
  const root = await mkdtemp(join(temp, "eye-vite-"));
  const options = { root, configFile: false, envDir: false, logLevel: "silent" } as const;
  const privateFiles = [
    ".env.local",
    ".local/the-eye-demo-account.md",
    ".local/cloudflare-browser-run.env",
    "supabase/.temp/start-secrets",
    "backups/archive.tar.gz",
    "archive.dump",
    ".dev.vars",
    ".wrangler/state/data.sqlite",
  ];
  try {
    for (const file of [...privateFiles, "src/app.txt"]) {
      const path = join(root, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, "fixture");
    }
    const defaults = await resolveConfig(options, "serve");
    const server = await createServer({
      ...options,
      ...localVite,
      server: { ...localVite.server, port: 0, watch: null },
      optimizeDeps: { noDiscovery: true },
    });
    try {
      expect(server.config.server.fs.deny).toEqual(expect.arrayContaining(defaults.server.fs.deny));
      expect(server.config.server.host).toBe("127.0.0.1");
      expect(server.config.preview.host).toBe("127.0.0.1");
      await server.listen();
      const origin = server.resolvedUrls!.local[0]!;
      const status = async (file: string) => {
        const response = await fetch(origin + file);
        await response.body?.cancel();
        return response.status;
      };
      expect(await status("src/app.txt")).toBe(200);
      for (const file of privateFiles) {
        expect(await status(file), file).toBe(403);
      }
      expect(await status(".local/the-eye-demo-account.md?raw")).toBe(403);
      const fsRoot = `@fs/${root.replaceAll("\\", "/")}`;
      expect([403, 404]).toContain(await status(`${fsRoot}/supabase/.temp/start-secrets`));
    } finally {
      await server.close();
    }
  } finally {
    if (dirname(root) === temp) await rm(root, { recursive: true, force: true });
  }
});
