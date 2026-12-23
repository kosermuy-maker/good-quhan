import { validLetter, winterAction } from './winter.js'
import { season } from '../src/game/winter.js'
import { heldPoints, availablePoints, ownVoucher } from '../src/utils/frost.js'
import { GAME_FUND_ITEM_ID, currentShopPrices } from '../src/data/presets.js'
import { FULL_BLOOM } from '../src/data/greenhouse.js'
import { WEEKLY_FINDINGS } from '../src/data/roomRewards.js'
import { isFocusPaused } from '../src/utils/focusTimer.js'
import { applyJournalAction, createStarterJournal } from '../src/utils/journal.js'

import { digest } from './credentials.js'
import { saveGoal } from './goal.js'
import { newRoomRewards, roomRewardsView, updateRoomRewards } from './room-rewards.js'
import { noteJoins, noteJson, notebookPageSize, studyNotes } from './notes.js'

const maximumGift = 10_000
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const giftAmount = (value) => Number.isSafeInteger(value) && value >= 1 && value <= maximumGift

const optionalNote = note => note === undefined || (typeof note === 'string' && note.length <= 120)

const rules = {
  owner: {
    winterOpen: () => true,
    winterLight: () => true,
    winterEquip: a=>text(a.item,24)&&typeof a.wear==='boolean',
    winterTree: a=>Number.isInteger(a.index)&&typeof a.buy==='boolean'&&typeof a.wear==='boolean',
    winterBox: a=>Number.isInteger(a.cost),
    winterSnow: a=>Number.isInteger(a.index),
    winterTrade: a=>Number.isInteger(a.index),
    enterRoom: () => true,
    checkIn: () => true,
    claimAchievements: () => true,
    setDailyTask: (a) => text(a.id, 100) && typeof a.done === 'boolean',
    addHomework: (a) => text(a.text, 500),
    setHomework: (a) => text(a.id, 100) && typeof a.done === 'boolean',
    deleteHomework: (a) => text(a.id, 100),
    startFocus: (a) => text(a.modeId, 100),
    pauseFocus: (a) => text(a.id, 100),
    resumeFocus: (a) => text(a.id, 100),
    cancelFocus: (a) => text(a.id, 100),
    finishFocus: (a) => text(a.id, 100),
    redeem: (a) => text(a.id, 100),
    draw: () => true,
    drawStarlight: () => true,
    useCoupon: (a) => text(a.id, 100),
    useGameFund: (a) => text(a.id, 100),
    toggleSound: () => true,
    claimGift: (a) => text(a.id, 64),
    syncRoomRewards: () => true,
    findWeekly: (a) => Object.hasOwn(WEEKLY_FINDINGS, a.finding),
    drawMoon: (a) => typeof a.allowPoints === 'boolean',
    drawBloomMoon: () => true,
    buyDecor: (a) => text(a.id, 64),
    equipDecor: (a) => (a.id === null || text(a.id, 64)) && text(a.slot, 64),
    readPointsMail: (a) => text(a.id, 64),
  },
  admin: {
    winterLetter: validLetter,
    changeHeldPoints: a => Number.isSafeInteger(a.delta) && a.delta !== 0 && optionalNote(a.note),
    adminUseVoucher: a => text(a.id, 100) && (a.game === undefined || text(a.game, 30)),
    setVoucherHold: a => text(a.id, 100) && typeof a.frozen === 'boolean' && optionalNote(a.note),
    sendGoodnightMail: (a) => text(a.note, 240),
    setPointsFrozen: (a) => typeof a.frozen === 'boolean' &&
      (a.note === undefined || (typeof a.note === 'string' && a.note.length <= 120)),
    adjustPoints: (a) => typeof a.delta === 'number' && giftAmount(Math.abs(a.delta)) && text(a.reason, 120),
    sendGift: (a) => giftAmount(a.min) && giftAmount(a.max) && a.min <= a.max && text(a.message, 120),
    addShopItem: ({ item }) => item && text(item.name, 60) && text(item.subtitle, 120) && giftAmount(item.cost),
  },
}

