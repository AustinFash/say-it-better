import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import wrangler from './wrangler.json' with { type: 'json' };

// The hosted build: the same app, with its own sign-in, storage and mic. Addresses come from wrangler.json.
const url = process.env.SUPABASE_URL || wrangler.vars.SUPABASE_URL;
const key = process.env.SUPABASE_KEY || wrangler.vars.SUPABASE_KEY;
if (!url || !key) throw new Error('Add SUPABASE_URL and SUPABASE_KEY to wrangler.json first. See docs/hosting.md.');
if (key.startsWith('sb_secret_')) throw new Error('That is the secret Supabase key. Use the publishable one, which starts with sb_publishable_.');

const headers = `/*
  Content-Security-Policy: default-src 'self'; connect-src 'self' ${new URL(url).origin}; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
`;

export default defineConfig({
  root: 'hosted',
  plugins: [react(), {
    name: 'security-headers',
    generateBundle() { this.emitFile({ type: 'asset', fileName: '_headers', source: headers }); },
  }],
  define: { __SUPABASE_URL__: JSON.stringify(url), __SUPABASE_KEY__: JSON.stringify(key) },
  build: { outDir: '../dist-hosted', emptyOutDir: true },
});
