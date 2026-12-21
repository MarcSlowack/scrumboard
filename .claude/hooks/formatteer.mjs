// PostToolUse-hook: formatteert elk bestand dat Claude net bewerkt heeft met Prettier.
import { execFileSync } from 'node:child_process'

let invoer = ''
for await (const stuk of process.stdin) invoer += stuk

const pad = JSON.parse(invoer || '{}')?.tool_input?.file_path
if (pad && /\.(ts|tsx|js|mjs|json|jsonc|css|md|html|ya?ml)$/.test(pad)) {
  try {
    execFileSync('npx', ['prettier', '--write', '--ignore-unknown', pad], { stdio: 'ignore' })
  } catch {
    // Formatteren mag een bewerking nooit laten mislukken; CI vangt het alsnog af.
  }
}
