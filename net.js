/* Direct link between two devices (WebRTC through PeerJS's free matchmaking server).
   It offers the same calls the game already uses: peers(), presence(), onPeers(), connected(). */
{
const PRE='puckrush1-',ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',CFG=window.PEER_CFG||{};
const me=Math.random().toString(36).slice(2,12);
let mine={},peer=null,conn=null,other=null,heard=0,seq=0,got=-1,dirty=false,code='',host=true,note='',fns=[],snap=[],timer=0,opened=false;
const mk=(id,p,own)=>Object.freeze({peer:id,presence:Object.freeze(JSON.parse(JSON.stringify(p))),sameTab:own,isMe:own,kind:'viewer'});
let self=mk(me,{},true);
const change=()=>{snap=other?[self,other]:[self];fns.forEach(f=>f())};
const newCode=()=>Array.from({length:5},()=>ABC[Math.random()*ABC.length|0]).join('');
const live=()=>!!conn?.open&&performance.now()-heard<8000;
function use(c){
  if(conn&&conn!==c)try{conn.close()}catch{}
  conn=c;heard=performance.now();
  const ready=()=>{heard=performance.now();note='';dirty=true};
  c.on('open',ready);if(c.open)ready();
  c.on('data',m=>{
    if(c!==conn||!m||typeof m!=='object')return;
    if(m.full){note='full';return}
    if(typeof m.id!=='string'||m.id===me||typeof m.n!=='number'||!m.p||typeof m.p!=='object')return;
    if(other?.peer!==m.id)got=-1;
    heard=performance.now();if(m.n<=got)return;got=m.n;note='';other=mk(m.id.slice(0,20),m.p,false);change();
  });
  c.on('close',()=>{if(c===conn){conn=null}});c.on('error',()=>{});
}
const dial=()=>{if(peer?.open&&!host)use(peer.connect(PRE+code,{serialization:'json',reliable:false}))};
function start(){
  opened=false;note='';peer=host?new Peer(PRE+code,CFG):new Peer(CFG);const p=peer;
  p.on('open',()=>{opened=true;note='';dial()});
  p.on('connection',c=>{
    if(!host)return c.close();
    if(live()&&performance.now()-heard<3000){c.on('open',()=>{c.send({full:1});setTimeout(()=>c.close(),500)});return}
    use(c);
  });
  p.on('disconnected',()=>{if(p===peer&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},1500)});
  p.on('error',e=>{
    if(p!==peer)return;
    if(e.type==='unavailable-id'){p.destroy();code=newCode();save();start()}
    else if(e.type==='peer-unavailable')note='missing';
    else if(!live()){note='network';if(!opened){p.destroy();setTimeout(()=>{if(p===peer)start()},3000)}}
  });
}
const save=()=>{try{localStorage.setItem('puckrush-code',code)}catch{}};
let tick=0;
setInterval(()=>{
  const now=performance.now();
  if(other&&now-heard>8000){other=null;change()}
  if(conn?.open&&(dirty||now-tick>250)&&(conn.dataChannel?.bufferedAmount||0)<16000){dirty=false;tick=now;try{conn.send({id:me,n:++seq,p:mine})}catch{}}
  if(!host&&peer?.open&&now-timer>4000&&(!conn?.open||now-heard>5000)){timer=now;if(!conn||now-heard>5000||note)dial()}
},33);
window.puckNet={
  peers:()=>snap,connected:live,onPeers:f=>{fns.push(f)},
  presence:async o=>{for(const k in o)o[k]===null?delete mine[k]:mine[k]=o[k];self=mk(me,mine,true);dirty=true;change()},
  open(c){                                                   // no code: host a game; code: join it
    const h=!c;let want=c;
    if(h){try{want=localStorage.getItem('puckrush-code')}catch{}if(!/^[A-Z2-9]{5}$/.test(want||''))want=newCode()}
    if(peer&&!peer.destroyed&&host===h&&code===want){note='';return}
    peer?.destroy();conn=null;other=null;host=h;code=want;timer=performance.now();if(h)save();change();start();
  },
  status:()=>live()?'live':note||(opened?'open':'connecting'),
  get code(){return code},get host(){return host}
};
change();
}
