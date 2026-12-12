const { sendFooter, proto } = require('./lib')
const config = require('./config')
const { generateWAMessageFromContent } = require('@whiskeysockets/baileys')
let db = {groups:{}}, save = () => {}
const spam = {}
function init(d,s){ db=d; db.groups=db.groups||{}; save=s }
const grp = jid => db.groups[jid] = db.groups[jid] || {warns:{},banned:[],antiLink:false,antiSpam:false,welcomeOn:true,byeOn:true}
const normalizeAr = s => (s||'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
const num = j => (j||'').split('@')[0].split(':')[0]
async function buttons(sock,jid,text,btns,mentions,quoted){
  const msg=generateWAMessageFromContent(jid,{viewOnceMessage:{message:{interactiveMessage:proto.Message.InteractiveMessage.create({
    body:proto.Message.InteractiveMessage.Body.create({text}),
    footer:proto.Message.InteractiveMessage.Footer.create({text:config.footer}),
    header:proto.Message.InteractiveMessage.Header.create({title:config.botName,hasMediaAttachment:false}),
    contextInfo:proto.ContextInfo.create({mentionedJid:mentions||[],stanzaId:quoted?.key?.id,participant:quoted?.key?.participant,quotedMessage:quoted?.message}),
    nativeFlowMessage:proto.Message.InteractiveMessage.NativeFlowMessage.create({buttons:btns.map(b=>({name:'quick_reply',buttonParamsJson:JSON.stringify({display_text:b[0],id:b[1]})}))})
  })}}},{})
  await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]})
  console.log('[admin] buttons sent')
}
async function meta(sock,jid){ try{return await sock.groupMetadata(jid)}catch{return null} }
function findP(md,id,sender){ return md?.participants.find(p=>num(p.id)===num(id)||num(p.phoneNumber)===num(sender)||num(p.id)===sender) }
const isAdminP = p => p && (p.admin==='admin'||p.admin==='superadmin')

