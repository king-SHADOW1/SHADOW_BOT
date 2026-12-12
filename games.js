const { sendFooter } = require('./lib')
const config = require('./config')
const { proto, generateWAMessageFromContent } = require('@whiskeysockets/baileys')
const games = {}
const registry = {}
const anime = ['ناروتو','ساسكي','ساكورا','كاكاشي','ايتاتشي','لوفي','زورو','سانجي','نامي','تشوبر','ايرين','ميكاسا','ليفاي','ارمين','تانجيرو','نيزوكو','زينيتسو','اينوسكي','غوكو','فيجيتا','غوهان','بيكولو','يوجي','ميغومي','نوبارا','غوجو','سوكونا','ديكو','باكوغو','تودوروكي','لايت','ريوك','كيلوا','غون','كورابيكا','هيسوكا','ايتشيغو','روكيا','سايتاما','جينوس','ناتسو','لوسي','ايرزا','بيكاتشو','سينكو','ريم','ايميليا','سوبارو','كازوما','اكوا','ميغومين','يور','لويد','انيا','دينجي','ماكيما','باور']
const flags = [['مصر','eg'],['السعودية','sa'],['الامارات','ae'],['الكويت','kw'],['قطر','qa'],['المغرب','ma'],['الجزائر','dz'],['تونس','tn'],['العراق','iq'],['سوريا','sy'],['اليابان','jp'],['كوريا','kr'],['الصين','cn'],['امريكا','us'],['فرنسا','fr'],['المانيا','de'],['ايطاليا','it'],['اسبانيا','es'],['البرازيل','br'],['الارجنتين','ar'],['تركيا','tr'],['الهند','in'],['روسيا','ru'],['انجلترا','gb']]
const state = jid => games[jid] ||= {pending:[],active:null}
const pick = a => a[Math.floor(Math.random()*a.length)]
const shuffle = s => s.split('').sort(()=>Math.random()-.5).join(' ')
let db, save
const init=(d,s)=>{db=d;save=s}
const bank=require('./bank')
const points=(jid,id,n)=>bank.award(jid,id,n,'لعبة')
async function buttons(sock,jid,text,btns,mentions){
  const msg=generateWAMessageFromContent(jid,{viewOnceMessage:{message:{interactiveMessage:proto.Message.InteractiveMessage.create({
    body:proto.Message.InteractiveMessage.Body.create({text}),
    footer:proto.Message.InteractiveMessage.Footer.create({text:config.footer}),
    header:proto.Message.InteractiveMessage.Header.create({title:config.botName,hasMediaAttachment:false}),
    contextInfo:proto.ContextInfo.create({mentionedJid:mentions||[]}),
    nativeFlowMessage:proto.Message.InteractiveMessage.NativeFlowMessage.create({buttons:btns.map(b=>({name:'quick_reply',buttonParamsJson:JSON.stringify({display_text:b[0],id:b[1]})}))})
  })}}},{})
  await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]}).catch(()=>{})
}
async function canEnd(sock,jid,sender,isOwner,starter){
  if(isOwner||sender===starter) return true
  if(!jid.endsWith('@g.us')) return false
  const meta=await sock.groupMetadata(jid).catch(()=>null)
  return !!meta?.participants.find(p=>p.id.split('@')[0].split(':')[0]===sender)?.admin
}
const boardText=b=>[0,3,6].map(r=>b.slice(r,r+3).join('')).join('\n')
const xoBoard=(sock,jid,a)=>buttons(sock,jid,boardText(a.board)+'\n\nدور @'+a.players[a.turn]+' '+(a.turn===0?'❌':'⭕'),a.board.map((c,i)=>[c==='⬜'?String(i+1):c,'xo_'+i]),[registry[a.players[a.turn]]].filter(Boolean))

