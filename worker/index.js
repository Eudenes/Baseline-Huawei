/* Login próprio da ferramenta no Cloudflare (Worker na frente dos arquivos estáticos).
   Todo pedido passa por aqui antes de qualquer arquivo (run_worker_first no wrangler.jsonc): sem sessão válida, só a
   tela de login responde. Nada da ferramenta (HTML, JS, base MML) sai sem login.

   Segredos (Cloudflare → Workers → baseline-huawei → Settings → Variables and Secrets, tipo "Secret"):
     SESSION_SECRET  texto aleatório longo (assina o cookie da sessão; trocar = derruba todas as sessões)
     USERS           JSON {"usuario": "pbkdf2$100000$<sal base64>$<hash base64>", ...}
                     a linha de cada usuário sai da página /login?gerar (o hash é feito no navegador; a senha não sai de lá)
   Segurança: senha só como hash PBKDF2-SHA256 (100 mil iterações, sal por usuário), comparação em tempo constante,
   cookie HttpOnly + Secure + SameSite=Strict assinado com HMAC-SHA256 (12 h), atraso + bloqueio após tentativas erradas,
   cabeçalhos de segurança (sem cache, sem iframe de fora). */

const SESSION_H = 12; // horas de sessão
const COOKIE = "tb_sess";
const MAX_TRIES = 5; // tentativas erradas por IP+usuário…
const LOCK_MIN = 15; // …bloqueiam por 15 min (memória do Worker; ver README sobre a regra de WAF)
const tries = new Map();

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = buf => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// compara dois textos sem vazar tempo (evita descobrir o hash/assinatura por cronômetro)
function same(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function hmac(secret, data) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
// hash PBKDF2 da senha com o sal e as iterações gravados na linha do usuário
async function pbkdf2(pass, salt, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256));
}
async function checkPass(env, user, pass) {
  let users = {};
  try {
    users = JSON.parse(env.USERS || "{}");
  } catch (e) {}
  const line = users[user];
  // usuário inexistente: faz o mesmo trabalho para não revelar quem existe
  const [alg, it, salt, hash] = (line || "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$x").split("$");
  if (alg !== "pbkdf2") return false;
  const h = await pbkdf2(pass, unb64(salt), Math.min(+it || 100000, 100000));
  return !!line && same(h, hash);
}
// cookie de sessão: usuario|expira|assinatura
async function makeSession(env, user) {
  const exp = Date.now() + SESSION_H * 3600e3;
  const body = encodeURIComponent(user) + "|" + exp;
  return body + "|" + (await hmac(env.SESSION_SECRET, body));
}
async function readSession(env, req) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + COOKIE + "=([^;]+)"));
  if (!m || !env.SESSION_SECRET) return null;
  const [u, exp, sig] = decodeURIComponent(m[1]).split("|");
  if (!u || !exp || !sig || +exp < Date.now()) return null;
  const ok = same(sig, await hmac(env.SESSION_SECRET, u + "|" + exp));
  return ok ? decodeURIComponent(u) : null;
}

