import { createHash, randomBytes } from 'node:crypto'

const [role, site] = process.argv.slice(2)
if (!['owner', 'admin'].includes(role) || !site) {
  throw new Error('Usage: node server/create-invite.js owner|admin https://your-site/good-quhan/')
}
const url = new URL(site)
const invitation = randomBytes(32).toString('base64url')
url.hash = new URLSearchParams({ invite: invitation }).toString()
const digest = createHash('sha256').update(invitation).digest('hex')
console.log(`QUHAN_${role.toUpperCase()}_INVITE_SHA256=${digest}`)
console.log(url.href)
