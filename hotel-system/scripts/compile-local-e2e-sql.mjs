import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// The CLI sends one prepared statement. Run the snapshot as one atomic DO block,
// executing each SQL statement in order (including function bodies with semicolons).
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const files = [
  '00_tables.sql', '10_functions.sql', '11_functions.sql',
  '12_functions.sql', '13_functions.sql', '20_constraints.sql',
  '30_derived.sql', '40_permissions_auth.sql', '50_catalog.sql',
]

function statements(source) {
  const result = []
  let start = 0
  let state = 'sql'
  let tag = ''
  let depth = 0
  let escapeString = false
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i]
    const next = source[i + 1]
    if (state === 'line') {
      if (c === '\n') state = 'sql'
    } else if (state === 'comment') {
      if (c === '/' && next === '*') { depth += 1; i += 1 }
      else if (c === '*' && next === '/') {
        depth -= 1; i += 1
        if (!depth) state = 'sql'
      }
    } else if (state === 'single') {
      if (escapeString && c === '\\') i += 1
      else if (c === "'" && next === "'") i += 1
      else if (c === "'") state = 'sql'
    } else if (state === 'double') {
      if (c === '"' && next === '"') i += 1
      else if (c === '"') state = 'sql'
    } else if (state === 'dollar') {
      if (source.startsWith(tag, i)) { i += tag.length - 1; state = 'sql' }
    } else if (c === '-' && next === '-') { state = 'line'; i += 1 }
    else if (c === '/' && next === '*') { state = 'comment'; depth = 1; i += 1 }
    else if (c === "'") {
      escapeString = /[eE]/.test(source[i - 1] ?? '') && !/[a-zA-Z_0-9]/.test(source[i - 2] ?? '')
      state = 'single'
    }
    else if (c === '"') state = 'double'
    else if (c === '$') {
      const match = source.slice(i).match(/^\$[A-Za-z_][A-Za-z_0-9]*\$|^\$\$/)
      if (match) { tag = match[0]; state = 'dollar'; i += tag.length - 1 }
    } else if (c === ';') {
      const chunk = source.slice(start, i).trim()
      if (chunk && chunk.replace(/--[^\r\n]*/g, '').trim()) result.push(chunk)
      start = i + 1
    }
  }
  if (state !== 'sql' && state !== 'line') throw new Error(`SQL incompleto: ${state}`)
  if (source.slice(start).replace(/--[^\r\n]*/g, '').trim()) throw new Error('SQL sin punto y coma final')
  return result
}

const outer = `$hotel_block_${randomBytes(16).toString('hex')}$`
const inner = `$hotel_sql_${randomBytes(16).toString('hex')}$`
const chunks = files.flatMap(file => statements(readFileSync(join(root, 'supabase', 'local-only', file), 'utf8')))
const sql = [
  `DO ${outer}`, 'BEGIN',
  "IF current_database() <> 'postgres' OR current_user <> 'postgres' OR inet_server_port() <> 5432 THEN RAISE EXCEPTION 'Instancia local incorrecta'; END IF;",
  "IF to_regclass('public.roles') IS NOT NULL THEN RAISE EXCEPTION 'Esquema ya instalado; no se sobrescribe'; END IF;",
  "PERFORM set_config('check_function_bodies', 'off', true);",
  ...chunks.map(chunk => {
    if (/^SET check_function_bodies\s*=\s*off$/i.test(chunk.replace(/--[^\r\n]*/g, '').trim())) return ''
    if (chunk.includes(inner) || chunk.includes(outer)) throw new Error('Delimitador SQL duplicado')
    return `EXECUTE ${inner}${chunk}${inner};`
  }).filter(Boolean),
  `END ${outer};`,
].join('\n')

const destination = process.argv[2]
if (!destination) throw new Error('Indicar archivo temporal de salida')
writeFileSync(destination, sql, { flag: 'wx' })
console.log(`Preparadas ${chunks.length} sentencias SQL locales.`)
