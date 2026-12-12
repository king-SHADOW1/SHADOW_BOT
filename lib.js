const { proto, generateWAMessageFromContent } = require('@whiskeysockets/baileys')
const config = require('./config')
async function sendFooter(sock, jid, text, mentions, quoted) {
  const ctx = proto.ContextInfo.create({
    forwardingScore: 999, isForwarded: true,
    forwardedNewsletterMessageInfo: config.newsletterJid ? {
      newsletterJid: config.newsletterJid, serverMessageId: 1,
      newsletterName: config.newsletterName } : undefined,
    mentionedJid: mentions || []
  })
  const msg = generateWAMessageFromContent(jid, { viewOnceMessage: { message: {
    interactiveMessage: proto.Message.InteractiveMessage.create({
      body: proto.Message.InteractiveMessage.Body.create({ text }),
      footer: proto.Message.InteractiveMessage.Footer.create({ text: config.footer }),
      header: proto.Message.InteractiveMessage.Header.create({ title: config.botName, hasMediaAttachment: false }),
      contextInfo: ctx,
      nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({ buttons: [] })
    }) } } }, {})
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id,
    additionalNodes: [{ tag:'biz', attrs:{}, content:[{ tag:'interactive', attrs:{type:'native_flow',v:'1'},
      content:[{ tag:'native_flow', attrs:{v:'9',name:'mixed'} }] }] }] })
    .catch(async e => { console.log('[footer] رجعنا للنص العادي:', e.message)
      const m2 = generateWAMessageFromContent(jid, { extendedTextMessage:
        proto.Message.ExtendedTextMessage.create({ text: text+'\n\n_'+config.footer+'_', contextInfo: ctx }) }, {})
      await sock.relayMessage(jid, m2.message, { messageId: m2.key.id }).catch(()=>{}) })
}
module.exports = { sendFooter, proto }
