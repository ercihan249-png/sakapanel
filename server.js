// ─────────────────────────────────────────
//  Chat Sunucusu - Node.js WebSocket
//  Çalıştır: node server.js
//  Sonra tarayıcıda: http://localhost:3000
// ─────────────────────────────────────────

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = 3000;

// HTTP sunucusu - index.html'i servis eder
const httpServer = http.createServer((req, res) => {
  const filePath = path.join(__dirname, 'index.html');
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('index.html bulunamadi'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

// WebSocket sunucusu
const wss = new WebSocketServer({ server: httpServer });

let clients = {}; // { id: ws }
let userMeta = null; // Son bağlanan kullanıcının bilgileri
let messages = [];   // Tüm mesajlar (hafıza)
let prankActive = false;

let idCounter = 0;
function newId() { return ++idCounter; }

function broadcast(data, excludeId) {
  const str = JSON.stringify(data);
  Object.entries(clients).forEach(([id, ws]) => {
    if (ws.readyState === 1 && parseInt(id) !== excludeId) ws.send(str);
  });
}

function sendTo(ws, data) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
}

wss.on('connection', (ws) => {
  const id = newId();
  clients[id] = ws;
  console.log(`[+] Bağlantı #${id}`);

  // Yeni bağlanan herkese geçmiş mesajları gönder
  sendTo(ws, { type: 'history', messages });

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw); } catch { return; }

    if (data.type === 'meta') {
      // Kullanıcı bilgileri geldi - adminlere ilet
      userMeta = data.meta;
      prankActive = false;
      broadcast({ type: 'meta', meta: userMeta }, null);
      broadcast({ type: 'prank', active: false }, null);
      console.log(`[i] Kullanıcı bilgisi: ${userMeta.username} | IP: ${userMeta.ip}`);
    }

    else if (data.type === 'message') {
      const msg = { sender: data.sender, text: data.text, time: data.time, ts: Date.now() };
      messages.push(msg);
      // Herkese gönder (gönderen dahil - echo için)
      Object.values(clients).forEach(c => { if (c.readyState === 1) sendTo(c, { type: 'message', msg }); });
      console.log(`[msg] ${msg.sender}: ${msg.text}`);
    }

    else if (data.type === 'prank') {
      prankActive = true;
      broadcast({ type: 'prank', active: true }, null);
      console.log('[!] ŞAKA TETİKLENDİ');
    }

    else if (data.type === 'requestMeta') {
      // Admin bağlandığında mevcut meta'yı ister
      if (userMeta) sendTo(ws, { type: 'meta', meta: userMeta });
      if (prankActive) sendTo(ws, { type: 'prank', active: true });
    }
  });

  ws.on('close', () => {
    delete clients[id];
    console.log(`[-] Bağlantı #${id} kapandı`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`\n✅ Sunucu çalışıyor!`);
  console.log(`🌐 Yerel:  http://localhost:${PORT}`);
  console.log(`📡 Ağdan:  http://[BİLGİSAYARIN_IP]:${PORT}`);
  console.log(`\nİpucu: ipconfig (Windows) ile IP'ni öğren\n`);
});
