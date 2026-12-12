const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const pino = require('pino'), fs = require('fs')
const config = require('./config')
const { sendMenu } = require('./menu')
const { sendFooter } = require('./lib')
const subs = {}
const cleanId=x=>x?String(x).split('@')[0].split(':')[0]:''

async function startSub(number, mainSock, chatJid, silent) {
  if (subs[number]) return sendFooter(mainSock,chatJid,'رقمك متنصب أصلاً ✅')
  const dir = 'session-sub/' + number
  fs.mkdirSync(dir,{recursive:true})
  const { state, saveCreds } = await useMultiFileAuthState(dir)
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({ version, auth:state, logger:pino({level:'silent'}), syncFullHistory:false, markOnlineOnConnect:false, browser:['Ubuntu','Chrome','20.0.04'] })
  subs[number] = sock
  sock.ev.on('creds.update', saveCreds)
  if (!sock.authState.creds.registered) setTimeout(async()=>{
    try{
      const code = await sock.requestPairingCode(number, config.pairingCode)
      await sendFooter(mainSock,chatJid,'كود ربط رقمك '+number+' هو:\n\n*'+code+'*\n\nواتساب > الأجهزة المرتبطة > ربط جهاز > ربط برقم الهاتف، ودخل الكود بسرعة قبل ما يخلص وقته')
    }catch(e){
      delete subs[number]
      await sendFooter(mainSock,chatJid,'معرفتش أطلب كود لرقمك، اتأكد الرقم صح بكود الدولة من غير + ومن غير مسافات، وجرب تاني')
    }
  },3000)
  sock.ev.on('connection.update', async ({connection,lastDisconnect})=>{
    if(connection==='open' && !silent) await sendFooter(mainSock,chatJid,'مبروك 🎉 البوت اشتغل على رقمك '+number+'\nابعت لنفسك .اوامر وجرب').catch(()=>{})
    if(connection==='close'){
      delete subs[number]
      if(lastDisconnect?.error?.output?.statusCode===DisconnectReason.loggedOut) fs.rmSync(dir,{recursive:true,force:true})
      else startSub(number, mainSock, chatJid, silent)
    }
  })
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m=messages[0]; if(!m.message) return
    const jid=m.key.remoteJid
    let text=m.message.conversation||m.message.extendedTextMessage?.text||''
    const p=m.message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
    if(p){try{text='.'+JSON.parse(p).id}catch{}}
    const btn=m.message.templateButtonReplyMessage?.selectedId
    if(btn) text='.'+btn
    const senderNum=((m.key.participantAlt||m.key.remoteJidAlt||m.key.participant||jid)).split('@')[0]
    if(senderNum===config.botNumber) return
    const quotedBy=m.message.templateButtonReplyMessage?.contextInfo?.participant||m.message.interactiveResponseMessage?.contextInfo?.participant
    if(btn||p){ const me=[number,cleanId(sock.user?.id),cleanId(sock.user?.lid)]; if(quotedBy && !me.includes(cleanId(quotedBy))) return }
    if(text.trim().includes('اوامر')||text.trim()==='.menu') return sendMenu(sock,jid)
  })
}
module.exports = { startSub }
