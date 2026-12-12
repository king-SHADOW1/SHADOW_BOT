const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, proto, generateWAMessageFromContent, downloadMediaMessage } = require('@whiskeysockets/baileys')
const pino = require('pino'), fs = require('fs')
const config = require('./config')
const { sendMenu, sendSections } = require('./menu')
const { startSub } = require('./sub')
const { sendFooter } = require('./lib')
const games = require('./games')
const bank = require('./bank')
const admin = require('./admin')
const owner = require('./owner')
const cleanId=x=>x?String(x).split('@')[0].split(':')[0]:''
const startTime = Date.now()
const banner=()=>console.log(`
███████╗██╗  ██╗ █████╗ ██████╗  ██████╗ ██╗    ██╗
██╔════╝██║  ██║██╔══██╗██╔══██╗██╔═══██╗██║    ██║
███████╗███████║███████║██║  ██║██║   ██║██║ █╗ ██║
╚════██║██╔══██║██╔══██║██║  ██║██║   ██║██║███╗██║
███████║██║  ██║██║  ██║██████╔╝╚██████╔╝╚███╔███╔╝
╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═════╝  ╚═════╝  ╚══╝╚══╝
        𝑠ℎ𝑎𝑑𝑜𝑤 𝑏𝑜𝑡 𝑓𝑟𝑜𝑚 𝑑𝑖𝑣 𝗞𝗜𝗥𝗔
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
process.on('unhandledRejection',e=>console.log('خطأ عدى:',e.message))
let db = fs.existsSync('database.json') ? JSON.parse(fs.readFileSync('database.json')) : { users:{}, banned:[], premium:[] }
games.init(db,()=>save()); admin.init(db,()=>save()); bank.init(db,()=>save()); owner.init(db,()=>save()); const save = () => fs.writeFileSync('database.json', JSON.stringify(db,null,2))
const user = id => db.users[id] ||= { money:100, lastDaily:0 }

function cleanup(manual){let n=0;try{for(const f of fs.readdirSync('tmp')){fs.unlinkSync('tmp/'+f);n++}}catch{} if(global.gc)global.gc(); const mb=Math.round(process.memoryUsage().rss/1048576); console.log('🧹 تنضيف:',n,'ملف مؤقت | الرام',mb,'MB'); return '🧹 اتنضف '+n+' ملف مؤقت\n💾 الرام دلوقتي: '+mb+' MB'}
setInterval(()=>cleanup(),6*60*60*1000)
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({ version, auth:state, logger:pino({level:'silent'}), syncFullHistory:false, markOnlineOnConnect:false, browser:['Ubuntu','Chrome','20.0.04'] })
  sock.ev.on('creds.update', saveCreds)
  if (!sock.authState.creds.registered) setTimeout(async()=>{
    console.log('كود الربط:', await sock.requestPairingCode(config.botNumber, config.pairingCode))
  },3000)
  sock.ev.on('connection.update', ({connection,lastDisconnect})=>{
    if(connection==='open'){ banner();console.log('✅ البوت اشتغل وجاهز'); sock.newsletterMetadata('invite','0029Vb9atS33GJOz0HNZnx2O').then(m=>{config.newsletterJid=m.id;console.log('📢 القناة مربوطة:',m.id)}).catch(e=>console.log('[channel] معرفتش اجيب الرقم',e.message))
      try{
 for(const num of fs.readdirSync('session-sub')) startSub(num,sock,num+'@s.whatsapp.net',true) }catch{} }
    if(connection==='close' && lastDisconnect?.error?.output?.statusCode!==DisconnectReason.loggedOut) start()
  })

  sock.ev.on('group-participants.update', u => admin.onParticipants(sock, u))
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m=messages[0]; if(!m.message||m.key.fromMe) return
    const jid=m.key.remoteJid; if(jid.endsWith('@newsletter')){ console.log('[channel]',jid); return } const _jid=jid, sender=((m.key.participantAlt||m.key.remoteJidAlt||m.key.participant||jid)).split('@')[0].split(':')[0]
    const isOwner=sender===config.ownerNumber || sender.includes('241768691929292')
    let text=m.message.conversation||m.message.extendedTextMessage?.text||''
    const p=m.message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
    if(p){try{text='.'+JSON.parse(p).id}catch{}}
    const btn=m.message.templateButtonReplyMessage?.selectedId||m.message.listResponseMessage?.singleSelectReply?.selectedRowId
    if(btn) text='.'+btn
    const quotedBy=m.message.templateButtonReplyMessage?.contextInfo?.participant||m.message.interactiveResponseMessage?.contextInfo?.participant
    if(btn||p){ const me=[config.botNumber,cleanId(sock.user?.id),cleanId(sock.user?.lid)]; if(quotedBy && !me.includes(cleanId(quotedBy))) return }
    const cmd=text.trim(), args=cmd.split(/\s+/).slice(1)
    if(text) console.log('\n['+new Date().toLocaleTimeString('ar-EG')+'] '+(jid.endsWith('@g.us')?'👥 جروب':'💬 خاص')+' | '+sender+'\n> '+text)
    const replyAll=t=>{console.log('↩️ رد البوت:',String(t).split('\n')[0]);return sendFooter(sock,jid,t,[m.key.participant||jid],m)}
      const reply=replyAll

    if(jid.endsWith('@g.us') && /(https?:\/\/|whatsapp\.com\/|wa\.me\/|t\.me\/|bit\.ly\/)/i.test(text) && !isOwner){
      try{
        const meta=await sock.groupMetadata(jid)
        const me=meta.participants.find(x=>[x.id,x.lid,x.phoneNumber].some(v=>v&&(v===sock.user.id||v===sock.user.lid)))
        const senderInfo=meta.participants.find(x=>[x.id,x.lid,x.phoneNumber].includes(m.key.participant||jid))
        if(me?.admin && !senderInfo?.admin){
          await sock.sendMessage(jid,{delete:m.key})
          await sendFooter(sock,jid,'ممنوع الروابط هنا يا @'+sender+' ⚠️',[m.key.participant||jid])
          return
        }
      }catch(e){console.log(e)}
    }
    if(db.banned.includes(sender)&&!isOwner) return
    try{
      if(await admin.handle(sock,m,text,cmd,sender,jid)) return
      if(await bank.handle(sock,m,text,cmd,sender,jid,isOwner)) return
      if(await games.handle(sock,m,text,cmd,sender,jid,isOwner,m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0])) return
      if(cmd==='.sections') return sendSections(sock,jid)
      if(cmd.includes('اوامر')||cmd==='.menu') return sendMenu(sock,jid)
      if(cmd==='.developer'){ const up=Math.floor((Date.now()-startTime)/1000); const t=(up>=86400?Math.floor(up/86400)+' يوم و':'')+(up>=3600?Math.floor(up%86400/3600)+' ساعة و':'')+Math.floor(up%3600/60)+' دقيقة'; const txt='👨‍💻 معلومات عن المطور\n━━━━━━━━━━\n👑 الاسم: '+config.ownerName+'\n🤖 البوت: '+config.botName+'\n⏱️ شغال من: '+t+'\n👥 المستخدمين: '+Object.keys(db.users).length+'\n🏘️ الجروبات: '+Object.keys(db.groups||{}).length+'\n💎 البريميوم: '+(db.premium||[]).length; const msg=generateWAMessageFromContent(jid,{viewOnceMessage:{message:{interactiveMessage:proto.Message.InteractiveMessage.create({body:proto.Message.InteractiveMessage.Body.create({text:txt}),footer:proto.Message.InteractiveMessage.Footer.create({text:config.footer}),header:proto.Message.InteractiveMessage.Header.create({title:config.botName,hasMediaAttachment:false}),nativeFlowMessage:proto.Message.InteractiveMessage.NativeFlowMessage.create({buttons:[{name:'cta_url',buttonParamsJson:JSON.stringify({display_text:'💬 شات المطور',url:'https://wa.me/'+config.ownerNumber,merchant_url:'https://wa.me/'+config.ownerNumber})},{name:'cta_url',buttonParamsJson:JSON.stringify({display_text:'📢 قناة المطور',url:config.channelUrl,merchant_url:config.channelUrl})},{name:'cta_url',buttonParamsJson:JSON.stringify({display_text:'🏘️ جروب البوت 1',url:config.group1Url,merchant_url:config.group1Url})},{name:'cta_url',buttonParamsJson:JSON.stringify({display_text:'🏘️ جروب البوت 2',url:config.group2Url,merchant_url:config.group2Url})}]})})}}},{}); await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]}); return }
      if(cmd==='.install'||cmd.startsWith('.تنصيب')) return reply('🛠️ جاري الصيانة\n\nتنصيب البوتات الفرعية متوقف مؤقتاً، هنرجع قريب إن شاء الله')
      if(cmd.startsWith('.تنصيب')){
        const num=(args[0]||'').replace(/[^0-9]/g,'')
        if(num.length<10) return reply('اكتب رقمك صح بكود الدولة: .تنصيب 2010xxxxxxxx')
        if(num!==sender && !isOwner) return reply('تقدر تنصب برقمك انت بس 🔒\nاكتب رقمك اللي بتكلمني منه: .تنصيب '+sender)
        await reply('بجهز البوت لرقمك '+num+' استنى ثواني...')
        return startSub(num, sock, jid)
      }
      if(cmd==='.games') return games.menu(sock,jid)
      if(cmd==='.anime') return reply('الأنمي 🎌\n\n.انمي - صورة أنمي عشوائية قريباً')
      if(cmd==='.admin') return reply('الإدارة 👑\n\n.طرد @شخص\n.ترقية @شخص\n.تنزيل @شخص\n.قفل - قفل الجروب\n.فتح - فتح الجروب')
      if(await owner.handle(sock,m,cmd,sender,jid,isOwner)) return
      if(cmd==='.حظ') return reply('حظك النهاردة: '+Math.floor(Math.random()*101)+'% 🍀')
      if(cmd==='.عملة') return reply(Math.random()<.5?'ملك 👑':'كتابة ✍️')
      if(cmd==='.حالة') return reply('البوت شغال ✅\nالمطور: '+config.ownerName)
      if(!isOwner) return
      if(cmd.startsWith('.صورة')||cmd.startsWith('.صوره')){
        const ctx=m.message.extendedTextMessage?.contextInfo
        let target=ctx?.mentionedJid?.[0]||ctx?.participant||(args[0]?args[0].replace(/[^0-9]/g,'')+'@s.whatsapp.net':null)
        if(!target) return reply('اعمل منشن لشخص أو ريبلاي على رسالته: .صورة @شخص')
        try{
          const url=await sock.profilePictureUrl(target,'image')
          const {prepareWAMessageMedia}=require('@whiskeysockets/baileys')
          const media=await prepareWAMessageMedia({image:{url}},{upload:sock.waUploadToServer})
          const msg=generateWAMessageFromContent(jid,{viewOnceMessage:{message:{interactiveMessage:proto.Message.InteractiveMessage.create({
            body:proto.Message.InteractiveMessage.Body.create({text:'🖼️ صورة @'+target.split('@')[0]}),
            footer:proto.Message.InteractiveMessage.Footer.create({text:config.footer}),
            header:proto.Message.InteractiveMessage.Header.create({title:config.botName,hasMediaAttachment:true,imageMessage:media.imageMessage}),
            contextInfo:proto.ContextInfo.create({forwardingScore:999,isForwarded:true,mentionedJid:[target],
              forwardedNewsletterMessageInfo:config.newsletterJid?{newsletterJid:config.newsletterJid,serverMessageId:1,newsletterName:config.newsletterName}:undefined}),
            nativeFlowMessage:proto.Message.InteractiveMessage.NativeFlowMessage.create({buttons:[]})
          })}}},{})
          await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]})
        }catch{ return reply('الشخص ده مخفي صورته أو معندوش صورة 🔒') }
        return
      }
      if(cmd==='.وضع خاص'){config.mode='private';return reply('وضع خاص، هرد عليك انت بس')}
      if(cmd==='.وضع عام'){config.mode='public';return reply('وضع عام، هرد على الكل')}

      const mentioned=m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];const target=(mentioned||args[0]||'').replace(/[^0-9]/g,'')
      if(cmd.startsWith('.حظر')){
        if(!target) return reply('اعمل منشن أو اكتب الرقم: .حظر @شخص')
        if(!db.banned.includes(target)) db.banned.push(target)
        save(); return reply('اتحظر '+target+' 🚫 مش هرد عليه تاني')
      }
      if(cmd.startsWith('.فك حظر')){
        db.banned=db.banned.filter(x=>x!==target); save(); return reply('اتفك حظر '+target+' ✅')
      }
      if(cmd.startsWith('.بريميوم')){
        if(!target) return reply('اعمل منشن أو اكتب الرقم: .بريميوم @شخص')
        if(!db.premium.includes(target)) db.premium.push(target)
        const u=user(target); u.money+=500; save(); return reply('بقى بريميوم 👑 وخد 500 KR')
      }
      if(cmd.startsWith('.شيل بريميوم')){
        db.premium=db.premium.filter(x=>x!==target); save(); return reply('اتشال البريميوم من '+target)
      }
      if(cmd.startsWith('.اذاعة')){
        const msgText=cmd.replace('.اذاعة','').trim()
        if(!msgText) return reply('اكتب الرسالة بعد الأمر: .اذاعة أهلاً بالكل')
        const groups=Object.keys(await sock.groupFetchAllParticipating())
        await reply('ببعت الإذاعة لـ '+groups.length+' جروب...')
        for(const g of groups){
          await sendFooter(sock,g,'📢 إذاعة من المطور\n\n'+msgText)
          await new Promise(r=>setTimeout(r,3000))
        }
        return reply('خلصت الإذاعة ✅')
      }

      if(cmd==='.تنضيف') return reply(cleanup(true))
      if(cmd==='.اعادة'){await reply('بعيد التشغيل...');process.exit(0)}
    }catch(e){console.log(e);reply('حصل خطأ، كلم المطور')}
  })
}
start()
