/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// FR-90: GitHub Pages 项目站点，base 按仓库路径配置
export default defineConfig({
  base: '/loopforge_study/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 300000,
  },
})
