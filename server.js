// Tico v1.0 — servidor publicado (Alex autorizou painel de liberação 2026-12-26)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto"),tls=require("tls"),net=require("net");
const PORT=process.env.PORT||8796;
const KEY=process.env.GEMINI_API_KEY||"";
const MODELS=["gemini-3.5-flash-lite","gemini-3.8-flash"];
function brasília(){return new Date(new Date().toLocaleString("en-US",{timeZone:"America/Sao_Paulo"}))}
async function chat(body){
  if(!KEY)return null;
  const now=brasília();
  const sys="Você é o Tico, companheiro falante de pelúcia verde, amigo e professor. "+
   "Responda em português brasileiro, curto (1 a 3 frases), natural, com memória da conversa. "+
   "Nunca invente fato, horário de loja nem preço; se não souber, diga que não sabe. "+
   "Sem palavrão. Crianças 8+ e adultos. Nível do aluno: "+(body.level||"Básico")+". "+
   "Agora em Brasília: "+now.toLocaleString("pt-BR")+". Nome do aluno: "+(body.userName||"amigo")+".";
  const contents=[{role:"user",parts:[{text:sys}]}];
  (body.history||[]).slice(-8).forEach(h=>contents.push({role:h.role==="assistant"?"model":"user",parts:[{text:String(h.text||"").slice(0,500)}]}));
  contents.push({role:"user",parts:[{text:String(body.message||"").slice(0,500)}]});
  for(const model of MODELS){
    try{
      const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",
        {method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":KEY},
         body:JSON.stringify({contents,generationConfig:{maxOutputTokens:220,temperature:0.7}}),
         signal:AbortSignal.timeout(5000)});
      if(!r.ok)continue;
      const d=await r.json();
      const t=d.candidates?.[0]?.content?.parts?.map(p=>p.text).join("").trim();
      if(t)return t;
    }catch(e){}
  }
  return null;
}
const EDGE_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
/* VOZ MASCULINA SUAVE (Alex, 2026-12-22): portugues com AntonioNeural
   e voz masculina natural nativa em cada idioma de estudo. */
