const fs = require('fs')
const config = require('./config')
const { sendFooter } = require('./lib')
const bank = require('./bank')
const { proto, generateWAMessageFromContent } =
  require('@whiskeysockets/baileys')
let db, save
function init(d, s) { db = d; save = s
  try { Object.assign(config,
    JSON.parse(fs.readFileSync('settings.json'))) }
  catch {} }

async function menu(sock, jid) {
  const rows = [
    ['owner_stats','📊 إحصائيات','جروبات ومستخدمين وفرعيين'],
    ['وضع عام','🌍 وضع عام','أرد على الكل'],
    ['وضع خاص','🔒 وضع خاص','أرد عليك انت بس'],
    ['owner_lists','📋 القوائم','المحظورين والبريميوم'],
    ['owner_subs','🤖 البوتات الفرعية','مين منصّب'],
    ['owner_help','⌨️ أوامر بالكتابة','حظر وبريميوم وإذاعة'],
    ['owner_stock','🛒 مخزون المتجر','زيادة ونقصان'],
    ['owner_groups','👥 الجروبات','قائمة وخروج'],
    ['owner_backup','💾 نسخة احتياطية','قاعدة البيانات'],
    ['تنضيف','🧹 تنضيف','تنضيف الملفات المؤقتة والرام'],['اعادة','♻️ إعادة تشغيل','ريستارت البوت']]
  const msg = generateWAMessageFromContent(jid,
    { viewOnceMessage: { message: {
      interactiveMessage:
      proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body
          .create({ text: 'قسم المالك 👑\nالوضع الحالي: '
            + (config.mode === 'public' ? 'عام 🌍' : 'خاص 🔒') }),
        footer: proto.Message.InteractiveMessage.Footer
          .create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header
          .create({ title: config.botName,
            hasMediaAttachment: false }),
        nativeFlowMessage:
        proto.Message.InteractiveMessage.NativeFlowMessage
        .create({ buttons: [{ name: 'single_select',
          buttonParamsJson: JSON.stringify({
            title: '👑 أدوات المالك',
            sections: [{ title: 'اختر',
              rows: rows.map(r => ({ header: r[1],
                title: r[1], description: r[2],
                id: r[0] })) }] }) }] })
      }) } } }, {})
  await sock.relayMessage(jid, msg.message,
    { messageId: msg.key.id, additionalNodes:
      [{ tag: 'biz', attrs: {}, content:
        [{ tag: 'interactive',
           attrs: { type: 'native_flow', v: '1' },
           content: [{ tag: 'native_flow',
             attrs: { v: '9', name: 'mixed' } }] }] }] })
    .catch(() => {})
}