async function handle(sock,m,text,cmd,sender,jid){ console.log('[admin]',cmd,jid)
  const btnMap={adm_lock:'قفل',adm_open:'فتح',adm_all:'الكل',adm_hidden:'مخفي',adm_admins:'المشرفين',adm_link:'منع_روابط',adm_spam:'منع_سبام',adm_welcome:'ترحيب',adm_bye:'وداع',adm_help:'مساعده_اداره'}
  if(btnMap[cmd.replace('.','')]){ cmd='.'+btnMap[cmd.replace('.','')]; text=cmd } else if(false){ cmd='.'+btnMap[cmd]; text=cmd }
  if(cmd==='.admin'||cmd==='admin'){ cmd='.الاداره'; text=cmd }
  if(!jid.endsWith('@g.us')){
    if(/^\.(طرد|حظر|ترقية|تنزيل|قفل|فتح|الكل|مخفي|تحذير|المشرفين|ترحيب|وداع|منع_روابط|منع_سبام|الادارة)/.test(cmd))
      return sendFooter(sock,jid,'🛡️ أوامر الإدارة بتشتغل في الجروبات بس، اكتبها جوه الجروب',null,m),true
    return false
  }
  const g=grp(jid)
  const ctx=m.message?.extendedTextMessage?.contextInfo
  const target=ctx?.mentionedJid?.[0]||ctx?.participant
  const reply=t=>sendFooter(sock,jid,t,[m.key.participant||jid],m)
  if(!cmd.startsWith('.') && (g.antiLink||g.antiSpam)){
    const md=await meta(sock,jid)
    if(!isAdminP(findP(md,m.key.participant,sender))){
      const bad=g.antiLink && /(https?:\/\/|chat\.whatsapp\.com|www\.)/i.test(text)
      const k=jid+sender
      spam[k]=(spam[k]||[]).filter(t=>Date.now()-t<5000); spam[k].push(Date.now())
      if(bad || (g.antiSpam && spam[k].length>5)){
        await sock.sendMessage(jid,{delete:m.key}).catch(()=>{})
        g.warns[sender]=(g.warns[sender]||0)+1; save()
        await reply('⚠️ رسالتك اتمسحت، تحذير '+g.warns[sender]+'/3')
        if(g.warns[sender]>=3){ g.warns[sender]=0; save(); await sock.groupParticipantsUpdate(jid,[m.key.participant],'remove').catch(()=>{}) }
        return true
      }
    }
  }
  if(!cmd.startsWith('.')) return false
  const c=normalizeAr(cmd.slice(1).split(/\s+/)[0]), arg=text.trim().split(/\s+/).slice(1).join(' ')
  const cmds=['طرد','حظر','فك_حظر','ترقية','تنزيل','قفل','فتح','حذف','الكل','مخفي','تحذير','المشرفين','اسم_الجروب','وصف_الجروب','ترحيب','وداع','منع_روابط','منع_سبام','الاداره','مساعده_اداره']
  if(!cmds.includes(c)) return false
  const md=await meta(sock,jid); console.log('[admin] meta',!!md,'cmd',c)
  if(!md) return reply('مش قادر أجيب بيانات الجروب'),true
  const me=md.participants.find(x=>num(x.id)===num(sock.user.id)||num(x.id)===num(sock.user.lid)), you=findP(md,m.key.participant,sender)
  if(c==='الاداره') return buttons(sock,jid,'🛡️ قسم الإدارة، اختار:',[['🔒 قفل الجروب','adm_lock'],['🔓 فتح الجروب','adm_open'],['📢 منشن الكل','adm_all'],['👻 منشن مخفي','adm_hidden'],['👑 المشرفين','adm_admins'],['🔗 منع الروابط','adm_link'],['🚫 منع السبام','adm_spam'],['👋 الترحيب','adm_welcome'],['🚪 الوداع','adm_bye'],['❓ أوامر بالمنشن','adm_help']],[m.key.participant||jid],m),true
  if(c==='مساعده_اداره') return reply('دي بتتكتب ومنشن الشخص أو رد على رسالته:\n.طرد @شخص\n.حظر @شخص\n.فك_حظر @شخص\n.ترقية @شخص\n.تنزيل @شخص\n.تحذير @شخص\n.حذف (رد على الرسالة)\n.اسم_الجروب الاسم\n.وصف_الجروب الوصف'),true
  console.log('[admin] me id',sock.user.id,'lid',sock.user.lid,'found',me&&me.id,me&&me.admin);console.log('[admin] participants',md.participants.map(p=>p.id+'|'+(p.phoneNumber||'')+'|'+(p.admin||'-')).join(' , '));if(!isAdminP(you)) return reply('الأمر ده للمشرفين بس'),true
  if(!isAdminP(me)) return reply('خليني مشرف الأول عشان أقدر أنفذ'),true
  if(['طرد','حظر','فك_حظر','ترقية','تنزيل','تحذير'].includes(c) && !target) return reply('منشن الشخص أو رد على رسالته'),true
  const tNum=num(findP(md,target,'')?.phoneNumber||target)
  try{
    if(c==='طرد'){ await sock.groupParticipantsUpdate(jid,[target],'remove'); return reply('تم طرد @'+tNum),true }
    if(c==='حظر'){ if(!g.banned.includes(tNum))g.banned.push(tNum); save(); await sock.groupParticipantsUpdate(jid,[target],'remove'); return reply('اتحظر @'+tNum),true }
    if(c==='فك_حظر'){ g.banned=g.banned.filter(x=>x!==tNum); save(); return reply('اتفك حظر @'+tNum),true }
    if(c==='ترقية'){ await sock.groupParticipantsUpdate(jid,[target],'promote'); return reply('بقى مشرف @'+tNum),true }
    if(c==='تنزيل'){ await sock.groupParticipantsUpdate(jid,[target],'demote'); return reply('اتشال إشراف @'+tNum),true }
    if(c==='تحذير'){ g.warns[tNum]=(g.warns[tNum]||0)+1; save()
      if(g.warns[tNum]>=3){ g.warns[tNum]=0; save(); await sock.groupParticipantsUpdate(jid,[target],'remove'); return reply('@'+tNum+' وصل 3 تحذيرات واتطرد'),true }
      return reply('تحذير @'+tNum+' ('+g.warns[tNum]+'/3)'),true }
    if(c==='قفل'){ await sock.groupSettingUpdate(jid,'announcement'); return reply('اتقفل الجروب، المشرفين بس يكتبوا'),true }
    if(c==='فتح'){ await sock.groupSettingUpdate(jid,'not_announcement'); return reply('اتفتح الجروب للكل'),true }
    if(c==='حذف'){ if(!ctx?.stanzaId) return reply('رد على الرسالة اللي عايز تمسحها'),true
      await sock.sendMessage(jid,{delete:{remoteJid:jid,id:ctx.stanzaId,participant:ctx.participant,fromMe:false}}); return true }
    if(c==='الكل'||c==='مخفي'){ const ids=md.participants.map(p=>p.id)
      await sendFooter(sock,jid,c==='الكل'?md.participants.map(p=>'@'+num(p.phoneNumber||p.id)).join(' '):(arg||'📢'),ids,m); return true }
    if(c==='المشرفين') return reply('مشرفين الجروب:\n'+md.participants.filter(isAdminP).map(p=>'@'+num(p.phoneNumber||p.id)).join('\n')),true
    if(c==='اسم_الجروب'){ if(!arg) return reply('اكتب الاسم بعد الأمر'),true; await sock.groupUpdateSubject(jid,arg); return reply('اتغير اسم الجروب'),true }
    if(c==='وصف_الجروب'){ if(!arg) return reply('اكتب الوصف بعد الأمر'),true; await sock.groupUpdateDescription(jid,arg); return reply('اتغير وصف الجروب'),true }
    if(c==='منع_روابط'||c==='منع_سبام'){ const k=c==='منع_روابط'?'antiLink':'antiSpam'; g[k]=arg!=='ايقاف'; save()
      return reply((c==='منع_روابط'?'منع الروابط ':'منع السبام ')+(g[k]?'اشتغل ✅ (لإيقافه اكتب .'+c+' ايقاف)':'اتقفل')),true }
    if(c==='ترحيب'||c==='وداع'){ const k=c==='ترحيب'?'welcome':'bye', on=k+'On'
      if(!arg) return reply('رسالة ال'+c+' الحالية:\n'+(g[k]||(c==='ترحيب'?'أهلاً بيك @user في @group 👋':'مع السلامة @user 👋'))+'\nالحالة: '+(g[on]?'شغالة':'مقفولة')+'\nللتغيير: .'+c+' رسالتك واستخدم @user و @group'),true
      if(arg==='ايقاف'||arg==='تشغيل'){ g[on]=arg==='تشغيل'; save(); return reply('ال'+c+' '+(g[on]?'اشتغل':'اتقفل')),true }
      g[k]=arg; g[on]=true; save(); return reply('اتغيرت رسالة ال'+c+' ✅'),true }
  }catch(e){ return reply('حصلت مشكلة: '+e.message),true }
  return false
}
async function onParticipants(sock,{id,participants,action}){
  const g=grp(id), md=await meta(sock,id)
  for(const p of participants){
    const pid=typeof p==='string'?p:p.id, pn=num(findP(md,pid,'')?.phoneNumber||pid)
    if(action==='add' && g.banned.includes(pn)){ await sock.groupParticipantsUpdate(id,[pid],'remove').catch(()=>{}); continue }
    if(action==='add' && g.welcomeOn!==false) await sendFooter(sock,id,(g.welcome||'أهلاً بيك @user في @group 👋').replaceAll('@user','@'+pn).replaceAll('@group',md?.subject||''),[pid])
    if(action==='remove' && g.byeOn!==false) await sendFooter(sock,id,(g.bye||'مع السلامة @user 👋').replaceAll('@user','@'+pn).replaceAll('@group',md?.subject||''),[pid])
  }
}
module.exports={handle,onParticipants,init}