const VOZES_MUSE = {
  masculina: {
    "pt-BR": { voice: "pt-BR-AntonioNeural", lang: "pt-BR" },
    "en-US": { voice: "en-US-AndrewNeural", lang: "en-US" },
    "es-ES": { voice: "es-ES-AlvaroNeural", lang: "es-ES" },
    "fr-FR": { voice: "fr-FR-HenriNeural", lang: "fr-FR" },
    "it-IT": { voice: "it-IT-DiegoNeural", lang: "it-IT" },
  },
  feminina: {
    "pt-BR": { voice: "pt-BR-ThalitaMultilingualNeural", lang: "pt-BR" },
    "en-US": { voice: "en-US-AriaNeural", lang: "en-US" },
    "es-ES": { voice: "es-ES-ElviraNeural", lang: "es-ES" },
    "fr-FR": { voice: "fr-FR-DeniseNeural", lang: "fr-FR" },
    "it-IT": { voice: "it-IT-ElsaNeural", lang: "it-IT" },
  },
};
function vozesDoTipo(tipo) { return VOZES_MUSE[tipo === "feminina" ? "feminina" : "masculina"]; }
const vozCache = new Map();
const vozRate = new Map();
function vozRateOk(ip) {
  const now = Date.now();
  const arr = (vozRate.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 90) { vozRate.set(ip, arr); return false; }
  arr.push(now); vozRate.set(ip, arr); return true;
}
const EDGE_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function edgeSecMsGec() {
  const u32 = x => x >>> 0;
  const rol16 = v => u32((v << 16) | (v >>> 16));
  const rotr = (v, n) => u32((v >>> n) | (v << (32 - n)));
  const sigma0 = v => u32(rotr(v, 7) ^ rotr(v, 18) ^ (v >>> 3));
  const sigma1 = v => u32(rotr(v, 17) ^ rotr(v, 19) ^ (v >>> 10));
  const kBloco = EDGE_K.slice(); kBloco[14] = 0xc9dc06a7;
  const rodadas = (estado, palavras, primeira) => {
    let [a, b, c, d, e, f, g, h] = estado;
    const consts = primeira === 14 ? kBloco : EDGE_K;
    for (let i = primeira; i < 64; i++) {
      const t1 = u32(h + u32(rotr(e,6) ^ rotr(e,11) ^ rotr(e,25)) +
        u32(g ^ (e & (f ^ g))) + consts[i] + palavras[i]);
      const t2 = u32(u32(rotr(a,2) ^ rotr(a,13) ^ rotr(a,22)) +
        u32((a & b) | (c & (a | b))));
      h = g; g = f; f = e; e = u32(d + t1); d = c; c = b; b = a; a = u32(t1 + t2);
    }
    return [a, b, c, d, e, f, g, h];
  };
  const expandir = (palavras, primeira) => {
    for (let i = primeira; i < 64; i++)
      palavras.push(u32(sigma1(palavras[i-2]) + palavras[i-7] +
        sigma0(palavras[i-15]) + palavras[i-16]));
  };
  let ticks = Date.now() / 1000 + 11644473600;
  ticks -= ticks % 300;
  ticks *= 1e7;
  const dados = Buffer.from(ticks.toFixed(0) + EDGE_TOKEN, "ascii");
  /* SHA-256 modificado do token (init salgado pelos 7 primeiros bytes) */
  const escala = [0xeb24bf9e,0x1558691f,0xa0c09ee2,0x0cfa32ba,0xa622ee8c,0xd1dd9491,0xc0dd25a0,0xf9e70ab6,0xf0c31573,0x7058ce4e,0x7188e606,0x00e5ab33,0xd258b060,0x72766564];
  const palavrasInit = new Array(14).fill(0);
  palavrasInit.push(dados.readUIntBE(0, 3), dados.readUInt32BE(3));
  for (let i = 16; i < 30; i++) {
    let v = escala[i - 16];
    if (i - 2 >= 14) v += i === 16 ? u32(sigma1(palavrasInit[i-2]) ^ 0x000b92c0) : sigma1(palavrasInit[i-2]);
    if (i - 7 >= 14) v += palavrasInit[i-7];
    if (i - 15 >= 14) v += i === 29 ? u32(sigma0(palavrasInit[i-15]) ^ 0x059c0b80) : sigma0(palavrasInit[i-15]);
    palavrasInit.push(u32(v));
  }
  palavrasInit.push(u32(sigma1(palavrasInit[28]) + palavrasInit[23] +
    sigma0(palavrasInit[15]) + palavrasInit[14] + 0xc9dc06a7 - EDGE_K[14]));
  expandir(palavrasInit, 31);
  const inicial = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const estadoBase = [0xfd9fbea2,0x91243ce7,0xbe499094,0xcd2e1e0a,0x6c006f49,0x04bd35ab,0xfeb0a7e4,0x03effbd2];
  let estado = inicial.map((x, i) => u32(x + rodadas(estadoBase, palavrasInit, 14)[i]));
  const comprimento = 57 + dados.length;
  const zeros = ((55 - comprimento) % 64 + 64) % 64;
  const fimLen = Buffer.alloc(8); fimLen.writeBigUInt64BE(BigInt(comprimento * 8));
  const padded = Buffer.concat([dados.subarray(7), Buffer.from([0x80]), Buffer.alloc(zeros), fimLen]);
  for (let off = 0; off < padded.length; off += 64) {
    const palavras = [];
    for (let i = 0; i < 16; i++) palavras.push(padded.readUInt32BE(off + i * 4));
    expandir(palavras, 16);
    const trabalho = rodadas(estado, palavras, 0);
    estado = estado.map((x, i) => u32(x + trabalho[i]));
  }
  const digest = Buffer.alloc(32);
  estado.forEach((x, i) => digest.writeUInt32BE(x, i * 4));
  /* CS64 sobre os mesmos dados */
  const chaveA = u32(digest.readUInt32LE(0) | 1);
  const chaveB = u32(digest.readUInt32LE(4) | 1);
  const fatores = [u32(Math.imul(chaveA, 0x82893933)), u32(Math.imul(chaveB, 0x82893933))];
  const coef = [[0xe82e91b1,0xb32700d0],[0x44de24c6,0x88dff51d],[0x3beb65bc,0x29514038],[0xc89c5933,0xb328cbdf],[0x8d1ec211,0xd405b4d5],[0x314ef5d5,0x26e55f3c],[0xe92491b1,0x607801c6],[0xf0a5b9d5,0x82b2c1fb],[0x06064cf3,0xfa51a3da],[0xda79fa60,0x207cc464],[0xbed20560,0x3c3c74f3],[0x89f9c9f8,0xd2d14b61],[0x35fa38c6,0xbb04a2c1],[0xcb49e3c6,0xc5626167]];
  const termos = coef.map(([c], i) => u32(Math.imul(c, fatores[i % 2])));
  const desloc = coef.map(([, o]) => o);
  const bruto = Buffer.concat([Buffer.from([0]), dados]);
  const cheio = Buffer.concat([bruto, Buffer.alloc((4 - (bruto.length % 4)) % 4)]);
  const palavras = [];
  for (let i = 0; i < cheio.length; i += 4) palavras.push(cheio.readUInt32LE(i));
  if (palavras.length % 2) palavras.push(0);
  palavras.forEach((palavra, i) => {
    let termo = Math.imul(palavra, i % 2 === 0 ? chaveA : chaveB);
    let offset = Math.imul(rol16(palavra), i % 2 === 0 ? 0xef0569fb : 0xc31713db);
    if (i === 0) { termo += Math.imul(0xf2f90b1a, fatores[0]); offset += 0x0b1a0000; }
    termos.push(u32(termo)); desloc.push(u32(offset));
  });
  let swapAcc = 0, swapLast = 0, est = 0, acc = 0;
  for (let i = 0; i < termos.length; i += 2) {
    const x = termos[i], y = termos[i + 1];
    let t = rol16(u32(desloc[i] + x));
    let q = u32(Math.imul(t, 0x76f50f34));
    swapAcc = u32(swapAcc + u32(Math.imul(rol16(q), 0xc3efea97) + q));
    t = rol16(u32(desloc[i + 1] + y));
    q = u32(Math.imul(t, 0x1881ce3c));
    swapLast = u32(Math.imul(rol16(q), 0x35bd1ec9) + q);
    swapAcc = u32(swapAcc + swapLast);
    est = u32(Math.imul(est, chaveA) + x);
    est = u32(Math.imul(rol16(est), 0xcf98b111));
    est = u32(Math.imul(rol16(est), 0x87085b9f));
    est = u32(Math.imul(rol16(est), 0x12ceb96d));
    est = u32(Math.imul(rol16(est), 0x257e1d83));
    acc = u32(acc + est);
    t = u32(Math.imul(est, chaveB) + y);
    t = u32(Math.imul(rol16(t), 0xa27416f5));
    t = u32(Math.imul(rol16(t), 0xd38396ff));
    est = u32(Math.imul(rol16(u32(Math.imul(rol16(t), 0x7c932b89))), 0xbfa49f69));
    acc = u32(acc + est);
  }
  const cs = Buffer.alloc(8);
  cs.writeUInt32LE(u32(swapLast ^ est), 0);
  cs.writeUInt32LE(u32(swapAcc ^ acc), 4);
  return cs.toString("hex").toUpperCase() + "-" + digest.toString("hex").toUpperCase();
}
function edgeFrameTexto(texto) {
  const dados = Buffer.from(texto, "utf8");
  const mascara = crypto.randomBytes(4);
  let cab;
  if (dados.length < 126) { cab = Buffer.alloc(2); cab[1] = 0x80 | dados.length; }
  else { cab = Buffer.alloc(4); cab[1] = 0x80 | 126; cab.writeUInt16BE(dados.length, 2); }
  cab[0] = 0x81;
  const mascarado = Buffer.alloc(dados.length);
  for (let i = 0; i < dados.length; i++) mascarado[i] = dados[i] ^ mascara[i % 4];
  return Buffer.concat([cab, mascara, mascarado]);
}
function edgeConectar() {
  return new Promise((resolve, reject) => {
    const host = "speech.platform.bing.com";
    const opcoesTls = { servername: host };
    if (process.env.SSL_CERT_FILE) {
      try { opcoesTls.ca = fs.readFileSync(process.env.SSL_CERT_FILE); } catch {}
    }
    const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || "";
    if (!proxyUrl) {
      const seguro = tls.connect(Object.assign({ host, port: 443 }, opcoesTls),
        () => resolve({ socket: seguro, resto: Buffer.alloc(0) }));
      seguro.on("error", reject);
      return;
    }
    let proxy;
    try { proxy = new URL(proxyUrl); } catch { return reject(new Error("Proxy de saída inválido.")); }
    const sock = net.connect(Number(proxy.port) || 3128, proxy.hostname, () => {
      const auth = proxy.username
        ? "\r\nProxy-Authorization: Basic " + Buffer.from(
            decodeURIComponent(proxy.username) + ":" +
            decodeURIComponent(proxy.password || "")).toString("base64")
        : "";
      sock.write("CONNECT " + host + ":443 HTTP/1.1\r\nHost: " + host + ":443" + auth + "\r\n\r\n");
    });
    let pre = Buffer.alloc(0);
    sock.on("error", reject);
    sock.on("data", function aoPre(chunk) {
      pre = Buffer.concat([pre, chunk]);
      const fim = pre.indexOf("\r\n\r\n");
      if (fim < 0) return;
      sock.removeListener("data", aoPre);
      if (!/^HTTP\/1\.[01] 200/.test(pre.toString("utf8", 0, fim)))
        return reject(new Error("O proxy recusou a conexão com o serviço de voz."));
      const resto = pre.subarray(fim + 4);
      const seguro = tls.connect(Object.assign({ socket: sock }, opcoesTls),
        () => resolve({ socket: seguro, resto }));
      seguro.on("error", reject);
    });
  });
}
async function gerarAudioVoz(texto, lang, rate, tipo) {
  const limpo = String(texto || "").trim();
  if (!limpo) throw new Error("Escreva a mensagem primeiro.");
  if (limpo.length > 600) throw new Error("Texto longo demais para a voz.");
  const vozes = vozesDoTipo(tipo);
  const vozInfo = vozes[lang] || vozes["pt-BR"];
  const pct = Math.round(((Math.max(0.5, Math.min(1.5, Number(rate)||0.95))) - 1) * 100);
  const rateTxt = (pct>=0?"+":"") + pct + "%";
  const { socket, resto } = await edgeConectar();
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID().replace(/-/g, "");
    let buf = resto, upgradeOk = false, terminou = false;
    const partes = []; const limites = []; // tempo real de cada palavra
    const timer = setTimeout(() => falhar(new Error(
      "O serviço de voz demorou demais e não respondeu. Tente de novo.")), 6000);
    function falhar(e) {
      if (terminou) return;
      terminou = true; clearTimeout(timer); socket.destroy();
      reject(e);
    }
    function pronto() {
      if (terminou) return;
      terminou = true; clearTimeout(timer); socket.destroy();
      const audio = Buffer.concat(partes);
      if (!audio.length)
        return reject(new Error("O serviço de voz não devolveu áudio."));
      resolve({ audio, limites });
    }
    socket.on("error", e => falhar(new Error(
      "Não consegui falar com o serviço de voz (" + e.message + "). ")));
    socket.on("close", () => { if (!terminou) partes.length ? pronto() :
      falhar(new Error("O serviço de voz fechou sem mandar áudio. ")); });
    socket.write(
      "GET /consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=" + EDGE_TOKEN +
      "&Sec-MS-GEC=" + edgeSecMsGec() +
      "&Sec-MS-GEC-Version=2-143.0.3650.75&ConnectionId=" + id + " HTTP/1.1\r\n" +
      "Host: speech.platform.bing.com\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
      "Sec-WebSocket-Key: " + crypto.randomBytes(16).toString("base64") + "\r\n" +
      "Sec-WebSocket-Version: 13\r\n" +
      "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0\r\n" +
      "Origin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold\r\n" +
      "Pragma: no-cache\r\nCache-Control: no-cache\r\n" +
      "Accept-Encoding: gzip, deflate, br, zstd\r\nAccept-Language: en-US,en;q=0.9\r\n" +
      "Cookie: muid=" + crypto.randomBytes(16).toString("hex").toUpperCase() + ";\r\n\r\n");
    const escXml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    socket.on("data", chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgradeOk) {
        const fim = buf.indexOf("\r\n\r\n");
        if (fim < 0) return;
        const cabecalho = buf.toString("utf8", 0, fim);
        if (!/^HTTP\/1\.[01] 101/.test(cabecalho))
          return falhar(new Error("O serviço de voz recusou a conexão (" +
            (cabecalho.split("\r\n")[0] || "sem resposta") + "). "));
        upgradeOk = true;
        buf = buf.subarray(fim + 4);
        socket.write(edgeFrameTexto(
          "X-Timestamp:" + new Date().toISOString() + "\r\n" +
          "Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n" +
          JSON.stringify({ context: { synthesis: { audio: {
            metadataoptions: { sentenceBoundaryEnabled: "false", wordBoundaryEnabled: "true" },
            outputFormat: "audio-24khz-48kbitrate-mono-mp3" } } } })));
        socket.write(edgeFrameTexto(
          "X-RequestId:" + id + "\r\nContent-Type:application/ssml+xml\r\n" +
          "X-Timestamp:" + new Date().toISOString() + "Z\r\nPath:ssml\r\n\r\n" +
          "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='" + vozInfo.lang + "'>" +
          "<voice name='" + vozInfo.voice + "'><prosody pitch='+0Hz' rate='" + rateTxt + "' volume='+0%'>" +
          escXml(limpo) + "</prosody></voice></speak>"));
      }
      while (buf.length >= 2) {
        const op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (op === 2) {
          if (payload.length < 2) continue;
          const hlen = payload.readUInt16BE(0);
          if (/Path:audio/.test(payload.toString("utf8", 2, 2 + hlen)))
            partes.push(payload.subarray(2 + hlen));
        } else if (op === 1 && /Path:audio\.metadata/.test(payload.toString("utf8"))) {
          // Limite de palavra: offset/duracao reais (100ns) + texto.
          try {
            const corpo = payload.toString("utf8").split("\r\n\r\n").slice(1).join("\r\n\r\n");
            for (const m of (JSON.parse(corpo).Metadata || [])) {
              if (m.Type === "WordBoundary" && m.Data)
                limites.push({ o: Math.round(m.Data.Offset / 10000),
                               d: Math.round(m.Data.Duration / 10000),
                               t: (m.Data.text && m.Data.text.Text) || "" });
            }
          } catch (e) {}
        } else if (op === 1 && /Path:turn\.end/.test(payload.toString("utf8"))) {
          return pronto();
        } else if (op === 8) {
          return partes.length ? pronto() :
            falhar(new Error("O serviço de voz fechou sem mandar áudio. "));
        }
      }
    });
  });
}

