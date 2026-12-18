import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const rootDir = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
    main: {
        build: {
            rollupOptions: {
                input: {
                    index: resolve(rootDir, 'electron/main.ts'),
                },
                output: {
                    format: 'cjs',
                    entryFileNames: '[name].cjs',
                },
            },
        },
    },

    preload: {
        build: {
            rollupOptions: {
                input: {
                    index: resolve(rootDir, 'electron/preload.ts'),
                },
                output: {
                    format: 'cjs',
                    entryFileNames: '[name].cjs',
                },
            },
        },
    },

    renderer: {
        root: rootDir,
        base: './',

        plugins: [react()],

        build: {
            rollupOptions: {
                input: {
                    index: resolve(rootDir, 'index.html'),
                },
            },
        },
    },
})
