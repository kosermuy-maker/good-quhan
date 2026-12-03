import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import { applyJournalAction, createStarterJournal } from '../src/utils/journal.js'

export const digest = (value) => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const roles = { owner: '520', admin: '1314' }
const maximumGift = 10_000
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const giftAmount = (value) => Number.isSafeInteger(value) && value >= 1 && value <= maximumGift

const rules = {
  owner: {
    enterRoom: () => true,
    checkIn: () => true,
    setDailyTask: (a) => text(a.id, 100) && typeof a.done === 'boolean',
    addHomework: (a) => text(a.text, 500),
    setHomework: (a) => text(a.id, 100) && typeof a.done === 'boolean',
    deleteHomework: (a) => text(a.id, 100),
    startFocus: (a) => text(a.modeId, 100),
    cancelFocus: (a) => text(a.id, 100),
    finishFocus: (a) => text(a.id, 100),
    redeem: (a) => text(a.id, 100),
    draw: () => true,
    useCoupon: (a) => text(a.id, 100),
    toggleSound: () => true,
    claimGift: (a) => text(a.id, 64),
  },
  admin: {
    adjustPoints: (a) => typeof a.delta === 'number' && giftAmount(Math.abs(a.delta)) && text(a.reason, 120),
    sendGift: (a) => giftAmount(a.min) && giftAmount(a.max) && a.min <= a.max && text(a.message, 120),
    addShopItem: ({ item }) => item && text(item.name, 60) && text(item.subtitle, 120) && giftAmount(item.cost),
  },
}