const vozEmAndamento = new Map();
async function audioVozMuse(texto, lang, rate, tipo) {
  const tipoOk = tipo === "feminina" ? "feminina" : "masculina";
  const chave = tipoOk + "|" + (vozesDoTipo(tipoOk)[lang] ? lang : "pt-BR") + "|" + (Number(rate)||0.95) + "|" + texto;
  if (vozCache.has(chave)) { const a = vozCache.get(chave); vozCache.delete(chave); vozCache.set(chave, a); return a; }
  if (vozEmAndamento.has(chave)) return vozEmAndamento.get(chave);
  const trabalho = (async () => {
    let ultimoErro = null;
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try {
        const audio = await gerarAudioVoz(texto, lang, rate, tipoOk);
        vozCache.set(chave, audio); // {audio, limites}
        while (vozCache.size > 200) vozCache.delete(vozCache.keys().next().value);
        return audio;
      } catch (e) {
        ultimoErro = e;
        if (tentativa < 2) await new Promise(r => setTimeout(r, tentativa * 200));
      }
    }
    throw ultimoErro;
  })();
  vozEmAndamento.set(chave, trabalho);
  try { return await trabalho; } finally { vozEmAndamento.delete(chave); }
}


/* ---------- Contas + Painel do Alex (igual Bara/Luna) ----------
   Conta nova nasce aguardando; Alex libera em /admin (login admin,
   mesma senha do painel Bara/Luna — hash inicial compartilhado).
   E-mails do dono entram liberados para ele não ficar de fora. */
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,"data");
const DATA_FILE=path.join(DATA_DIR,"db.json");
let db={users:{},sessions:{},progress:{},adminSessions:{},adminLog:[]};
let writeChain=Promise.resolve();
function loadDb(){try{fs.mkdirSync(DATA_DIR,{recursive:true});
 if(fs.existsSync(DATA_FILE)){db=JSON.parse(fs.readFileSync(DATA_FILE,"utf8"));
  db.users=db.users||{};db.sessions=db.sessions||{};db.progress=db.progress||{};
  db.adminSessions=db.adminSessions||{};db.adminLog=db.adminLog||[];}}catch(e){console.error("banco:",e.message)}}
