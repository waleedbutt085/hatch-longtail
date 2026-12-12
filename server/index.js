const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { handler } = require('./lib/http')

function readEnvFile(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] == null || process.env[key] === '') process.env[key] = value
  }
}

readEnvFile(path.join(__dirname, '.env'))
readEnvFile(path.join(__dirname, '..', '.env'))

module.exports = { handler }

if (require.main === module) {
  const port = Number(process.env.PORT) || 8787
  http.createServer(handler).listen(port, '0.0.0.0', () => {
    console.log(`Hatch proxy on http://0.0.0.0:${port}`)
  })
}
