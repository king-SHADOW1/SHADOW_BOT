const { sendFooter, proto } = require('./lib')
const config = require('./config')
let db = {}, save = () => {}
function init(d, s) {
  db = d
  db.bankGroups = db.bankGroups || {}
  save = s
}
const { generateWAMessageFromContent } =
  require('@whiskeysockets/baileys')
const norm = s => (s || '')
  .replace(/[إأآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي').trim()
const today = () =>
  new Date().toISOString().slice(0, 10)
const ITEMS = {
 shield1:{name:'درع يوم',price:150,stock:5,per:2},
 shield7:{name:'درع أسبوع',price:700,stock:3,per:1},
 double:{name:'مضاعف يومي',price:100,stock:5,per:2},
 charm:{name:'تميمة حظ يوم',price:200,stock:5,per:1},
 vip:{name:'شارة VIP أسبوع',price:700,stock:2,per:1},
 boxB:{name:'صندوق برونزي',price:100,stock:10,per:3},
 boxG:{name:'صندوق ذهبي',price:500,stock:3,per:2}
}
function grp(jid) {
  const g = db.bankGroups[jid] ||=
    {users:{}, stock:{date:'',items:{}}}
  if (g.stock.date !== today()) {
    g.stock = {date:today(), items:{}}
    for (const k in ITEMS)
      g.stock.items[k] = ITEMS[k].stock
  }
  return g
}
function acct(jid, id) {
  const g = grp(jid)
  return g.users[id] ||= {
    wallet:0, bank:0, registered:false,
    title:'', shieldUntil:0, vipUntil:0,
    charmUntil:0, doubleNext:false,
    lastDaily:0, lastSteal:0,
    ownerAttempts:0, titleChanges:[],
    buys:{}, log:[]
  }
}
function log(u, txt) {
  u.log.unshift(txt)
  u.log = u.log.slice(0, 20)
}
function award(jid, id, n, reason) {
  if (!jid.endsWith('@g.us')) return
  const u = acct(jid, id)
  const total =
    u.charmUntil > Date.now() ? n * 2 : n
  u.wallet += total
  log(u, 'كسب ' + (reason || 'لعبة') +
    ' +' + total + ' KR')
  save()
  return total
}
const cleanTitle = t => {
  let x = t.toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[^a-z\u0621-\u064A0-9 ]/g, '')
  const map = {kira:'كيرا', shadow:'شادو',
    king:'الملك', naruto:'ناروتو', luffy:'لوفي'}
  x = x.split(/\s+/)
    .map(w => map[w] || w).join(' ')
  return norm(x).replace(/\s+/g, '')
}
async function buttons(sock, jid, text, btns, quoted) {
  const I = proto.Message.InteractiveMessage
  const msg = generateWAMessageFromContent(jid, {
    viewOnceMessage: {message: {
      interactiveMessage: I.create({
        body: I.Body.create({text}),
        footer: I.Footer.create(
          {text: config.footer}),
        header: I.Header.create({
          title: config.botName,
          hasMediaAttachment: false}),
        contextInfo: proto.ContextInfo.create({
          stanzaId: quoted?.key?.id,
          participant: quoted?.key?.participant,
          quotedMessage: quoted?.message}),
        nativeFlowMessage:
          I.NativeFlowMessage.create({
            buttons: btns.map(b => ({
              name: 'quick_reply',
              buttonParamsJson: JSON.stringify({
                display_text: b[0], id: b[1]})
            }))
          })
      })
    }}
  }, {})
  await sock.relayMessage(jid, msg.message, {
    messageId: msg.key.id,
    additionalNodes: [{tag:'biz', attrs:{},
      content: [{tag:'interactive',
        attrs:{type:'native_flow', v:'1'},
        content: [{tag:'native_flow',
          attrs:{v:'9', name:'mixed'}}]}]}]
  })
  console.log('[bank] buttons sent')
}
async function handle(sock,m,text,cmd,sender,jid,isOwner) {
  if (sender === '241768691929292')
    sender = config.ownerNumber
  let c = cmd.replace(/^\./, '')
  const btnMap = {bank:'بنك', bank_reg:'تسجيل',
    bank_bal:'رصيدي', bank_daily:'يومي',
    bank_shop:'متجر', bank_top:'اغني',
    bank_help:'مساعده', bank_steal:'سرقه_شرح', bank_title:'لقب_شرح'}
  if (btnMap[c]) c = btnMap[c]
  const buy = c.startsWith('bank_buy_')
    ? c.slice(9) : null
  c = norm(c.split(/\s+/)[0])
  const cmds = ['بنك','تسجيل','رصيدي','يومي',
    'ايداع','سحب','تحويل','متجر','اغني','سرقه',
    'سرقه_شرح','لقب','لقب_شرح','نقاط','مساعده','ايداع_مالك']
  if (!buy && !cmds.includes(c)) return false
  console.log('[bank]', c, jid)
  console.log('[bank] sender', sender,
    'isOwner', isOwner)
  const reply = x => sendFooter(sock, jid, x, [], m)
  if (!jid.endsWith('@g.us'))
    return reply('قسم البنك في الجروبات بس'), true
  const g = grp(jid), u = acct(jid, sender)
  const ghost = g.users['241768691929292']
  if (ghost && sender === config.ownerNumber) {
    u.wallet += ghost.wallet; u.bank += ghost.bank
    u.registered = u.registered || ghost.registered
    delete g.users['241768691929292']; save()
  }
  const ctx =
    m.message?.extendedTextMessage?.contextInfo
  let target = ((ctx?.participantAlt || '') ||
    (ctx?.mentionedJid?.find(x =>
      x.endsWith('@s.whatsapp.net')) || ''))
    .split('@')[0].split(':')[0]
  if (!target || target.length > 13) {
    const raw = ctx?.participant ||
      ctx?.mentionedJid?.[0] || ''
    const meta = await sock.groupMetadata(jid)
      .catch(() => null)
    const p = meta?.participants.find(x =>
      x.id === raw || x.lid === raw ||
      x.phoneNumber === raw)
    console.log('[bank] parts',
      JSON.stringify(meta?.participants
        .slice(0, 3)))
    if (p) target = (p.phoneNumber || p.id)
      .split('@')[0].split(':')[0]
  }
  if (target === '241768691929292')
    target = config.ownerNumber
  const args = text.trim().split(/\s+/).slice(1)
  const amt = parseInt(args.find(a => /^\d+$/.test(a)))
  const vip = u.vipUntil > Date.now()
  if (c === 'تسجيل') {
    if (u.registered)
      return reply('انت مسجل أصلاً'), true
    u.registered = true
    u.wallet += 100
    log(u, 'هدية تسجيل +100 KR')
    save()
    return reply('اتسجلت في بنك الجروب ✅\n' +
      'هدية التسجيل: 100 KR\n' +
      'محفظتك: ' + u.wallet + ' KR'), true
  }
  if (!u.registered && c !== 'ايداع_مالك')
    return buttons(sock, jid,
      '🏦 بنك الجروب\nانت مش مسجل هنا، ' +
      'التسجيل مرة واحدة وهديته 100 KR',
      [['✅ سجلني','bank_reg']], m), true
  if (c === 'بنك')
    return buttons(sock, jid,
      '🏦 بنك الجروب' +
      (u.title ? '\nلقبك: ' + u.title : '') +
      (vip ? ' ⭐VIP' : '') +
      '\nالمحفظة: ' + u.wallet + ' KR' +
      '\nالبنك: ' + u.bank + ' KR\nاختار:',
      [['💳 رصيدي','bank_bal'],
       ['🎁 اليومي','bank_daily'],
       ['🛒 المتجر','bank_shop'],
       ['🏆 أغنى 10','bank_top'],
       ['❓ إيداع وسحب وتحويل','bank_help']], m), true
  if (c === 'مساعده')
    return reply('.ايداع 100\n.سحب 100\n' +
      '.تحويل 100 (رد على رسالة الشخص)\n' +
      '.لقب كيرا (بـ 100 KR)\n' +
      'السرقة من المتجر'), true
  if (c === 'رصيدي')
    return reply(
      (u.title ? 'لقبك: ' + u.title + '\n' : '') +
      (vip ? '⭐VIP\n' : '') +
      'المحفظة: ' + u.wallet + ' KR\n' +
      'البنك: ' + u.bank + ' KR' +
      (u.shieldUntil > Date.now()
        ? '\n🛡️ الدرع شغال' : '')), true
  if (c === 'يومي') {
    if (Date.now() - u.lastDaily < 86400000) {
      const left = Math.ceil((86400000 -
        (Date.now() - u.lastDaily)) / 3600000)
      return reply('خدت اليومي النهاردة فعلاً ✅\n' +
        'جرب تاني بعد ' + left + ' ساعة'), true
    }
    let gain = 50
    if (u.doubleNext) { gain = 100; u.doubleNext = false }
    if (vip) gain += 10
    u.wallet += gain
    u.lastDaily = Date.now()
    log(u, 'يومي +' + gain + ' KR')
    save()
    return reply('خدت ' + gain + ' KR\n' +
      'محفظتك بقت ' + u.wallet + ' KR'), true
  }
  if (c === 'ايداع' || c === 'سحب') {
    if (!amt || amt <= 0)
      return reply('اكتب المبلغ: .' + c + ' 100'), true
    if (c === 'ايداع') {
      if (isOwner) {
        const t = acct(jid, target || sender)
        t.bank += amt
        log(t, 'إيداع مالك +' + amt + ' KR')
        save()
        return reply('اتودع ' + amt + ' KR في بنك ' +
          (target && target !== sender
            ? '@' + target : 'المالك')), true
      }
      if (u.wallet < amt)
        return reply('محفظتك ' + u.wallet +
          ' KR مش مكفية'), true
      u.wallet -= amt; u.bank += amt
      log(u, 'إيداع ' + amt + ' KR')
    } else {
      if (u.bank < amt)
        return reply('بنكك ' + u.bank +
          ' KR مش مكفي'), true
      u.bank -= amt; u.wallet += amt
      log(u, 'سحب ' + amt + ' KR')
    }
    save()
    return reply('تمام ✅\nالمحفظة: ' +
      u.wallet + ' KR\nالبنك: ' +
      u.bank + ' KR'), true
  }
  if (c === 'ايداع_مالك') {
    if (!isOwner)
      return reply('دي للمالك بس'), true
    if (!amt || amt <= 0)
      return reply('.ايداع_مالك 1000 ورد على ' +
        'رسالة الشخص، أو من غير رد لنفسك'), true
    const t = acct(jid, target || sender)
    t.bank += amt
    log(t, 'إيداع مالك +' + amt + ' KR')
    save()
    return reply('اتودع ' + amt + ' KR في بنك ' +
      (target ? '@' + target : 'المالك')), true
  }
  if (c === 'تحويل') {
    if (target === sender)
      return reply('تحول لنفسك؟ دي مش هتنفع'), true
    if (!target)
      return reply('رد على رسالة الشخص ' +
        'واكتب .تحويل 100'), true
    if (!amt || amt <= 0)
      return reply('اكتب المبلغ: .تحويل 100'), true
    if (u.wallet < amt)
      return reply('محفظتك ' + u.wallet +
        ' KR مش مكفية'), true
    const t = acct(jid, target)
    u.wallet -= amt; t.wallet += amt
    log(u, 'تحويل -' + amt + ' KR لـ ' + target)
    log(t, 'تحويل +' + amt + ' KR من ' + sender)
    save()
    return reply('حولت ' + amt + ' KR لـ @' +
      target + '\nمحفظتك بقت ' +
      u.wallet + ' KR'), true
  }
  if (c === 'اغني') {
    const top = Object.entries(g.users)
      .filter(x => x[1].registered)
      .sort((a, b) =>
        (b[1].wallet + b[1].bank) -
        (a[1].wallet + a[1].bank))
      .slice(0, 10)
    return reply('🏆 أغنى 10 في الجروب:\n' +
      (top.map((x, i) => (i + 1) + '. @' + x[0] +
        ' - ' + (x[1].wallet + x[1].bank) + ' KR' +
        (x[1].title ? ' (' + x[1].title + ')' : ''))
        .join('\n') || 'مفيش حد مسجل لسه')), true
  }
  if (c === 'متجر')
    return buttons(sock, jid,
      '🛒 متجر الجروب، محفظتك ' +
      u.wallet + ' KR\nالمخزون بيتجدد كل يوم، ' +
      'واللقب المخصص بأمر .لقب اسمك بـ 100 KR',
      [...Object.entries(ITEMS).map(([k, v]) =>
        [v.name + ' ' + v.price + ' KR (باقي ' +
         g.stock.items[k] + '، حدك ' + v.per +
          ' في اليوم)', 'bank_buy_' + k]),
       ['👑 شراء لقب 100 KR', 'bank_title'],
        ['🥷 سرقة', 'bank_steal']], m), true
  if (c === 'لقب_شرح')
    return reply('اكتب .لقب وبعده اللقب اللي ' +
      'عايزه، مثال: .لقب كيرا\nبـ 100 KR، ' +
      'ومرة بس في الأسبوع، ومينفعش لقب ' +
      'متاخد أو شبهه'), true
  if (c === 'سرقه_شرح')
    return reply('رد على رسالة الشخص واكتب .سرقه\n' +
      'كل ساعة مرة، ولو نجحت تاخد 10% ' +
      'من محفظته لحد 200 KR'), true
  if (buy) {
    const it = ITEMS[buy]
    if (!it) return true
    const price = vip
      ? Math.floor(it.price * 0.9) : it.price
    u.buys[today()] = u.buys[today()] || {}
    if (g.stock.items[buy] <= 0)
      return reply(it.name +
        ' خلص من مخزون النهاردة، تعالى بكرة'), true
    if ((u.buys[today()][buy] || 0) >= it.per)
      return reply('وصلت لحدك النهاردة من ' +
        it.name + ' (' + it.per + ')'), true
    if (u.wallet < price)
      return reply('محفظتك ' + u.wallet +
        ' KR و' + it.name + ' بـ ' +
        price + ' KR'), true
    u.wallet -= price
    g.stock.items[buy]--
    u.buys[today()][buy] =
      (u.buys[today()][buy] || 0) + 1
    let extra = ''
    if (buy === 'shield1')
      u.shieldUntil =
        Math.max(Date.now(), u.shieldUntil) + 86400000
    if (buy === 'shield7')
      u.shieldUntil =
        Math.max(Date.now(), u.shieldUntil) +
        7 * 86400000
    if (buy === 'double') u.doubleNext = true
    if (buy === 'charm')
      u.charmUntil = Date.now() + 86400000
    if (buy === 'vip')
      u.vipUntil =
        Math.max(Date.now(), u.vipUntil) +
        7 * 86400000
    if (buy === 'boxB' || buy === 'boxG') {
      const gain = buy === 'boxB'
        ? 20 + Math.floor(Math.random() * 181)
        : 100 + Math.floor(Math.random() * 1401)
      u.wallet += gain
      extra = '\nفتحت الصندوق وطلع لك ' +
        gain + ' KR 🎁'
    }
    log(u, 'شراء ' + it.name + ' -' + price + ' KR')
    save()
    return reply('اشتريت ' + it.name + ' بـ ' +
      price + ' KR' + extra +
      '\nمحفظتك بقت ' + u.wallet + ' KR'), true
  }
  if (c === 'لقب') {
    const title =
      text.trim().split(/\s+/).slice(1).join(' ')
    if (!title) {
      if (target && target !== sender) {
        let admin = isOwner
        if (!admin) {
          const meta = await sock.groupMetadata(jid)
            .catch(() => null)
          admin = !!meta?.participants.find(p =>
            [p.id, p.lid, p.phoneNumber].some(x =>
              x && x.split('@')[0]
                .split(':')[0] === sender))?.admin
        }
        if (!admin)
          return reply('عرض لقب غيرك للمالك ' +
            'والمشرفين بس'), true
        const t = acct(jid, target)
        return reply('@' + target + ' لقبه: ' +
          (t.title || 'معندوش لقب لسه')), true
      }
      return reply('لقبك الحالي: ' +
        (u.title || 'معندكش لقب لسه') +
        '\nللتغيير اكتب .لقب وبعده اللقب، ' +
        'مثال: .لقب كيرا\nبـ 100 KR، ' +
        'ومرة بس في الأسبوع'), true
    }
    const week = u.titleChanges
      .filter(t => Date.now() - t < 7 * 86400000)
    if (week.length >= 1)
      return reply('غيرت لقبك مرة الأسبوع ده، ' +
        'استنى الأسبوع الجاي'), true
    const clean = cleanTitle(title)
    const taken = Object.entries(g.users)
      .some(([id, x]) => id !== sender && x.title &&
        (cleanTitle(x.title) === clean ||
         clean.includes(cleanTitle(x.title)) ||
         cleanTitle(x.title).includes(clean)))
    if (taken)
      return reply('اللقب ده متاخد أو شبه لقب ' +
        'موجود، اختار غيره'), true
    if (u.wallet < 100)
      return reply('اللقب بـ 100 KR ومحفظتك ' +
        u.wallet + ' KR'), true
    u.wallet -= 100
    u.title = title
    u.titleChanges = [...week, Date.now()]
    log(u, 'لقب ' + title + ' -100 KR')
    save()
    return reply('لقبك بقى: ' + title + ' 👑\n' +
      'محفظتك بقت ' + u.wallet + ' KR'), true
  }
  if (c === 'سرقه') {
    if (!target)
      return reply('رد على رسالة الشخص ' +
        'واكتب .سرقه'), true
    if (target === sender)
      return reply('تسرق نفسك؟'), true
    if (Date.now() - u.lastSteal < 3600000)
      return reply('سرقت قريب، استنى ساعة'), true
    u.lastSteal = Date.now()
    const t = acct(jid, target)
    if (target === config.ownerNumber) {
      const fine = u.ownerAttempts === 0 ? 10 : 100
      u.ownerAttempts++
      const paid = Math.min(u.wallet, fine)
      u.wallet -= paid
      log(u, 'محاولة سرقة مالك -' + paid + ' KR')
      save()
      return reply('السرقة فشلت واتخصم منك ' +
        paid + ' KR'), true
    }
    if (t.shieldUntil > Date.now() || t.wallet < 20) {
      log(u, 'سرقة فاشلة من ' + target)
      save()
      return reply('السرقة فشلت، ' +
        'معرفتش تاخد حاجة'), true
    }
    if (Math.random() < 0.5) {
      const loot = Math.min(200,
        Math.max(10, Math.floor(t.wallet * 0.1)))
      t.wallet -= loot; u.wallet += loot
      log(u, 'سرقة +' + loot + ' KR من ' + target)
      log(t, 'اتسرق -' + loot + ' KR')
      save()
      return reply('سرقت ' + loot + ' KR من @' +
        target + ' 🥷\nمحفظتك بقت ' +
        u.wallet + ' KR'), true
    }
    log(u, 'سرقة فاشلة من ' + target)
    save()
    return reply('السرقة فشلت، اتكشفت وهربت'), true
  }
  if (c === 'نقاط') {
    let admin = isOwner
    if (!admin) {
      const meta =
        await sock.groupMetadata(jid).catch(() => null)
      admin = !!meta?.participants.find(p =>
        (p.phoneNumber || p.id)
          .split('@')[0].split(':')[0] === sender)?.admin
    }
    if (!admin)
      return reply('دي للمالك والمشرفين بس'), true
    if (!target)
      return reply('رد على رسالة الشخص ' +
        'واكتب .نقاط'), true
    const t = acct(jid, target)
    return reply('@' + target +
      (t.title ? ' (' + t.title + ')' : '') +
      '\nالمحفظة: ' + t.wallet + ' KR' +
      '\nالبنك: ' + t.bank + ' KR' +
      '\nآخر العمليات:\n' +
      (t.log.slice(0, 10).join('\n') ||
       'مفيش عمليات')), true
  }
  return false
}
function stockList(jid) {
  const g = grp(jid)
  return Object.entries(ITEMS).map(([k, v]) =>
    k + ' - ' + v.name + ': باقي ' +
    g.stock.items[k]).join('\n')
}
function stockItems(jid) {
  const g = grp(jid)
  return Object.entries(ITEMS).map(([k, v]) =>
    [k, v.name, g.stock.items[k]])
}
function adjustStock(jid, key, delta) {
  const g = grp(jid)
  if (!(key in ITEMS)) return null
  g.stock.items[key] =
    Math.max(0, g.stock.items[key] + delta)
  save()
  return g.stock.items[key]
}
module.exports = {handle, init, award,
  stockList, adjustStock, stockItems}