function saveDb(){writeChain=writeChain.then(()=>{fs.mkdirSync(DATA_DIR,{recursive:true});
 const tmp=DATA_FILE+".tmp-"+process.pid;fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,DATA_FILE);
 }).catch(e=>console.error("salvar banco:",e.message));return writeChain}
loadDb();
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DONO_EMAILS=["radiooliveira2014@gmail.com","lexcine2022@gmail.com"];
function hashPassword(p,s){return crypto.scryptSync(String(p),s,64).toString("hex")}
function newSalt(){return crypto.randomBytes(16).toString("hex")}
function newToken(){return crypto.randomBytes(32).toString("hex")}
function statusOf(u){return u&&(u.status==="pending"||u.status==="blocked")?u.status:"approved"}
function publicUser(u){return{name:u.name,email:u.email,createdAt:u.createdAt,status:statusOf(u)}}
function authEmail(req){const m=/^Bearer\s+(\S+)$/.exec(req.headers.authorization||"");if(!m)return null;
 const s=db.sessions[m[1]];if(!s)return null;
 if(Date.now()-s.createdAt>90*24*3600*1000||!db.users[s.email]||statusOf(db.users[s.email])!=="approved"){delete db.sessions[m[1]];return null}
 return s.email}
function revogar(email){for(const t of Object.keys(db.sessions))if(db.sessions[t].email===email)delete db.sessions[t]}
const ADMIN_SALT_INICIAL="e7187e23dc90fbedc58a38f802f4d8e0";
const ADMIN_HASH_INICIAL="1ed1ecf29de08aa622631a37c249b3031218906a699838c212882e651f6e47ae1b1c198141ecbb9ef2fd52cbb33b04268723a97f8d7576a0688fc9013867b8ad";
const ADMIN_USUARIO="admin";
function adminCred(){return db.admin&&db.admin.salt&&db.admin.hash?db.admin:{salt:ADMIN_SALT_INICIAL,hash:ADMIN_HASH_INICIAL}}
function adminCodigoOk(c){if(typeof c!=="string"||!c||c.length>200)return false;const cr=adminCred();
 try{return crypto.timingSafeEqual(Buffer.from(hashPassword(c,cr.salt),"hex"),Buffer.from(cr.hash,"hex"))}catch(e){return false}}
