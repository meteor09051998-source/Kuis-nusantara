const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const PORT = process.env.PORT || 10000;

app.use(express.static("public"));

const QUESTIONS = [
  {q:"Planet terbesar di tata surya adalah?", a:["Bumi","Jupiter","Mars","Venus"], c:1, cat:"Sains"},
  {q:"Satuan SI untuk arus listrik adalah?", a:["Volt","Watt","Ampere","Ohm"], c:2, cat:"Teknologi"},
  {q:"Proses tumbuhan membuat makanan dengan bantuan cahaya disebut?", a:["Respirasi","Fotosintesis","Evaporasi","Fermentasi"], c:1, cat:"Sains"},
  {q:"Benua terbesar di dunia adalah?", a:["Afrika","Asia","Eropa","Australia"], c:1, cat:"Geografi"},
  {q:"Gunung tertinggi di dunia adalah?", a:["Kilimanjaro","Everest","Fuji","Elbrus"], c:1, cat:"Geografi"},
  {q:"Semboyan Bhinneka Tunggal Ika berarti?", a:["Bersatu kita teguh","Berbeda-beda tetapi tetap satu","Maju terus","Gotong royong"], c:1, cat:"Indonesia"},
  {q:"Alat untuk mengukur suhu adalah?", a:["Barometer","Termometer","Amperemeter","Higrometer"], c:1, cat:"Sains"},
  {q:"Hewan yang dikenal sebagai mamalia terbesar adalah?", a:["Gajah","Paus biru","Jerapah","Badak"], c:1, cat:"Sains"},
  {q:"Laut terluas di dunia adalah?", a:["Laut Jawa","Laut Mediterania","Laut Filipina","Laut Merah"], c:2, cat:"Geografi"},
  {q:"Komputer memproses data terutama menggunakan?", a:["CPU","Monitor","Keyboard","Speaker"], c:0, cat:"Teknologi"},
  {q:"Proklamasi Kemerdekaan Indonesia dibacakan pada tahun?", a:["1942","1945","1949","1950"], c:1, cat:"Sejarah"},
  {q:"Pulau terbesar di Indonesia yang seluruh wilayahnya berada di Indonesia adalah?", a:["Jawa","Sumatra","Sulawesi","Papua"], c:1, cat:"Indonesia"},
  {q:"Zat yang memiliki pH kurang dari 7 bersifat?", a:["Basa","Netral","Asam","Garam"], c:2, cat:"Sains"},
  {q:"Ibukota Provinsi Sumatera Utara adalah?", a:["Padang","Medan","Pekanbaru","Banda Aceh"], c:1, cat:"Indonesia"},
  {q:"Bahasa pemrograman yang umum digunakan untuk membuat interaksi di browser adalah?", a:["JavaScript","SQL","Bash","Assembly"], c:0, cat:"Teknologi"},
  {q:"Organ yang memompa darah ke seluruh tubuh adalah?", a:["Paru-paru","Hati","Jantung","Ginjal"], c:2, cat:"Sains"},
  {q:"Samudra terluas di bumi adalah?", a:["Atlantik","Pasifik","Hindia","Arktik"], c:1, cat:"Geografi"},
  {q:"Candi Borobudur berada di provinsi?", a:["Jawa Barat","Jawa Tengah","Jawa Timur","Bali"], c:1, cat:"Indonesia"},
  {q:"Mata uang Jepang adalah?", a:["Won","Yuan","Yen","Ringgit"], c:2, cat:"Pengetahuan Umum"},
  {q:"Planet yang dikenal sebagai Planet Merah adalah?", a:["Mars","Venus","Merkurius","Saturnus"], c:0, cat:"Sains"}
];

const rooms = new Map();

