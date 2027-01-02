import type { UserConfig } from "vite";

const loopback = "127.0.0.1";

// Setting fs.deny replaces Vite's defaults. Preserve those protections as well as
// the local-only paths used by the archive. public/ is always public in Vite.
export const localVite = {
  server: {
    host: loopback,
    fs: {
      strict: true,
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        "*.env",
        "*.local",
        ".dev.vars*",
        "**/{.local,.wrangler}/**",
        "**/supabase/{.temp,.branches,snippets}/**",
        "**/supabase/config.toml",
        "**/{backup,backups,.backup,.backups}/**",
        "*.{backup,bak,dump,sql,sqlite,sqlite3,db,log,tgz}",
        "*.{dump,sql,tar}.gz",
      ],
    },
  },
  preview: { host: loopback },
} satisfies UserConfig;