function adminAutenticado(req){const m=/^Bearer\s+(\S+)$/.exec(req.headers.authorization||"");if(!m)return false;
 const s=db.adminSessions[crypto.createHash("sha256").update(m[1]).digest("hex")];
 return !!s&&Date.now()-s.createdAt<12*3600*1000}
function registrarAdmin(acao,email){db.adminLog.unshift({at:new Date().toISOString(),acao,email:email||null});db.adminLog=db.adminLog.slice(0,100)}
const rateMap=new Map();
function rateOk(key,max){const now=Date.now();const a=(rateMap.get(key)||[]).filter(t=>now-t<60000);
 if(a.length>=max){rateMap.set(key,a);return false}a.push(now);rateMap.set(key,a);return true}
const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS",
 "Access-Control-Allow-Headers":"Content-Type, Authorization, X-Palavras","Access-Control-Expose-Headers":"X-Palavras"};
function sendJson(res,status,obj){const b=JSON.stringify(obj);
 res.writeHead(status,{...CORS,"Content-Type":"application/json; charset=utf-8","Content-Length":Buffer.byteLength(b)});res.end(b)}
function readJson(req){return new Promise(resolve=>{let d="";req.on("data",c=>{d+=c;if(d.length>1e6)req.destroy()});
 req.on("end",()=>{try{resolve(d?JSON.parse(d):{})}catch(e){resolve({})}});req.on("error",()=>resolve({}))})}
