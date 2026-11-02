import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(root, '.env.local')
const text = existsSync(envPath) ? readFileSync(envPath, 'utf8') : ''

function pick(key) {
  const match = text.match(new RegExp('^' + key + '=(.*)$', 'm'))
  const raw = match ? match[1] : process.env[key] || ''
  return raw.trim().replace(/^['"]|['"]$/g, '')
}

const url = pick('VITE_SUPABASE_URL')
const anon = pick('VITE_SUPABASE_ANON_KEY')
writeFileSync(join(root, 'public', 'studio', 'cloud-config.json'), JSON.stringify({ url, anon }))
console.log(url && anon ? 'cloud config ready' : 'cloud config empty')
