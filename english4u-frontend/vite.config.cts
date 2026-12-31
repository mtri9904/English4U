import type { UserConfig } from 'vite' with { 'resolution-mode': 'import' };
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import react from '@vitejs/plugin-react';
import path from 'path';

// Vite 5 loads .cts in memory. Keep generated files outside protected Windows Documents.
const output = process.platform === 'win32' && process.env.USERPROFILE &&
    path.relative(process.env.USERPROFILE, __dirname).match(/^(OneDrive[^\\]*\\)?Documents\\/i)
    ? path.join(tmpdir(), 'english4u', createHash('sha256').update(__dirname).digest('hex').slice(0, 16))
    : undefined;

export default {
    cacheDir: output && path.join(output, 'vite'),
    build: output ? { outDir: path.join(output, 'dist'), emptyOutDir: true } : {},
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                secure: false,
            },
            '/uploads': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                secure: false,
            },
        },
    },
} satisfies UserConfig;