function secureInteger(min, max) {
  const size = max - min + 1
  const ceiling = 2 ** 32 - (2 ** 32 % size)
  const number = new Uint32Array(1)
  do {
    crypto.getRandomValues(number)
  } while (number[0] >= ceiling)
  return min + number[0] % size
}

function nextRoom(current, action, { now, id, draw, timeZone }) {
  const { gifts } = current
  // Capture the old all-balance lock once, before the first post-upgrade mutation.
  // Subsequent earnings stay available and no migration touches a real account on startup.
  const state = { ...current.state, heldPoints: heldPoints(current.state) }
  delete state.pointsFrozen
  const record = (nextState, details) => ({ next: { state: { ...nextState,
    pointsMail: [{ id, sentAt: now, note: (action.note ?? '').trim(), read: false, ...details },
      ...(state.pointsMail ?? [])].slice(0, 30) }, gifts }, details: {} })
  const conflict = error => ({ error: { status: 409, error } })
  if(action.type.startsWith('winter')){
    const result=winterAction(state,action,{now,id,draw,timeZone})
    if(result.error)return result
    return {next:{state:result.state,gifts},details:result.details}
  }


  switch (action.type) {
    case 'sendGoodnightMail': {
      const mail = [{
        id, kind: 'goodnight', sentAt: now, note: action.note.trim(), read: false,
      }, ...(state.pointsMail ?? [])].slice(0, 30)
      return { next: { state: { ...state, pointsMail: mail }, gifts }, details: { mailId: id } }
    }
    case 'setPointsFrozen':
    case 'changeHeldPoints': {
      const old = heldPoints(state)
      // Legacy admin UI must not silently convert a partial hold into an all-or-nothing one.
      if (action.type === 'setPointsFrozen' && old && availablePoints(state))
        return conflict('已有分额封存，请刷新后台后按分数调整。')
      const delta = action.type === 'changeHeldPoints' ? action.delta : (action.frozen ? state.points : 0) - old
      if (delta > availablePoints(state) || -delta > old) return conflict('分数超出可用或已冻结额度，请核对后重试。')
      if (!delta) return { next: { state, gifts }, details: {} }
      const held = old + delta
      return record({ ...state, heldPoints: held }, { kind: delta > 0 ? 'freeze' : 'thaw',
        points: state.points, amount: Math.abs(delta), held, available: state.points - held })
    }
    case 'adminUseVoucher': {
      const coupon = state.coupons.find(c => c.uid === action.id)
      if (!coupon || !ownVoucher(coupon)) return conflict('只可核销尚未使用的礼券。')
      const gameFund = coupon.itemId === GAME_FUND_ITEM_ID
      if (!gameFund && action.game !== undefined) return conflict('普通礼券无需选择游戏。')
      const used = applyJournalAction(state, {
        type: gameFund ? 'useGameFund' : 'useCoupon', id: coupon.uid, game: action.game,
      }, { now, id, timeZone })
      if (!used?.coupon) return conflict(used?.error || '这张礼券不能核销。')
      return record(used.state, { kind: 'voucherUsed', voucherName: coupon.name,
        voucherSuffix: coupon.code?.slice(-4) || coupon.uid.slice(-6), ...(gameFund ? { game: used.coupon.game } : {}) })
    }
    case 'setVoucherHold': {
      const coupon = state.coupons.find(c => c.uid === action.id)
      if (!coupon || !ownVoucher(coupon)) return conflict('只能封存或解冻尚未使用的礼券。')
      if ((coupon.frozen === true) === action.frozen) return { next: { state, gifts }, details: {} }
      const coupons = state.coupons.map(c => c.uid === coupon.uid ? { ...c, frozen: action.frozen } : c)
      return record({ ...state, coupons }, { kind: action.frozen ? 'voucherFreeze' : 'voucherThaw',
        voucherName: coupon.name, voucherSuffix: coupon.code?.slice(-4) || coupon.uid.slice(-6) })
    }
    case 'readPointsMail': {
      const mail = state.pointsMail ?? []
      const letter = mail.find((entry) => entry.id === action.id)
      if (!letter || letter.read) return { details: {} }
      return { next: { state: { ...state, pointsMail: mail.map((entry) =>
        entry.id === action.id ? { ...entry, read: true } : entry) }, gifts }, details: {} }
    }
    case 'syncRoomRewards':
    case 'findWeekly':
    case 'drawBloomMoon':
    case 'drawMoon': {
      const result = updateRoomRewards(state, action, { now, id, draw, timeZone })
      if (result?.error) return { error: { status: 409, error: result.error } }
      if (!result) return { details: {} }
      const { state: updated, ...details } = result
      return { next: { state: updated, gifts }, details }
    }
    case 'sendGift': {
      const gift = { id, minimum: action.min, maximum: action.max, message: action.message.trim(), sentAt: now, amount: null, claimedAt: null }
      return { next: { state, gifts: [gift, ...gifts] }, details: { giftId: id } }
    }
    case 'claimGift': {
      const gift = gifts.find((item) => item.id === action.id)
      if (!gift) return { error: { status: 404, error: '没有找到这个红包。' } }
      if (gift.amount !== null) return { details: { giftId: gift.id, amount: gift.amount } }
      const amount = draw(gift.minimum, gift.maximum)
      const result = applyJournalAction(state, { type: 'claimGiftPoints', amount, message: gift.message }, { now, id, timeZone })
      if (!result?.state) return { error: { status: 409, error: '当前无法领取红包。' } }
      return {
        next: { state: result.state, gifts: gifts.map((item) => item.id === gift.id ? { ...gift, amount, claimedAt: now } : item) },
        details: { giftId: gift.id, amount },
      }
    }
    case 'addShopItem': {
      const { name, subtitle, cost } = action.item
      action = { type: action.type, item: { name, subtitle, cost, codePrefix: 'BESPOKE', enName: 'CUSTOM PRIVILEGE', icon: 'gift', tone: 'cream' } }
    }
    // falls through
    default: {
      const random = ['draw', 'drawStarlight'].includes(action.type) ? () => (draw(0, 99) + .5) / 100 : undefined
      const result = applyJournalAction(state, action, { now, id, timeZone, random })
      if (result?.error) return { error: { status: 409, error: result.error } }
      if (!result) return { details: {} }
      const { state: updated, ...details } = result
      return { next: { state: updated, gifts }, details }
    }
  }
}

