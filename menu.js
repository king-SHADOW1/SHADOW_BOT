const { proto, generateWAMessageFromContent, prepareWAMessageMedia } = require('@whiskeysockets/baileys')
const fs = require('fs')
let menuMedia = null
const config = require('./config')

async function sendMenu(sock, jid) {
  if (!menuMedia && fs.existsSync('menu.jpg')) {
    try { menuMedia = await prepareWAMessageMedia({ image: fs.readFileSync('menu.jpg') }, { upload: sock.waUploadToServer }) }
    catch(e) { console.log('[menu] الصورة ما اترفعتش:', e.message) }
  }
  const msg = generateWAMessageFromContent(jid, {
    viewOnceMessage: { message: {
      interactiveMessage: proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body.create({ text: config.welcomeText }),
        footer: proto.Message.InteractiveMessage.Footer.create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header.create(menuMedia ? { title: config.botName, hasMediaAttachment: true, imageMessage: menuMedia.imageMessage } : { title: config.botName, hasMediaAttachment: false }),
        contextInfo: proto.ContextInfo.create({
          forwardingScore: 999, isForwarded: true,
          forwardedNewsletterMessageInfo: config.newsletterJid ? {
            newsletterJid: config.newsletterJid,
            serverMessageId: 1,
            newsletterName: config.newsletterName } : undefined }),
        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
          buttons: [
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '📂 الأقسام', id: 'sections' }) },
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '👨‍💻 معلومات عن المطور', id: 'developer' }) },
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '🤖 تنصيب', id: 'install' }) }
          ]
        })
      }) }} }, {})
  await sock.relayMessage(jid, msg.message,
    { messageId: msg.key.id, additionalNodes: [{ tag:'biz', attrs:{}, content:[{ tag:'interactive', attrs:{type:'native_flow', v:'1'}, content:[{ tag:'native_flow', attrs:{v:'9', name:'mixed'} }] }] }] })
}

async function sendSections(sock, jid) {
  const msg = generateWAMessageFromContent(jid, {
    viewOnceMessage: { message: {
      interactiveMessage: proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body.create({ text: '📂 اختر قسم' }),
        footer: proto.Message.InteractiveMessage.Footer.create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header.create({ title: config.botName, hasMediaAttachment: false }),
        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
          buttons: [{ name: 'single_select', buttonParamsJson: JSON.stringify({
            title: '📂 الأقسام',
            sections: [{ title: 'اختر قسم', rows: [{"header":"الألعاب 🎮","title":"قائمة الألعاب","description":"أوامر الألعاب","id":"games"},{"header":"الأنمي","title":"قائمة الأنمي","description":"أوامر الأنمي","id":"anime"},{"header":"الإدارة 👑","title":"قائمة الإدارة","description":"أوامر الإدارة","id":"admin"},{"header":"البنك KR","title":"قائمة البنك","description":"رصيدك ونقاطك","id":"bank"},{"header":"المالك 👑","title":"قسم المالك","description":"للمالك فقط","id":"owner"}] }]
          })}]
        })
      }) }} }, {})
  await sock.relayMessage(jid, msg.message,
    { messageId: msg.key.id, additionalNodes: [{ tag:'biz', attrs:{}, content:[{ tag:'interactive', attrs:{type:'native_flow', v:'1'}, content:[{ tag:'native_flow', attrs:{v:'9', name:'mixed'} }] }] }] })
}

async function sendInstall(sock, jid) {
  const text = "تنصيب بوت فرعي 🤖\n\nكود الربط بتاعك هو: *" + config.pairingCode + "*\n\nواتساب > الأجهزة المرتبطة > ربط جهاز > ربط برقم الهاتف، واكتب الكود\n\n" + config.footer
  const msg = generateWAMessageFromContent(jid, {
    viewOnceMessage: { message: {
      interactiveMessage: proto.Message.InteractiveMessage.create({
        body: proto.Message.InteractiveMessage.Body.create({ text }), footer: proto.Message.InteractiveMessage.Footer.create({ text: config.footer }),
        header: proto.Message.InteractiveMessage.Header.create({ title: config.botName, hasMediaAttachment: false }),
        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
          buttons: [{ name: "cta_copy", buttonParamsJson: JSON.stringify({ display_text: "نسخ الكود", copy_code: config.pairingCode }) }]
        })
      })
    }}
  }, {})
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: [{ tag:'biz', attrs:{}, content:[{ tag:'interactive', attrs:{type:'native_flow', v:'1'}, content:[{ tag:'native_flow', attrs:{v:'9', name:'mixed'} }] }] }] })
}

module.exports = { sendMenu, sendInstall, sendSections }