const SEC = {
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000"
};
function page(html, status = 200, extra = {}) {
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SEC, ...extra } });
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// tela de login com a identidade da ferramenta (vermelho Telebit/Huawei, logo da equipe)
function loginPage(msg, user = "", next = "/") {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>TELEBIT RAN · Entrar</title><link rel="icon" type="image/png" href="https://i.imgur.com/S6EvitM.png">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif;
background:radial-gradient(1200px 600px at 10% 0%,#3a0d10 0%,#14161b 55%,#0d0f13 100%);color:#e8eaf0}
.box{width:min(380px,92vw);background:#1b1e25;border:1px solid #2c313b;border-radius:16px;padding:30px 28px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.top{display:flex;align-items:center;gap:12px;margin-bottom:22px}.top img{height:46px}.top h1{margin:0;font-size:18px;letter-spacing:.3px}.top span{font-size:12px;color:#9aa3b2}
label{display:block;font-size:12.5px;font-weight:600;color:#aeb6c4;margin:14px 0 5px}
input{width:100%;padding:11px 12px;border-radius:9px;border:1px solid #343a46;background:#12151b;color:#fff;font-size:15px;outline:none}
input:focus{border-color:#c7000b;box-shadow:0 0 0 3px rgba(199,0,11,.25)}
button{width:100%;margin-top:22px;padding:12px;border:0;border-radius:9px;background:#c7000b;color:#fff;font-size:15px;font-weight:700;cursor:pointer}
button:hover{background:#a80009}.msg{margin-top:14px;font-size:13px;color:#ff8a8a;min-height:18px}
.foot{margin-top:18px;font-size:11px;color:#6f7888;text-align:center}
</style></head><body><form class="box" method="POST" action="/login" autocomplete="on">
<div class="top"><img src="https://i.imgur.com/S6EvitM.png" alt="" onerror="this.remove()"><div><h1>TELEBIT RAN</h1><span>Ferramenta Huawei · acesso restrito</span></div></div>
<input type="hidden" name="next" value="${esc(next)}">
<label for="u">Usuário</label><input id="u" name="u" value="${esc(user)}" autocomplete="username" autocapitalize="none" required autofocus>
<label for="p">Senha</label><input id="p" name="p" type="password" autocomplete="current-password" required>
<button type="submit">Entrar</button><div class="msg">${esc(msg || "")}</div>
<div class="foot">RF Team · Telebit</div></form></body></html>`;
}
// página para gerar a linha de um usuário (hash feito no navegador; a senha não é enviada a lugar nenhum)
function genPage() {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Gerar usuário</title>
<style>body{font-family:"Segoe UI",Arial,sans-serif;background:#14161b;color:#e8eaf0;display:flex;justify-content:center;padding:40px}
.b{width:min(560px,95vw);background:#1b1e25;border:1px solid #2c313b;border-radius:14px;padding:24px}input{width:100%;padding:10px;margin:4px 0 12px;border-radius:8px;border:1px solid #343a46;background:#12151b;color:#fff}
button{padding:10px 16px;border:0;border-radius:8px;background:#c7000b;color:#fff;font-weight:700;cursor:pointer}pre{white-space:pre-wrap;word-break:break-all;background:#0d0f13;padding:12px;border-radius:8px;font-size:12px}</style></head>
<body><div class="b"><h2>Gerar linha de usuário</h2><p>Use senha forte (12+ caracteres). O resultado vai no segredo <b>USERS</b> do Worker.</p>
<label>Usuário<input id="u" autocapitalize="none"></label><label>Senha<input id="p" type="password"></label><button id="g">Gerar</button><pre id="o"></pre></div>
<script>
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
document.getElementById("g").onclick=async()=>{const u=document.getElementById("u").value.trim().toLowerCase(),p=document.getElementById("p").value;
if(!u||p.length<10){document.getElementById("o").textContent="Usuário e senha (mín. 10 caracteres).";return;}
const salt=crypto.getRandomValues(new Uint8Array(16)),k=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveBits"]);
const h=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:100000},k,256);
document.getElementById("o").textContent='"'+u+'": "pbkdf2$100000$'+b64(salt)+'$'+b64(h)+'"';};
</script></body></html>`;
}

// bloqueio por tentativas erradas (por IP + usuário)
function lockedFor(key) {
  const t = tries.get(key);
  if (!t) return 0;
  if (t.until && t.until > Date.now()) return Math.ceil((t.until - Date.now()) / 60000);
  return 0;
}
function fail(key) {
  const t = tries.get(key) || { n: 0 };
  t.n++;
  if (t.n >= MAX_TRIES) {
    t.until = Date.now() + LOCK_MIN * 60000;
    t.n = 0;
  }
  tries.set(key, t);
}
// só aceita voltar para um caminho do próprio site
const safeNext = n => (typeof n === "string" && /^\/(?!\/)[^\s]*$/.test(n) ? n : "/");

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const ip = req.headers.get("CF-Connecting-IP") || "?";

    if (url.pathname === "/login" && url.searchParams.has("gerar")) return page(genPage());
    // diagnóstico da configuração (mostra só se cada segredo existe e quantos usuários há — nunca os valores)
    if (url.pathname === "/login" && url.searchParams.has("diag")) {
      let n = "—",
        ok = false;
      try {
        n = Object.keys(JSON.parse(env.USERS || "")).join(", ") || "(vazio)";
        ok = true;
      } catch (e) {
        n = env.USERS ? "JSON inválido" : "não existe";
      }
      const L = [
        "SESSION_SECRET: " + (env.SESSION_SECRET ? "OK (" + String(env.SESSION_SECRET).length + " caracteres)" : "NÃO EXISTE"),
        "USERS: " + (env.USERS ? (ok ? "OK · usuários: " + n : n) : "NÃO EXISTE"),
        "ASSETS: " + (env.ASSETS ? "OK" : "faltando (wrangler.jsonc não aplicado)")
      ];
      return new Response(L.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...SEC } });
    }
    if (url.pathname === "/logout")
      return new Response(null, { status: 302, headers: { Location: "/login", "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`, ...SEC } });

    if (url.pathname === "/login" && req.method === "POST") {
      if (!env.SESSION_SECRET || !env.USERS) {
        var falta = ["SESSION_SECRET", "USERS"].filter(function (k) {
          return !env[k];
        });
        return page(loginPage("Login ainda não configurado: o Worker não está vendo " + falta.join(" e ") + ". Veja /login?diag"), 503);
      }
      try {
        JSON.parse(env.USERS);
      } catch (e) {
        return page(loginPage("USERS não é um JSON válido (confira chaves { }, aspas e vírgulas). Veja /login?diag"), 503);
      }
      const f = await req.formData();
      const user = String(f.get("u") || "")
        .trim()
        .toLowerCase()
        .slice(0, 64);
      const pass = String(f.get("p") || "").slice(0, 256);
      const next = safeNext(f.get("next"));
      const key = ip + "|" + user;
      const lk = lockedFor(key);
      if (lk) return page(loginPage(`Muitas tentativas. Tente de novo em ${lk} min.`, user, next), 429);
      if (await checkPass(env, user, pass)) {
        tries.delete(key);
        const c = await makeSession(env, user);
        return new Response(null, {
          status: 303,
          headers: { Location: next, "Set-Cookie": `${COOKIE}=${encodeURIComponent(c)}; Path=/; Max-Age=${SESSION_H * 3600}; HttpOnly; Secure; SameSite=Strict`, ...SEC }
        });
      }
      fail(key);
      await new Promise(r => setTimeout(r, 800)); // atrasa cada erro
      return page(loginPage("Usuário ou senha incorretos.", user, next), 401);
    }

    const user = await readSession(env, req);
    if (!user) {
      if (url.pathname === "/login") return page(loginPage("", "", safeNext(url.searchParams.get("next"))));
      // pedidos de dados (fetch) recebem 401; navegação vai para a tela de login
      const nav = (req.headers.get("Accept") || "").includes("text/html");
      if (!nav) return new Response("login necessário", { status: 401, headers: { "Cache-Control": "no-store", ...SEC } });
      return new Response(null, { status: 302, headers: { Location: "/login?next=" + encodeURIComponent(url.pathname + url.search), ...SEC } });
    }
    if (url.pathname === "/login") return new Response(null, { status: 302, headers: { Location: "/" } });
    if (url.pathname === "/whoami") return new Response(JSON.stringify({ user }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

    // logado: entrega o arquivo estático (sem cache compartilhado — conteúdo restrito)
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "private, no-cache");
    for (const k in SEC) out.headers.set(k, SEC[k]);
    return out;
  }
};