function code(){
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}
function send(ws, obj){ if(ws && ws.readyState===1) ws.send(JSON.stringify(obj)); }
function broadcast(room, obj){
  for(const p of room.players.values()) send(p.ws,obj);
}
function publicPlayers(room){
  return [...room.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,host:p.id===room.host}));
}
function snapshot(room){
  return {type:"state",phase:room.phase,roomCode:room.code,players:publicPlayers(room),
    questionIndex:room.index,total:room.questions.length,question:room.phase==="playing"?room.questions[room.index]:null,
    endsAt:room.endsAt};
}
function shuffle(a){ return [...a].sort(()=>Math.random()-.5); }
function makeRoom(){
  let c;
  do c=code(); while(rooms.has(c));
  const q=shuffle(QUESTIONS).slice(0,10).map(x=>({...x,a:shuffle(x.a.map((text,i)=>({text,correct:i===x.c}))).map(x=>x.text),c:0}));
  // Recompute correct index after answer shuffle.
  const original=shuffle(QUESTIONS).slice(0,10).map(x=>{
    const opts=x.a.map((text,i)=>({text,correct:i===x.c}));
    const s=shuffle(opts);
    return {...x,a:s.map(v=>v.text),c:s.findIndex(v=>v.correct)};
  });
  const room={code:c,players:new Map(),host:null,phase:"lobby",questions:original,index:0,endsAt:0};
  rooms.set(c,room); return room;
}
function startRoom(room){
  if(room.players.size<1)return;
  room.phase="playing"; room.index=0; room.endsAt=Date.now()+10000;
  for(const p of room.players.values()) p.answered=false;
  broadcast(room,snapshot(room));
}
function nextQuestion(room){
  room.index++;
  if(room.index>=room.questions.length){ finish(room); return; }
  room.endsAt=Date.now()+10000;
  for(const p of room.players.values()) p.answered=false;
  broadcast(room,snapshot(room));
}
function finish(room){
  room.phase="finished"; room.endsAt=0;
  const ranking=publicPlayers(room).sort((a,b)=>b.score-a.score);
  broadcast(room,{type:"finished",ranking});
}

wss.on("connection",(ws)=>{
  let player=null, room=null;
  send(ws,{type:"welcome"});

  ws.on("message",(raw)=>{
    let m; try{m=JSON.parse(raw)}catch{return}
    if(m.type==="create"){
      room=makeRoom();
      player={id:crypto.randomUUID(),name:String(m.name||"Pemain").slice(0,20),score:0,answered:false,ws};
      room.host=player.id; room.players.set(player.id,player);
      send(ws,{type:"joined",playerId:player.id,roomCode:room.code});
      broadcast(room,snapshot(room)); return;
    }
    if(m.type==="join"){
      const c=String(m.room||"").toUpperCase();
      room=rooms.get(c);
      if(!room){send(ws,{type:"error",message:"Room tidak ditemukan."});return}
      if(room.phase!=="lobby"){send(ws,{type:"error",message:"Game sudah dimulai."});return}
      if(room.players.size>=20){send(ws,{type:"error",message:"Room penuh (maksimal 20 pemain)."});return}
      player={id:crypto.randomUUID(),name:String(m.name||"Pemain").slice(0,20),score:0,answered:false,ws};
      room.players.set(player.id,player);
      send(ws,{type:"joined",playerId:player.id,roomCode:room.code});
      broadcast(room,snapshot(room)); return;
    }
    if(!player||!room)return;
    if(m.type==="start"){
      if(player.id!==room.host){send(ws,{type:"error",message:"Hanya host yang dapat memulai."});return}
      startRoom(room); return;
    }
    if(m.type==="answer"){
      if(room.phase!=="playing"||player.answered)return;
      player.answered=true;
      const q=room.questions[room.index];
      const chosen=Number(m.choice);
      const correct=chosen===q.c;
      if(correct){
        const remaining=Math.max(0,Math.ceil((room.endsAt-Date.now())/1000));
        player.score += 100 + remaining*10;
      }
      send(ws,{type:"answerResult",correct,correctIndex:q.c,score:player.score});
      if([...room.players.values()].every(p=>p.answered)) setTimeout(()=>nextQuestion(room),500);
      return;
    }
    if(m.type==="restart"){
      if(player.id===room.host){room.phase="lobby";room.index=0;for(const p of room.players.values())p.score=0;broadcast(room,snapshot(room));}
    }
  });

  ws.on("close",()=>{
    if(player&&room){
      room.players.delete(player.id);
      if(player.id===room.host){
        const next=room.players.values().next().value;
        room.host=next?next.id:null;
      }
      if(room.players.size===0)rooms.delete(room.code);
      else broadcast(room,snapshot(room));
    }
  });
});

setInterval(()=>{
  const now=Date.now();
  for(const room of rooms.values()){
    if(room.phase==="playing" && now>=room.endsAt){
      for(const p of room.players.values()) if(!p.answered)p.answered=true;
      setTimeout(()=>{ if(room.phase==="playing") nextQuestion(room); },100);
    }
  }
},250);

server.listen(PORT,()=>console.log(`Kuis Nusantara aktif di port ${PORT}`));