async function pick(sock, jid, text, title, rows) {
  const msg = generateWAMessageFromContent(jid,
    { viewOnceMessage: { message: {
      interactiveMessage:
      proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body
          .create({ text }),
        footer: proto.Message.InteractiveMessage.Footer
          .create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header
          .create({ title: config.botName,
            hasMediaAttachment: false }),
        nativeFlowMessage:
        proto.Message.InteractiveMessage.NativeFlowMessage
        .create({ buttons: [{ name: 'single_select',
          buttonParamsJson: JSON.stringify({ title,
            sections: [{ title: 'اختر',
              rows: rows.map(r => ({ header: r[1],
                title: r[1], description: r[2],
                id: r[0] })) }] }) }] })
      }) } } }, {})
  await sock.relayMessage(jid, msg.message,
    { messageId: msg.key.id, additionalNodes:
      [{ tag: 'biz', attrs: {}, content:
        [{ tag: 'interactive',
           attrs: { type: 'native_flow', v: '1' },
           content: [{ tag: 'native_flow',
             attrs: { v: '9', name: 'mixed' } }] }] }] })
    .catch(() => {})
}
async function pick(sock, jid, text, title, rows) {
  const msg = generateWAMessageFromContent(jid,
    { viewOnceMessage: { message: {
      interactiveMessage:
      proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body
          .create({ text }),
        footer: proto.Message.InteractiveMessage.Footer
          .create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header
          .create({ title: config.botName,
            hasMediaAttachment: false }),
        nativeFlowMessage:
        proto.Message.InteractiveMessage.NativeFlowMessage
        .create({ buttons: [{ name: 'single_select',
          buttonParamsJson: JSON.stringify({ title,
            sections: [{ title: 'اختر',
              rows: rows.map(r => ({ header: r[1],
                title: r[1], description: r[2],
                id: r[0] })) }] }) }] })
      }) } } }, {})
  await sock.relayMessage(jid, msg.message,
    { messageId: msg.key.id, additionalNodes:
      [{ tag: 'biz', attrs: {}, content:
        [{ tag: 'interactive',
           attrs: { type: 'native_flow', v: '1' },
           content: [{ tag: 'native_flow',
             attrs: { v: '9', name: 'mixed' } }] }] }] })
    .catch(() => {})
}
async function handle(sock, m, cmd, sender, jid, isOwner) {
  const reply0 = t => sendFooter(sock, jid, t, [], m)
  const head = cmd.split(/\s+/)[0]
  const arg = cmd.split(/\s+/).slice(1).join(' ')
  if (cmd.startsWith('.stockpick_') ||
      cmd.startsWith('.stockadj_') ||
      ['.حذف_فرعي','.خروج','.اسم_البوت','.فوتر']
        .includes(head)) {
    if (!isOwner)
      return reply0('القسم ده للمالك بس 🔒'), true
    if (cmd.startsWith('.stockpick_')) {
      const key = cmd.slice(11)
      const it = bank.stockItems(jid)
        .find(x => x[0] === key)
      if (!it) return true
      await pick(sock, jid,
        it[1] + ' - باقي ' + it[2],
        '🛒 تعديل المخزون',
        [['stockadj_' + key + '_p1','➕ زود 1',''],
         ['stockadj_' + key + '_p5','➕ زود 5',''],
         ['stockadj_' + key + '_m1','➖ نقص 1',''],
         ['stockadj_' + key + '_m5','➖ نقص 5',''],
         ['owner_stock','🔙 رجوع','']])
      return true
    }
    if (cmd.startsWith('.stockadj_')) {
      const p = cmd.slice(10).split('_')
      const delta = (p[1][0] === 'p' ? 1 : -1) *
        parseInt(p[1].slice(1))
      const left = bank.adjustStock(jid, p[0], delta)
      await reply0('بقى باقي ' + left + ' ✅')
      cmd = '.owner_stock'
    } else if (head === '.حذف_فرعي') {
      const num = arg.replace(/[^0-9]/g, '')
      fs.rmSync('session-sub/' + num,
        { recursive: true, force: true })
      return reply0('اتحذف الفرعي ' + num +
        '، يفصل نهائياً بعد الريستارت'), true
    } else if (head === '.خروج') {
      await sock.groupLeave(
        arg.replace(/[^0-9-]/g, '') + '@g.us')
        .catch(() => {})
      return reply0('خرجت من الجروب 👋'), true
    } else if (head === '.اسم_البوت' ||
               head === '.فوتر') {
      if (!arg) return reply0('اكتب النص بعد الأمر'), true
      if (head === '.اسم_البوت') config.botName = arg
      else config.footer = arg
      fs.writeFileSync('settings.json', JSON.stringify(
        { botName: config.botName,
          footer: config.footer }, null, 2))
      return reply0('اتحفظ ✅'), true
    }
  }
  const mine = ['.owner','.المالك','.owner_stats',
    '.owner_lists','.owner_subs','.owner_help','.owner_stock','.owner_groups','.owner_backup']
  if (!mine.includes(cmd)) return false
  const reply = t => sendFooter(sock, jid, t, [], m)
  if (!isOwner)
    return reply('القسم ده للمالك بس 🔒'), true
  if (cmd === '.owner' || cmd === '.المالك')
    return menu(sock, jid), true
  if (cmd === '.owner_help') return reply(
    'أوامر بتتكتب ✍️\n\n.حظر @شخص - حظر عام\n' +
    '.فك حظر @شخص\n.بريميوم @شخص\n.شيل بريميوم @شخص\n' +
    '.اذاعة رسالتك - لكل الجروبات\n.تنضيف - تنضيف البوت\n.صورة @شخص - صورة البروفايل (أو ريبلاي)'), true
  if (cmd === '.owner_lists') return reply(
    '🚫 المحظورين: ' +
    (db.banned.join('\n') || 'مفيش') +
    '\n\n👑 البريميوم: ' +
    (db.premium.join('\n') || 'مفيش')), true
  if (cmd === '.owner_subs') {
    let subs = []
    try { subs = fs.readdirSync('session-sub') } catch {}
    return reply('🤖 الفرعيين (' + subs.length + '):\n' +
      (subs.join('\n') || 'مفيش')), true
  }
  if (cmd === '.owner_stats') {
    const groups = Object.keys(
      await sock.groupFetchAllParticipating()
        .catch(() => ({})))
    let subs = []
    try { subs = fs.readdirSync('session-sub') } catch {}
    const up = Math.floor(process.uptime())
    return reply('📊 إحصائيات\n\n' +
      'الجروبات: ' + groups.length + '\n' +
      'مستخدمين مسجلين: ' +
        Object.keys(db.users).length + '\n' +
      'بوتات فرعية: ' + subs.length + '\n' +
      'محظورين: ' + db.banned.length + '\n' +
      'بريميوم: ' + db.premium.length + '\n' +
      'شغال من: ' + Math.floor(up/3600) + ' ساعة و' +
        Math.floor(up%3600/60) + ' دقيقة\n' +
      'الوضع: ' + config.mode), true
  }
  if (cmd === '.owner_stock') {
    if (!jid.endsWith('@g.us'))
      return reply('افتح القسم وانت جوه الجروب'), true
    await pick(sock, jid,
      '🛒 مخزون متجر الجروب\nاختر عنصر تعدله',
      '🛒 المخزون',
      bank.stockItems(jid).map(x =>
        ['stockpick_' + x[0], x[1], 'باقي ' + x[2]]))
    return true
  }
  if (cmd === '.owner_groups') {
    const gs = await sock.groupFetchAllParticipating()
      .catch(() => ({}))
    const list = Object.values(gs).map(g =>
      g.subject + '\n' + g.id.split('@')[0])
      .join('\n\n')
    return reply('👥 الجروبات:\n\n' + (list || 'مفيش') +
      '\n\nللخروج: .خروج الرقم'), true
  }
  if (cmd === '.owner_backup') {
    await sock.sendMessage(jid, { document:
      fs.readFileSync('database.json'),
      fileName: 'database.json',
      mimetype: 'application/json' })
    return true
  }
  return true
}
module.exports = { init, handle, menu }