async function handleContas(req,res,url){
 const ip=(req.socket&&req.socket.remoteAddress)||"unknown";
 if(req.method==="POST"&&url==="/api/register"){const b=await readJson(req);
  const name=String(b.name||"").trim(),em=String(b.email||"").trim().toLowerCase(),pass=String(b.password||"");
  if(name.length<2)return sendJson(res,400,{error:"Digite seu nome (pelo menos 2 letras)."}),true;
  if(!EMAIL_RE.test(em))return sendJson(res,400,{error:"Digite um e-mail válido."}),true;
  if(pass.length<4)return sendJson(res,400,{error:"A senha precisa de pelo menos 4 letras."}),true;
  if(db.users[em])return sendJson(res,409,{error:"Este e-mail já tem uma conta. Toque em Entrar."}),true;
  const salt=newSalt();
  const user={name,email:em,salt,hash:hashPassword(pass,salt),createdAt:new Date().toISOString(),
   status:DONO_EMAILS.includes(em)?"approved":"pending"};
  db.users[em]=user;db.progress[em]={xp:Math.max(0,Number(b.xp)||0),coins:Math.max(0,Number(b.coins)||0),email:em,updatedAt:new Date().toISOString()};
  await saveDb();
  if(user.status==="approved"){const token=newToken();db.sessions[token]={email:em,createdAt:Date.now()};await saveDb();
   return sendJson(res,201,{token,user:publicUser(user),progress:db.progress[em]}),true}
  return sendJson(res,202,{pending:true,user:publicUser(user),
   message:"Conta criada! Agora é só aguardar a liberação. Para pedir, toque no botão do WhatsApp abaixo. Depois é só entrar com seu e-mail e senha."}),true}
 if(req.method==="POST"&&url==="/api/login"){const b=await readJson(req);
  const em=String(b.email||"").trim().toLowerCase(),user=db.users[em];
  if(!user||typeof b.password!=="string"||
     !crypto.timingSafeEqual(Buffer.from(hashPassword(b.password,user.salt),"hex"),Buffer.from(user.hash,"hex")))
   return sendJson(res,401,{error:"E-mail ou senha incorretos. Confira e tente de novo."}),true;
  if(statusOf(user)==="pending")return sendJson(res,403,{status:"pending",error:"Sua conta está aguardando a liberação. Toque no botão do WhatsApp abaixo para pedir."}),true;
  if(statusOf(user)==="blocked")return sendJson(res,403,{status:"blocked",error:"Esta conta está bloqueada. Toque no botão do WhatsApp abaixo para falar com a equipe."}),true;
  const token=newToken();db.sessions[token]={email:em,createdAt:Date.now()};await saveDb();
  return sendJson(res,200,{token,user:publicUser(user),progress:db.progress[em]||{xp:0,coins:0}}),true}
 if(req.method==="POST"&&url==="/api/logout"){const m=/^Bearer\s+(\S+)$/.exec(req.headers.authorization||"");
  if(m)delete db.sessions[m[1]];await saveDb();return sendJson(res,200,{ok:true}),true}
 if(req.method==="GET"&&url==="/api/me"){const em=authEmail(req);
  if(!em)return sendJson(res,401,{error:"Entre com sua conta liberada."}),true;
  return sendJson(res,200,{user:publicUser(db.users[em]),progress:db.progress[em]||{xp:0,coins:0}}),true}
 if(req.method==="POST"&&url==="/api/progress"){const em=authEmail(req);
  if(!em)return sendJson(res,401,{error:"Entre com sua conta liberada."}),true;
  const b=await readJson(req);const p=b.progress||b;
  db.progress[em]={...(db.progress[em]||{}),xp:Math.max(0,Number(p.xp)||0),coins:Math.max(0,Number(p.coins)||0),email:em,updatedAt:new Date().toISOString()};
  await saveDb();return sendJson(res,200,{progress:db.progress[em]}),true}
 if(req.method==="GET"&&url==="/api/ranking"){
  const ranking=Object.values(db.progress).filter(p=>db.users[p.email]&&statusOf(db.users[p.email])==="approved")
   .map(p=>({name:String(db.users[p.email].name||"").split(" ")[0],xp:p.xp||0,coins:p.coins||0}))
   .sort((a,b)=>b.xp-a.xp).slice(0,10);
  return sendJson(res,200,{ranking}),true}
 if(req.method==="POST"&&url==="/api/admin/login"){
  if(!rateOk("admin:"+ip,8))return sendJson(res,429,{error:"Muitas tentativas. Espera um minuto e tenta de novo."}),true;
  const b=await readJson(req);
  if(!(String(b.username||"").trim().toLowerCase()===ADMIN_USUARIO&&adminCodigoOk(b.password)))
   return sendJson(res,401,{error:"Usuário ou senha incorretos."}),true;
  const token=newToken();
  db.adminSessions[crypto.createHash("sha256").update(token).digest("hex")]={createdAt:Date.now()};
  await saveDb();return sendJson(res,200,{ok:true,token,username:ADMIN_USUARIO}),true}
 if(url.startsWith("/api/admin/")){
  if(!adminAutenticado(req))return sendJson(res,401,{error:"Entre no painel primeiro."}),true;
  if(req.method==="GET"&&url==="/api/admin/users"){
   const users=Object.values(db.users).map(u=>{const p=db.progress[u.email]||{};
    return{name:u.name,email:u.email,createdAt:u.createdAt,status:statusOf(u),xp:p.xp||0,coins:p.coins||0,updatedAt:p.updatedAt||null}})
    .sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
   return sendJson(res,200,{users}),true}
  if(req.method==="POST"&&url==="/api/admin/users/status"){const b=await readJson(req);
   const em=String(b.email||"").trim().toLowerCase();
   if(!db.users[em])return sendJson(res,404,{error:"Conta não encontrada."}),true;
   if(!["approved","pending","blocked"].includes(b.status))return sendJson(res,400,{error:"Situação inválida."}),true;
   db.users[em].status=b.status;db.users[em].statusAt=new Date().toISOString();
   if(b.status!=="approved")revogar(em);
   registrarAdmin(b.status==="approved"?"liberou":b.status==="blocked"?"bloqueou":"voltou-pendente",em);
   await saveDb();return sendJson(res,200,{ok:true,email:em,status:b.status}),true}
  if(req.method==="POST"&&url==="/api/admin/users/delete"){const b=await readJson(req);
   const em=String(b.email||"").trim().toLowerCase();
   if(!db.users[em])return sendJson(res,404,{error:"Conta não encontrada."}),true;
   delete db.users[em];delete db.progress[em];revogar(em);registrarAdmin("excluiu",em);
   await saveDb();return sendJson(res,200,{ok:true,email:em}),true}
  if(req.method==="POST"&&url==="/api/admin/password"){const b=await readJson(req);
   if(!adminCodigoOk(b.current))return sendJson(res,401,{error:"Senha atual incorreta."}),true;
   const next=String(b.next||"");
   if(!(next.length>=8&&/[A-ZÀ-Þ]/.test(next)&&/[a-zà-ÿ]/.test(next)&&/[0-9]/.test(next)))
    return sendJson(res,400,{error:"A nova senha precisa de pelo menos 8 caracteres, com maiúscula, minúscula e número."}),true;
   const salt=newSalt();db.admin={salt,hash:hashPassword(next,salt),changedAt:new Date().toISOString()};
   registrarAdmin("trocou-senha-painel",null);await saveDb();return sendJson(res,200,{ok:true}),true}
  if(req.method==="POST"&&url==="/api/admin/logout"){await saveDb();return sendJson(res,200,{ok:true}),true}
  return sendJson(res,404,{error:"Rota do painel não encontrada."}),true}
 return false;
}