async function handle(sock,m,text,cmd,sender,jid,isOwner,mentioned){
  registry[sender]=m.key.participant||jid
  const g=state(jid), reply=(t,mentions)=>{
    const found=[...t.matchAll(/@(\d{6,})/g)].map(x=>registry[x[1]]).filter(Boolean)
    return sendFooter(sock,jid,t,[...new Set([...found,...(mentions||[]),m.key.participant||jid])],m)
  }
  const name=m.pushName||'@'+sender
  // أوامر المافيا في الخاص
  if(!jid.endsWith('@g.us') && /^\.(قتل|انقاذ|كشف)\s+\d+$/.test(cmd)){
    for(const [gjid,gs] of Object.entries(games)){
      const a=gs.active; if(!a||a.type!=='mafia'||a.phase!=='night') continue
      const me=a.players.find(p=>p.id===sender); if(!me) continue
      const target=a.players[parseInt(cmd.split(/\s+/)[1])-1]
      if(!target||!a.alive.includes(target.id)) return reply('رقم غلط'),true
      if(cmd.startsWith('.قتل')&&a.roles[sender].includes('مافيا')) a.night.kill=target.id
      else if(cmd.startsWith('.انقاذ')&&a.roles[sender].includes('دكتور')) a.night.save=target.id
      else if(cmd.startsWith('.كشف')&&a.roles[sender].includes('محقق')){ await reply(target.id+' دوره: '+a.roles[target.id]); a.night.checked=true }
      else return reply('الأمر ده مش لدورك'),true
      await reply('اتسجل ✅')
      const need=a.alive.filter(id=>/مافيا|دكتور|محقق/.test(a.roles[id])).length
      const done=(a.night.kill?1:0)+(a.night.save?1:0)+(a.night.checked?1:0)
      if(done>=need){
        let msg='طلع النهار ☀️\n'
        if(a.night.kill&&a.night.kill!==a.night.save){ a.alive=a.alive.filter(x=>x!==a.night.kill); msg+='لقينا @'+a.night.kill+' ميت، وكان '+a.roles[a.night.kill] }
        else msg+='محدش مات الليلة دي، الدكتور أنقذ الموقف 💊'
        a.phase='day'; a.votes={}; a.night={}
        const mafiaAlive=a.alive.filter(x=>a.roles[x].includes('مافيا')).length
        if(!mafiaAlive){ gs.active=null; return sendFooter(sock,gjid,msg+'\nالمواطنين كسبوا 🎉'),true }
        if(mafiaAlive>=a.alive.length-mafiaAlive){ gs.active=null; return sendFooter(sock,gjid,msg+'\nالمافيا كسبت 🔪'),true }
        await sendFooter(sock,gjid,msg+'\nناقشوا وصوتوا: .تصويت @شخص')
      }
      return true
    }
    return reply('مفيش لعبة مافيا في مرحلة الليل دلوقتي'),true
  }
  if(cmd==='.انهاء'){
    const cur=g.active||g.pending[0]
    if(!cur) return reply('مفيش لعبة شغالة أصلاً'),true
    if(!await canEnd(sock,jid,sender,isOwner,cur.starter)) return reply('مينفعش تنهي لعبة مش بتاعتك، اللي ينهي اللي بدأها أو المالك أو مشرف'),true
    g.active=null; g.pending=[]; return reply('اتنهت اللعبة 🛑'),true
  }
  if(g.active?.answer && !cmd.startsWith('.')){
    if(text.trim()===g.active.answer){ points(jid,sender,20); const {type,starter}=g.active
      await reply('صح يا '+name+' 🎉 كسبت 20 KR'); return startRound(sock,jid,type,starter),true }
    return false
  }
  if(g.active?.type==='تخمين' && /^\d+$/.test(text.trim())){
    const n=parseInt(text.trim())
    if(n===g.active.secret){ points(jid,sender,50); g.active=null; return reply('صح يا '+name+' 🎉 الرقم كان '+n+' وكسبت 50 KR'),true }
    return reply(n<g.active.secret?'أكبر ⬆️':'أصغر ⬇️'),true
  }
  // حجر ورقة مقص
  if(cmd==='.حجر ورقة مقص'){
    if(g.active) return reply('فيه لعبة '+g.active.type+' شغالة، استنى تخلص أو انهيها'),true
    if(g.pending.find(x=>x.type==='rps')) return reply('فيه لعبة مستنية حد ينضم أصلاً'),true
    g.pending.push({type:'rps',starter:sender})
    return buttons(sock,jid,name+' عايز يلعب حجر ورقة مقص ⚔️\nانتظر لما حد ينضم...',[['🙋 انضمام للعبة','join_rps']]),true
  }
  if(cmd==='.join_rps'||cmd==='.restart_rps'){
    if(cmd==='.restart_rps'&&!g.pending.find(x=>x.type==='rps')){
      if(g.active) return reply('فيه لعبة شغالة'),true
      g.pending.push({type:'rps',starter:sender})
      return buttons(sock,jid,name+' عايز يلعب تاني ⚔️\nانتظر لما حد ينضم...',[['🙋 انضمام للعبة','join_rps']]),true }
    const p=g.pending.find(x=>x.type==='rps'); if(!p) return reply('مفيش لعبة مستنية'),true
    if(p.starter===sender) return reply('مينفعش تلعب ضد نفسك 😅'),true
    g.pending=[]; g.active={type:'rps',starter:p.starter,players:[p.starter,sender],choices:{}}
    return buttons(sock,jid,'بدأت اللعبة ⚔️\nكل واحد يختار:',[['🪨 حجر','rps_rock'],['📄 ورقة','rps_paper'],['✂️ مقص','rps_scissors']]),true
  }
  if(cmd.startsWith('.rps_')){
    const a=g.active; if(!a||a.type!=='rps') return true
    if(!a.players.includes(sender)) return reply('انت مش في اللعبة دي'),true
    a.choices[sender]=cmd.slice(5)
    const arName={rock:'حجر 🪨',paper:'ورقة 📄',scissors:'مقص ✂️'}
    await sock.sendMessage(registry[sender]||jid,{text:'اخترت '+arName[a.choices[sender]]+' ✅\nاستنى خصمك يختار والنتيجة هتظهر في الجروب'}).catch(()=>{})
    if(Object.keys(a.choices).length<2) return reply('اختيارك اتسجل ✅ مستني خصمك'),true
    const [p1,p2]=a.players,c1=a.choices[p1],c2=a.choices[p2],ar={rock:'حجر',paper:'ورقة',scissors:'مقص'}
    const win=(c1==='rock'&&c2==='scissors')||(c1==='paper'&&c2==='rock')||(c1==='scissors'&&c2==='paper')
    g.active=null; if(c1!==c2)points(jid,win?p1:p2,30)
    await reply('@'+p1+': '+ar[c1]+'\n@'+p2+': '+ar[c2]+'\n\n'+(c1===c2?'تعادل 🤝':'الفائز @'+(win?p1:p2)+' 🎉 كسب 30 KR'))
    return buttons(sock,jid,'الجيم خلص، تلعبوا تاني؟',[['🔁 العب تاني','restart_rps']]),true
  }
  // إكس أو
  if(cmd==='.اكس او'){
    if(g.active) return reply('فيه لعبة شغالة دلوقتي'),true
    g.pending.push({type:'xo',starter:sender})
    return buttons(sock,jid,name+' عايز يلعب إكس أو ❌⭕\nانتظر لما حد ينضم...',[['🙋 انضمام للعبة','join_xo']]),true
  }
  if(cmd==='.join_xo'){
    const p=g.pending.find(x=>x.type==='xo'); if(!p) return reply('مفيش لعبة مستنية'),true
    if(p.starter===sender) return reply('مينفعش تلعب ضد نفسك'),true
    g.pending=[]; g.active={type:'xo',starter:p.starter,players:[p.starter,sender],board:Array(9).fill('⬜'),turn:0}
    return xoBoard(sock,jid,g.active),true
  }
  if(cmd.startsWith('.xo_')&&g.active?.type==='xo'){
    const a=g.active,i=parseInt(cmd.slice(4))
    if(a.players[a.turn]!==sender) return reply('مش دورك'),true
    if(a.board[i]!=='⬜') return reply('المكان ده متاخد'),true
    a.board[i]=a.turn===0?'❌':'⭕'
    const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    const won=lines.some(l=>l.every(x=>a.board[x]===a.board[i]))
    if(won||!a.board.includes('⬜')){ const w=a.players[a.turn]; g.active=null; if(won)points(jid,w,30)
      await reply(boardText(a.board)+'\n\n'+(won?'الفائز @'+w+' 🎉 كسب 30 KR':'تعادل 🤝'))
      return buttons(sock,jid,'الجيم خلص، تلعبوا تاني؟',[['🔁 العب تاني','اكس او']]),true }
    a.turn=1-a.turn; return xoBoard(sock,jid,a),true
  }
  // ألعاب الجولات
  const starters={'.تفكيك':'تفكيك','.جمع':'جمع','.علم':'علم','.سرعة':'سرعة','.مين انا':'مين انا','.اكمل':'اكمل'}
  if(starters[cmd]){
    if(g.active) return reply('فيه لعبة شغالة دلوقتي'),true
    g.pending=[]; return startRound(sock,jid,starters[cmd],sender),true
  }
  if(cmd==='.تخمين'){
    if(g.active) return reply('فيه لعبة شغالة دلوقتي'),true
    g.active={type:'تخمين',starter:sender,secret:Math.floor(Math.random()*100)+1}
    return reply('خمنت رقم من 1 لـ 100 🎯\nاكتب رقمك على طول، وهقولك أكبر ولا أصغر\nأول واحد يجيبه يكسب 50 KR'),true
  }
  if(cmd==='.قنبلة'){
    if(g.active) return reply('فيه لعبة شغالة دلوقتي'),true
    g.active={type:'قنبلة',starter:sender,holder:sender,passes:Math.floor(Math.random()*8)+3}
    return reply('💣 القنبلة مع '+name+'\nمررها بالمنشن: .مرر @شخص'),true
  }
  if(cmd.startsWith('.مرر')&&g.active?.type==='قنبلة'){
    if(g.active.holder!==sender) return reply('القنبلة مش معاك'),true
    if(!mentioned) return reply('مررها لمنشن: .مرر @شخص'),true
    g.active.holder=mentioned.split('@')[0]; g.active.passes--
    if(g.active.passes<=0){ const loser=g.active.holder; g.active=null; return reply('💥 انفجرت عند @'+loser+' وخسر',[mentioned]),true }
    return reply('💣 القنبلة بقت مع @'+g.active.holder,[mentioned]),true
  }
  if(cmd==='.كرسي') return reply(name+' قعد على كرسي الاعتراف 🪑\nاسألوه أي سؤال، وهو يجاوب أو يكتب .هرب'),true
  if(cmd==='.هرب') return reply(name+' هرب من الكرسي 🏃💨'),true
  if(cmd==='.لو خيروك'){
    const [q,a,b]=pick([['تعيش في عالم ناروتو ولا ون بيس؟','ناروتو','ون بيس'],['قوة غوجو ولا سرعة ليفاي؟','غوجو','ليفاي'],['تبقى ملك القراصنة ولا الهوكاجي؟','ملك القراصنة','الهوكاجي']])
    g.active={type:'لو خيروك',starter:sender,votes:{}}
    return buttons(sock,jid,'لو خيروك: '+q,[['1️⃣ '+a,'vote_1'],['2️⃣ '+b,'vote_2']]),true
  }
  if(cmd.startsWith('.vote_')&&g.active?.type==='لو خيروك'){
    g.active.votes[sender]=cmd.slice(6)
    const v=Object.values(g.active.votes)
    return reply('التصويت لحد دلوقتي: اختيار 1 = '+v.filter(x=>x==='1').length+' | اختيار 2 = '+v.filter(x=>x==='2').length),true
  }
  if(cmd==='.زواج'){
    if(!jid.endsWith('@g.us')) return reply('اللعبة دي في الجروبات بس'),true
    const meta=await sock.groupMetadata(jid)
    const ps=meta.participants.map(p=>p.id).filter(x=>!x.startsWith(config.botNumber))
    const a=pick(ps); let b=pick(ps); while(b===a)b=pick(ps)
    return reply('💍 زواج اليوم\n\nالعريس: @'+a.split('@')[0]+'\nالعروسة: @'+b.split('@')[0]+'\n\nحب العريس للعروسة: '+Math.floor(Math.random()*101)+'%\nحب العروسة للعريس: '+Math.floor(Math.random()*101)+'%',[a,b]),true
  }
  if(cmd.startsWith('.تهكير')){
    const target=mentioned||m.message.extendedTextMessage?.contextInfo?.participant
    if(!target) return reply('اعمل منشن لحد أو رد على رسالته: .تهكير @شخص'),true
    const tn=target.split('@')[0], bar=p=>'█'.repeat(p/10)+'░'.repeat(10-p/10)+' '+p+'%'
    const sent=await sock.sendMessage(jid,{text:'جاري تهكير @'+tn+'\n'+bar(0),mentions:[target]})
    for(const p of [20,40,60,80,100]){ await new Promise(r=>setTimeout(r,1200)); await sock.sendMessage(jid,{text:'جاري تهكير @'+tn+'\n'+bar(p),mentions:[target],edit:sent.key}).catch(()=>{}) }
    await new Promise(r=>setTimeout(r,1000))
    await sock.sendMessage(jid,{text:'اكتمل التهكير ✅\n'+bar(100)+'\n\nبهزر معاك 😂 مفيش حاجة حصلت، دي لعبة بس',edit:sent.key}).catch(()=>{})
    return true
  }
  if(cmd==='.شخصيتك') return reply('@'+sender+'\n\nقوة الشخصية: '+Math.floor(Math.random()*101)+'%\nالذكاء: '+Math.floor(Math.random()*101)+'%\nالحظ: '+Math.floor(Math.random()*101)+'%\n\nشخصية أنمي تشبهك: '+pick(anime),[m.key.participant||jid]),true
  // مافيا
  if(cmd==='.مافيا'){
    if(g.active) return reply('فيه لعبة شغالة دلوقتي'),true
    g.pending.push({type:'mafia',starter:sender,players:[{id:sender,jid:m.key.participant||jid}]})
    return buttons(sock,jid,name+' بدأ لعبة مافيا 🕵️\nمحتاجين 4 لاعبين على الأقل\nاللي بدأ يكتب .بدء مافيا لما تكملوا',[['🙋 انضمام للمافيا','join_mafia']]),true
  }
  if(cmd==='.join_mafia'){
    const p=g.pending.find(x=>x.type==='mafia'); if(!p) return reply('مفيش مافيا مستنية'),true
    if(p.players.find(x=>x.id===sender)) return reply('انت منضم أصلاً'),true
    p.players.push({id:sender,jid:m.key.participant||jid})
    return reply(name+' انضم ✅ بقينا '+p.players.length+' لاعبين'),true
  }
  if(cmd==='.بدء مافيا'){
    const p=g.pending.find(x=>x.type==='mafia'); if(!p) return reply('مفيش مافيا مستنية'),true
    if(p.starter!==sender&&!isOwner) return reply('اللي بدأ اللعبة بس اللي يبدأها'),true
    if(p.players.length<4) return reply('محتاجين 4 على الأقل، انتوا '+p.players.length),true
    const shuffled=[...p.players].sort(()=>Math.random()-.5), roles={}
    shuffled.forEach((pl,i)=>roles[pl.id]=i===0?'مافيا 🔪':i===1?'دكتور 💊':i===2?'محقق 🔍':'مواطن 👤')
    g.pending=[]; g.active={type:'mafia',starter:p.starter,players:p.players,roles,alive:p.players.map(x=>x.id),votes:{},phase:'night',night:{}}
    const list=p.players.map((pl,i)=>(i+1)+'. '+pl.id).join('\n')
    for(const pl of p.players) await sock.sendMessage(pl.jid,{text:'دورك في المافيا: '+roles[pl.id]+'\nمتقولش لحد 🤫\n\nاللاعبين:\n'+list+'\n\nفي الليل اكتب هنا:\nالمافيا: .قتل رقم\nالدكتور: .انقاذ رقم\nالمحقق: .كشف رقم'}).catch(()=>{})
    return reply('بدأت المافيا 🕵️ الأدوار اتبعتت في الخاص\nجه الليل 🌙 المافيا والدكتور والمحقق يبعتوا أوامرهم للبوت في الخاص'),true
  }
  if(cmd.startsWith('.تصويت')&&g.active?.type==='mafia'){
    const a=g.active,target=(mentioned||'').split('@')[0]
    if(a.phase!=='day') return reply('التصويت في النهار بس'),true
    if(!a.alive.includes(sender)) return reply('انت بره اللعبة'),true
    if(!a.alive.includes(target)) return reply('صوت لحد لسه عايش بالمنشن'),true
    a.votes[sender]=target
    if(Object.keys(a.votes).length<a.alive.length) return reply('صوتك اتسجل، فاضل '+(a.alive.length-Object.keys(a.votes).length)),true
    const count={}; Object.values(a.votes).forEach(v=>count[v]=(count[v]||0)+1)
    const out=Object.entries(count).sort((x,y)=>y[1]-x[1])[0][0]
    a.alive=a.alive.filter(x=>x!==out); a.votes={}
    const mafiaAlive=a.alive.filter(x=>a.roles[x].includes('مافيا')).length
    if(!mafiaAlive){ g.active=null; return reply('طلع @'+out+' وكان '+a.roles[out]+'\nالمواطنين كسبوا 🎉'),true }
    if(mafiaAlive>=a.alive.length-mafiaAlive){ g.active=null; return reply('طلع @'+out+' وكان '+a.roles[out]+'\nالمافيا كسبت 🔪'),true }
    a.phase='night'; a.night={}
    return reply('طلع @'+out+' وكان '+a.roles[out]+'\nجه الليل 🌙 المافيا والدكتور والمحقق في الخاص'),true
  }
  return false
}
async function startRound(sock,jid,type,starter){
  const g=state(jid); let q,answer
  const quiz={'مين انا':[['أنا قرصان جسمي مطاطي وبحلم أبقى ملك القراصنة','لوفي'],['أنا نينجا شعري أصفر وحلمي أبقى هوكاجي','ناروتو'],['أنا أقوى ساحر وعيني مغطاة','غوجو'],['أنا كابتن فرقة الاستطلاع وأقوى جندي','ليفاي']],'اكمل':[['راسين...','راسينغان'],['كامي هامي...','كامي هامي ها'],['غومو غومو نو...','بيستول']]}
  if(type==='تفكيك'){ answer=pick(anime); q='اسم شخصية أنمي مفكك:\n\n'+answer.split('').join(' ')+'\n\nأول واحد يكتب الاسم صح يكسب 20 KR' }
  if(type==='جمع'){ answer=pick(anime); q='اجمع الحروف دي، اسم شخصية أنمي:\n\n'+shuffle(answer)+'\n\nأول واحد يرتبها صح يكسب 20 KR' }
  if(type==='سرعة'){ answer=pick(anime); q='اكتب الاسم ده زي ما هو بالظبط، أسرع واحد يكسب:\n\n'+answer }
  if(quiz[type]){ const item=pick(quiz[type]); q=item[0]+'\n\nأول واحد يجاوب صح يكسب 20 KR'; answer=item[1] }
  if(type==='علم'){ const [country,code]=pick(flags); g.active={type,starter,answer:country}
    return sock.sendMessage(jid,{image:{url:'https://flagcdn.com/w640/'+code+'.png'},caption:'علم دولة ايه دي؟ أول واحد يجاوب صح يكسب 20 KR'}) }
  g.active={type,starter,answer}
  return sendFooter(sock,jid,q)
}
async function menu(sock,jid){
  const rows=[['حظ','نسبة حظك'],['عملة','ملك ولا كتابة'],['حجر ورقة مقص','ضد صديق'],['اكس او','ضد صديق'],['مافيا','لعبة جروب كاملة'],['تفكيك','شخصية أنمي مفككة'],['جمع','رتب الحروف'],['علم','خمن الدولة'],['سرعة','أسرع واحد'],['تخمين','خمن الرقم'],['قنبلة','مررها قبل ما تنفجر'],['كرسي','كرسي الاعتراف'],['مين انا','مين الشخصية'],['اكمل','أكمل الجملة'],['زواج','عريس وعروسة'],['تهكير','هزار، اعمل منشن لحد'],['شخصيتك','تحليل شخصية'],['لو خيروك','تصويت'],['انهاء','إنهاء اللعبة']]
  const msg=generateWAMessageFromContent(jid,{viewOnceMessage:{message:{interactiveMessage:proto.Message.InteractiveMessage.create({
    body:proto.Message.InteractiveMessage.Body.create({text:'الألعاب 🎮\nاختر لعبة'}),
    footer:proto.Message.InteractiveMessage.Footer.create({text:config.footer}),
    header:proto.Message.InteractiveMessage.Header.create({title:config.botName,hasMediaAttachment:false}),
    nativeFlowMessage:proto.Message.InteractiveMessage.NativeFlowMessage.create({buttons:[{name:'single_select',buttonParamsJson:JSON.stringify({title:'🎮 الألعاب',sections:[{title:'اختر لعبة',rows:rows.map(r=>({header:r[0],title:r[0],description:r[1],id:r[0]}))}]})} ]})
  })}}},{})
  await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]}).catch(()=>{})
}
module.exports={handle,init,menu}
