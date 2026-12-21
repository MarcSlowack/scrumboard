// PreToolUse-hook: blokkeert bewerkingen aan secrets en lokale omgevingsbestanden.
// Exitcode 2 betekent: de actie wordt geweigerd en de melding gaat terug naar Claude.
import { basename } from 'node:path'

let invoer = ''
for await (const stuk of process.stdin) invoer += stuk

const pad = JSON.parse(invoer || '{}')?.tool_input?.file_path ?? ''
const naam = basename(pad)
const verboden = /^\.env(\..*)?$|^\.dev\.vars$|\.pem$|\.key$/

if (verboden.test(naam) && naam !== '.env.example') {
  console.error(`Geblokkeerd: ${naam} bevat secrets. Zet secrets in Cloudflare of GitHub Secrets.`)
  process.exit(2)
}
