import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests', testMatch:'*.e2e.ts', workers:1,timeout:185000,
  use:{actionTimeout:30000,baseURL:process.env['GAME_URL']||'http://127.0.0.1:4388/',launchOptions:{args:process.platform==='win32'&&!process.env['SOFTWARE_GL']?['--enable-gpu','--use-angle=d3d11']:['--enable-unsafe-swiftshader']}},
  webServer:process.env['GAME_URL']?undefined:{command:'node scripts/serve.mjs',url:'http://127.0.0.1:4388/',reuseExistingServer:true},
});
