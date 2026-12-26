import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

const local = process.platform === 'win32' ? 'venv\\Scripts\\python.exe' : 'venv/bin/python'
const python = process.env.PYTHON ?? (existsSync(`../backend/${local}`) ? local : 'python')

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:8001',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: undefined } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /phone|accessibility/ },
  ],
  webServer: {
    command: `${python} trial_server.py`,
    cwd: '../backend',
    url: 'http://localhost:8001/api/health/',
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