export function studyDatabase(db, timeZone) {
  const selectRoom = () => db.prepare('SELECT revision, data FROM journal WHERE id=1')

  const notes = studyNotes(db)
  const selectSnapshot = (role) => db.prepare(`WITH marker AS (
    SELECT COALESCE((SELECT sequence FROM ${role === 'admin' ? 'study_admin_notes_read' : 'study_notes_read'} WHERE id=1), 0) AS sequence
  )
    SELECT revision, data,
    (SELECT json_group_array(json(note)) FROM (
      SELECT ${noteJson} AS note FROM study_notes AS n ${noteJoins}
      ORDER BY n.sequence DESC LIMIT ${notebookPageSize}
    )) AS notes,
    (SELECT json_group_array(json(card)) FROM (
      SELECT json_set(${noteJson}, '$.slot', w.slot) AS card
      FROM memory_wall w JOIN study_notes n ON n.id=w.note_id ${noteJoins}
      WHERE n.sent_at <= ? ORDER BY w.slot
    )) AS memories,
    EXISTS(SELECT 1 FROM future_letters WHERE body IS NOT NULL AND deliver_at<=?) AS due,
    (SELECT json_group_array(json_object('id',id,'at',deliver_at,'body',body))
      FROM future_letters WHERE author=? AND body IS NOT NULL) AS pending,
    EXISTS (SELECT 1 FROM study_notes LIMIT 1 OFFSET ${notebookPageSize}) AS hasOlderNotes,
    marker.sequence AS notesReadThrough,
    (SELECT COUNT(*) FROM study_notes AS n LEFT JOIN study_note_details AS d ON d.note_id=n.id
      WHERE n.sequence>marker.sequence AND COALESCE(d.author, 'admin')<>?) AS unreadNotes,
    (SELECT json_object('id', id, 'body', body, 'sentAt', sent_at) FROM study_notes
      WHERE EXISTS (SELECT 1 FROM study_lamp_notes WHERE note_id=study_notes.id) ORDER BY sequence DESC LIMIT 1) AS lampPaper,
    (SELECT json_object('body', body, 'date', target_date) FROM study_goal WHERE id=1 AND body<>'') AS tomorrowGoal
    FROM journal CROSS JOIN marker WHERE id=1`).bind(Date.now(), Date.now(), role, role)

  async function snapshot(role) {
    let row = await selectSnapshot(role).first()
    if (!row) {
      const state = { ...createStarterJournal({ timeZone }), roomRewards: newRoomRewards() }
      await db.prepare('INSERT OR IGNORE INTO journal (id, revision, data) VALUES (1, 0, ?)')
        .bind(JSON.stringify({ state, gifts: [] })).run()
      row = await selectSnapshot(role).first()
    }
    if (row.due) {
      await notes.publish()
      row = await selectSnapshot(role).first()
    }
    return {
      ...JSON.parse(row.data), revision: row.revision, notes: JSON.parse(row.notes),
      pendingLetters: JSON.parse(row.pending),
      memories: JSON.parse(row.memories),
      notesReadThrough: row.notesReadThrough, unreadNotes: row.unreadNotes, hasOlderNotes: Boolean(row.hasOlderNotes),
      tomorrowGoal: JSON.parse(row.tomorrowGoal), lampPaper: JSON.parse(row.lampPaper),
    }
  }

  async function mutate(role, action, requestId, sessionHash) {
    const type = action?.type
    if (type === 'scheduleNote' || type === 'cancelNote') {
      if (!text(requestId, 80)) return { status: 400, error: '请重新提交。' }
      const result = await notes.schedule(role, action, requestId, sessionHash)
      return result.status ? result : snapshot(role)
    }
    if (type === 'wall') {
      if (!['owner','admin'].includes(role)) return { status: 403, error: '无法访问回忆墙。' }
      if (!text(requestId, 80) || !text(action.id, 64) || typeof action.pin !== 'boolean' ||
          !Number.isSafeInteger(action.revision)) return { status: 400, error: '请选择一页留言。' }
      const now = Date.now()
      // Revision guards prevent replaying a delayed pin after a subsequent removal.
      const guard = `(SELECT revision FROM journal WHERE id=1)=?
        AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)`
      const sql = action.pin
        ? `WITH slots(slot) AS (VALUES(1),(2),(3),(4),(5),(6),(7),(8))
           INSERT OR IGNORE INTO memory_wall(slot,note_id)
           SELECT slot,? FROM slots WHERE ${guard} AND EXISTS
           (SELECT 1 FROM study_notes WHERE id=? AND sent_at<=?)
           AND slot NOT IN (SELECT slot FROM memory_wall) ORDER BY slot LIMIT 1`
        : `DELETE FROM memory_wall WHERE note_id=? AND ${guard}`
      const [, , check] = await db.batch([
        db.prepare(sql).bind(action.id, action.revision, sessionHash, now, ...(action.pin ? [action.id, now] : [])),
        db.prepare('UPDATE journal SET revision=revision+1 WHERE id=1 AND changes()>0'),
        db.prepare(`SELECT EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?) AS valid,
          EXISTS(SELECT 1 FROM memory_wall WHERE note_id=?) AS pinned,
          (SELECT COUNT(*) FROM memory_wall) AS total`).bind(sessionHash, now, action.id),
      ])
      const { valid, pinned, total } = check.results[0]
      if (!valid) return { status: 401, error: '书房已锁定。' }
      if (Boolean(pinned) !== action.pin) return { status: 409, error: total === 8 && action.pin
        ? '八个位置都满了，先取下一张吧。' : '书房有更新，请稍后重新选择。' }
      return snapshot(role)
    }
    if (type === 'saveGoal') {
      if (!text(requestId, 80)) return { status: 400, error: '请重新提交。' }
      const result = await saveGoal(db, role, action, requestId, sessionHash)
      return result.status ? result : await snapshot(role)
    }
    if (type === 'sendNote' || type === 'readNotes') {
      if (!text(requestId, 80)) return { status: 400, error: '请重新提交。' }
      const result = type === 'sendNote'
        ? await notes.send(role, action, requestId, sessionHash)
        : await notes.markRead(role, action, sessionHash)
      return result.status ? result : { ...result, ...await snapshot(role) }
    }
    if (typeof type !== 'string' || !Object.hasOwn(rules[role], type)) {
      return { status: 403, error: '此账号没有执行这项操作的权限。' }
    }
    if (!rules[role][type](action) || !text(requestId, 80)) return { status: 400, error: '请检查填写的内容。' }
    const payload = await digest(JSON.stringify(action))
    const id = crypto.randomUUID()
    const candidates = new Map()
    const draw = (min, max) => {
      const range = `${min}:${max}`
      if (!candidates.has(range)) candidates.set(range, secureInteger(min, max))
      return candidates.get(range)
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const [room, receipt, bloom] = await db.batch([
        selectRoom(),
        db.prepare('SELECT payload, result FROM requests WHERE role=? AND id=?').bind(role, requestId),
        ...(type === 'drawBloomMoon' ? [db.prepare(`SELECT EXISTS (SELECT 1 FROM greenhouse_plant WHERE id=1)
          AND (SELECT COUNT(*) FROM greenhouse_care)>=? AS ready`).bind(FULL_BLOOM)] : []),
      ])
      const row = room.results[0]
      const current = { ...JSON.parse(row.data), revision: row.revision }
      const previous = receipt.results[0]
      if (previous) {
        if (previous.payload !== payload) return { status: 409, error: '请求编号已被使用。' }
        return { ...JSON.parse(previous.result), ...current }
      }
      if (bloom && !bloom.results[0].ready) return { status: 409, error: '花盛开后可以使用这份礼物。' }
      const { next, details, error } = nextRoom(current, action, { now: Date.now(), id, draw, timeZone })
      if (error) return error
      if (!next) return { ...details, ...current }

      // This revision check and its receipt commit together. A racing claim re-reads
      // the saved prize instead of writing a second award or exposing its candidate.
      const writeId = crypto.randomUUID()
      const [write] = await db.batch([
        db.prepare(`UPDATE journal SET revision=revision+1, data=?, write_id=?
          WHERE id=1 AND revision=? AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)
          AND NOT EXISTS (SELECT 1 FROM requests WHERE role=? AND id=?)`)
          .bind(JSON.stringify(next), writeId, current.revision, sessionHash, Date.now(), role, requestId),
        db.prepare(`INSERT INTO requests (role,id,payload,result) SELECT ?,?,?,?
          WHERE EXISTS (SELECT 1 FROM journal WHERE id=1 AND write_id=?)`)
          .bind(role, requestId, payload, JSON.stringify(details), writeId),
      ])
      if (write.meta.changes === 1) return { ...details, ...next, revision: current.revision + 1 }
      const session = await db.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?')
        .bind(sessionHash, Date.now()).first()
      if (!session) return { status: 401, error: '书房已锁定，请重新输入入口码。' }
    }
    return { status: 503, error: '书房正在同步，请稍后再试。' }
  }

  return { snapshot, mutate, olderNotes: notes.older }
}

// Project current prices and this week's allowance without rewriting historical room data.
export function ownerRoomView(response, supportsFocusPause) {
  if (!response.state) return response
  const { state } = response
  return { ...response, serverTime: Date.now(), state: {
    ...state,
    winter:season(state,Date.now()),
    pointsFrozen: heldPoints(state) > 0,
    heldPoints: heldPoints(state),
    pointsMail: state.pointsMail ?? [],
    ...(!supportsFocusPause && isFocusPaused(state.focusSession) ? { focusSession: null } : {}),
    shopItems: currentShopPrices(state.shopItems),
    roomRewards: roomRewardsView(state),
  } }
}
