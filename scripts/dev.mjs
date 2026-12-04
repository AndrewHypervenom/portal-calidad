import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bin = (...p) => path.join(RAIZ, 'node_modules', ...p)

const procesos = [
  spawn(process.execPath, [bin('tsx', 'dist', 'cli.mjs'), 'watch', '--clear-screen=false', 'backend/servidor.ts', '--api', '--puerto', '4174'], {
    cwd: RAIZ,
    stdio: 'inherit',
  }),
  spawn(process.execPath, [bin('vite', 'bin', 'vite.js')], { cwd: RAIZ, stdio: 'inherit' }),
]

const detener = () => {
  for (const p of procesos) p.kill()
  process.exit(0)
}
process.on('SIGINT', detener)
process.on('SIGTERM', detener)
for (const p of procesos) p.on('exit', (codigo) => codigo && detener())