export function openStudyDatabase(path, inviteDigests) {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY CHECK (id = 1), revision INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY, minimum INTEGER NOT NULL, maximum INTEGER NOT NULL,
      message TEXT NOT NULL, sentAt INTEGER NOT NULL, amount INTEGER, claimedAt INTEGER
    );
    CREATE TABLE IF NOT EXISTS bindings (
      token TEXT PRIMARY KEY, role TEXT NOT NULL, invite TEXT NOT NULL, failures INTEGER DEFAULT 0, lockedUntil INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, role TEXT NOT NULL, invite TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS requests (role TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(role, id));
  `)
  if (!db.prepare('SELECT 1 FROM journal WHERE id=1').get()) {
    const starter = createStarterJournal()
    delete starter.adminPin
    db.prepare('INSERT OR IGNORE INTO journal VALUES (1, 0, ?)').run(JSON.stringify(starter))
  }

  for (const role of Object.keys(roles)) {
    // Rotating or removing a digest revokes every binding and active session for that role only.
    const current = inviteDigests[role] || ''
    db.prepare('DELETE FROM bindings WHERE role=? AND invite<>?').run(role, current)
    db.prepare('DELETE FROM sessions WHERE role=? AND invite<>?').run(role, current)
  }

  const getJournal = db.prepare('SELECT revision, data FROM journal WHERE id=1')
  const putJournal = db.prepare('UPDATE journal SET revision=revision+1, data=? WHERE id=1')
  const listGifts = db.prepare('SELECT * FROM gifts ORDER BY sentAt DESC, rowid DESC')
  const getGift = db.prepare('SELECT * FROM gifts WHERE id=?')
  const getRequest = db.prepare('SELECT payload, result FROM requests WHERE role=? AND id=?')
  const storeRequest = db.prepare('INSERT INTO requests VALUES (?, ?, ?, ?)')

  function snapshot() {
    const row = getJournal.get()
    const gifts = listGifts.all()
    return { revision: row.revision + gifts.length, state: JSON.parse(row.data), gifts }
  }

  function authenticate(secret) {
    if (!text(secret, 64)) return null
    const session = db.prepare('SELECT * FROM sessions WHERE token=? AND expires>?').get(digest(secret), Date.now())
    return session && inviteDigests[session.role] === session.invite ? session.role : null
  }

  function unlock({ code, invitation, device }) {
    const now = Date.now()
    let binding
    let bindingHash
    if (text(invitation, 64)) {
      const invite = digest(invitation)
      const role = Object.keys(roles).find((name) => inviteDigests[name] === invite)
      if (role) binding = { role, invite }
    } else if (text(device, 64)) {
      bindingHash = digest(device)
      binding = db.prepare('SELECT * FROM bindings WHERE token=?').get(bindingHash)
    }
    if (!binding || inviteDigests[binding.role] !== binding.invite) return { status: 401, error: '请从你的私人邀请链接绑定此浏览器。' }
    if (binding.lockedUntil > now) return { status: 429, error: '输错次数过多，请五分钟后再试。' }
    if (code !== roles[binding.role]) {
      if (bindingHash) {
        const failures = binding.lockedUntil ? 1 : binding.failures + 1
        db.prepare('UPDATE bindings SET failures=?, lockedUntil=? WHERE token=?')
          .run(failures, failures >= 5 ? now + 300_000 : 0, bindingHash)
      }
      return { status: 401, error: '此浏览器凭证与入口码不匹配。' }
    }

    if (!bindingHash) {
      device = token()
      db.prepare('INSERT INTO bindings (token, role, invite) VALUES (?, ?, ?)').run(digest(device), binding.role, binding.invite)
    } else {
      db.prepare('UPDATE bindings SET failures=0, lockedUntil=0 WHERE token=?').run(bindingHash)
    }
    const session = token()
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run(digest(session), binding.role, binding.invite, now + 12 * 3_600_000)
    return { role: binding.role, device, session, ...snapshot() }
  }

  function mutate(role, action, requestId) {
    const type = action?.type
    if (typeof type !== 'string' || !Object.hasOwn(rules[role], type)) return { status: 403, error: '此账号没有执行这项操作的权限。' }
    if (!rules[role][type](action) || !text(requestId, 80)) return { status: 400, error: '请检查填写的内容。' }
    db.exec('BEGIN IMMEDIATE')
    try {
      const previous = getRequest.get(role, requestId)
      const payload = digest(JSON.stringify(action))
      if (previous && previous.payload !== payload) return { status: 409, error: '请求编号已被使用。' }
      const result = previous ? JSON.parse(previous.result) : update(action)
      if (!result.status && !previous) storeRequest.run(role, requestId, payload, JSON.stringify(result))
      if (result.status) return result
      const current = snapshot()
      db.exec('COMMIT')
      return { ...result, ...current }
    } finally {
      if (db.isTransaction) db.exec('ROLLBACK')
    }
  }

  function update(action) {
    const state = JSON.parse(getJournal.get().data)
    const now = Date.now()
    const id = crypto.randomUUID()
    switch (action.type) {
      case 'sendGift': {
        db.prepare('INSERT INTO gifts (id, minimum, maximum, message, sentAt) VALUES (?, ?, ?, ?, ?)')
          .run(id, action.min, action.max, action.message.trim(), now)
        return { giftId: id }
      }
      case 'claimGift': {
        const gift = getGift.get(action.id)
        if (!gift) return { status: 404, error: '没有找到这个红包。' }
        if (gift.amount !== null) return { amount: gift.amount, giftId: gift.id }
        const amount = randomInt(gift.minimum, gift.maximum + 1)
        const result = applyJournalAction(state, { type: 'claimGiftPoints', amount, message: gift.message }, { now, id })
        if (!result?.state) return { status: 409, error: '当前无法领取红包。' }
        putJournal.run(JSON.stringify(result.state))
        db.prepare('UPDATE gifts SET amount=?, claimedAt=? WHERE id=?').run(amount, now, gift.id)
        return { amount, giftId: gift.id }
      }
      case 'addShopItem': {
        const { name, subtitle, cost } = action.item
        action = { type: action.type, item: { name, subtitle, cost, codePrefix: 'BESPOKE', enName: 'CUSTOM PRIVILEGE', icon: 'gift', tone: 'cream' } }
      }
      // falls through
      default: {
        const result = applyJournalAction(state, action, { now, id })
        if (result?.error) return { status: 409, error: result.error }
        if (!result) return {}
        const { state: next, ...details } = result
        putJournal.run(JSON.stringify(next))
        return details
      }
    }
  }

  return {
    close: () => db.close(),
    snapshot, authenticate, unlock, mutate,
    lock: (secret) => db.prepare('DELETE FROM sessions WHERE token=?').run(digest(secret)),
  }
}