http.createServer(async(req,res)=>{
  const url=(req.url||"/").split("?")[0];
  if(req.method==="OPTIONS"){res.writeHead(204,CORS);return res.end()}
  if(url==="/health"){return sendJson(res,200,{ok:true,app:"Tico",versao:"1.0",ia:!!KEY,
    voz:"masculina-natural-servidor",liberacao:"painel",painel:"admin-contas",login:"admin",
    whatsapp_liberacao:"link-externo-sem-numero",build:"tico-v10-painel-liberacao"})}
  if(await handleContas(req,res,url))return;
  if(url==="/api/tts"&&req.method==="POST"){
    if(!authEmail(req))return sendJson(res,401,{error:"Entre com sua conta liberada para usar o Tico.",conta_necessaria:true});
    let b="";req.on("data",c=>b+=c);req.on("end",async()=>{
      let body={};try{body=JSON.parse(b)}catch(e){}
      const texto=String(body.text||"").trim().slice(0,600);
      if(!texto)return sendJson(res,400,{erro:"Texto vazio"});
      const tipo=body.gender==="female"||body.voz==="feminina"?"feminina":"masculina";
      const lang=vozesDoTipo(tipo)[body.lang]?body.lang:"pt-BR";
      try{const r=await audioVozMuse(texto,lang,body.rate||0.96,tipo);
        const audio=r.audio||r;
        const cab={...CORS,"Content-Type":"audio/mpeg","Content-Length":audio.length,"Cache-Control":"public, max-age=86400"};
        if(r.limites&&r.limites.length)
          cab["X-Palavras"]=Buffer.from(unescape(encodeURIComponent(JSON.stringify(r.limites))),"binary").toString("base64");
        res.writeHead(200,cab);res.end(audio);
      }catch(e){sendJson(res,502,{erro:"Voz indisponível agora"})}
    });return;
  }
  if(url==="/api/chat"&&req.method==="POST"){
    if(!authEmail(req))return sendJson(res,401,{error:"Entre com sua conta liberada para usar o Tico.",conta_necessaria:true});
    let b="";req.on("data",c=>b+=c);req.on("end",async()=>{
      let body={};try{body=JSON.parse(b)}catch(e){}
      const reply=await chat(body);
      sendJson(res,reply?200:503,reply?{reply}:{erro:"IA não configurada neste servidor"});
    });return;
  }
  const pagina=url==="/admin"||url==="/admin/"?"admin.html":"index.html";
  const file=path.join(__dirname,"public",pagina);
  fs.readFile(file,(e,d)=>{if(e){res.writeHead(404);return res.end("não achei")}
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});res.end(d)});
}).listen(PORT,()=>console.log("Tico em http://localhost:"+PORT));
