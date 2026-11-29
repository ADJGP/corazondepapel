// Arranca el servidor en el modo correcto sin depender de variables de entorno del shell.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Carga .env si existe. Las variables ya definidas en el shell tienen prioridad.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const envFile = path.join(root, '.env')
if (fs.existsSync(envFile)) process.loadEnvFile(envFile)

process.env.NODE_ENV = process.argv.includes('--dev') ? 'development' : 'production'
await import('./index.js')
