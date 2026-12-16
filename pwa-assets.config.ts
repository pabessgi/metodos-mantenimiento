import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: { background: '#0f2742' } },
    apple: { ...preset.apple, resizeOptions: { background: '#0f2742' } },
  },
  images: ['public/logo.svg'],
})
