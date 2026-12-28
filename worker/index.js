/* Login próprio da ferramenta no Cloudflare (Worker na frente dos arquivos estáticos).
   Todo pedido passa por aqui antes de qualquer arquivo (run_worker_first no wrangler.jsonc): sem sessão válida, só a
   tela de login responde. Nada da ferramenta (HTML, JS, base MML) sai sem login.

   Usuários:
   - Administradores fixos: segredo USERS (JSON {"usuario": "pbkdf2$…"}, linha gerada em /login?gerar). Servem de
     "chave mestra": nunca somem pela tela e sempre são administradores.
   - Demais usuários: cadastrados pela tela /admin (só administradores), guardados no KV (binding AUTH, chave "u:<nome>").
     Cada um troca a própria senha em /senha. Remover alguém derruba a sessão dele em até 1 min.
   Segredos/ligações (Workers → baseline-huawei → Settings): SESSION_SECRET (texto aleatório longo), USERS, e o KV AUTH
   declarado no wrangler.jsonc.
   HIST_KEY (segredo): chave do Apps Script, igual à propriedade CHAVE de lá. O navegador chama /api/hist; só com sessão
   válida o Worker repassa ao Google e acrescenta a chave.
   Segurança: senha só como hash PBKDF2-SHA256 (100 mil iterações, sal por usuário), comparação em tempo constante,
   cookie HttpOnly + Secure + SameSite=Strict assinado (HMAC-SHA256, 24 h na máquina), atraso + bloqueio após tentativas
   erradas, API só aceita pedidos da própria origem, cabeçalhos de segurança. */

const SESSION_H = 24; // horas de sessão na máquina (pedido do Eudenes: só cai depois de 24 h)
const COOKIE = "tb_sess";
const MAX_TRIES = 5; // tentativas erradas por IP+usuário…
const LOCK_MIN = 15; // …bloqueiam por 15 min
const ITER = 100000; // PBKDF2 (máximo aceito pelo Worker)
const tries = new Map();
const ucache = new Map(); // usuário → {v, t} (evita ler o KV a cada arquivo)

// histórico compartilhado, ENG-SI, filtros e regionais: Apps Script da planilha (o mesmo endereço do js/entrada.js)
const HIST_GS = "https://script.google.com/macros/s/AKfycbx0jKll4isi6nkpzdCFqo_V6MJHdGoEo5m5OBopWzjzb4DE0uzXIj-ESWhJEy7zV7a4/exec";

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = buf => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const esc = s =>
  String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NAME_RE = /^[a-z0-9._-]{2,32}$/;

// compara dois textos sem vazar tempo (evita descobrir hash/assinatura por cronômetro)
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
async function pbkdf2(pass, salt, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256));
}
// linha "pbkdf2$iter$sal$hash" de uma senha nova
async function makeHash(pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return "pbkdf2$" + ITER + "$" + b64(salt) + "$" + (await pbkdf2(pass, salt, ITER));
}

// ------------------------------------------------------------------ usuários
function fixedUsers(env) {
  try {
    const o = JSON.parse(env.USERS || "{}"),
      r = {};
    for (const k in o) r[k.toLowerCase()] = o[k]; // nome sempre em minúsculas
    return r;
  } catch (e) {
    return {};
  }
}
// usuário pelo nome: {h, admin, fixed, at, by, last} ou null (fixos do segredo USERS primeiro, depois o KV)
async function getUser(env, u) {
  const f = fixedUsers(env);
  if (f[u]) return { h: f[u], admin: true, fixed: true };
  if (!env.AUTH) return null;
  return (await env.AUTH.get("u:" + u, "json")) || null;
}
// mesma coisa, guardando por 60 s na memória (cada arquivo da página passa por aqui)
async function getUserCached(env, u) {
  const c = ucache.get(u);
  if (c && Date.now() - c.t < 60000) return c.v;
  const v = await getUser(env, u);
  ucache.set(u, { v, t: Date.now() });
  return v;
}
async function checkPass(env, user, pass) {
  const rec = NAME_RE.test(user) ? await getUser(env, user) : null;
  // usuário inexistente: faz o mesmo trabalho para não revelar quem existe
  const [alg, it, salt, hash] = ((rec && rec.h) || "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$x").split("$");
  if (alg !== "pbkdf2") return null;
  const h = await pbkdf2(pass, unb64(salt), Math.min(+it || ITER, ITER));
  return rec && same(h, hash) ? rec : null;
}
// todos os usuários (fixos + KV) para a tela Usuários
async function listUsers(env) {
  const out = [];
  const f = fixedUsers(env);
  Object.keys(f).forEach(u => out.push({ u, admin: true, fixed: true }));
  if (env.AUTH) {
    let cursor;
    do {
      const r = await env.AUTH.list({ prefix: "u:", cursor });
      for (const k of r.keys) {
        const u = k.name.slice(2);
        if (f[u]) continue;
        const v = (await env.AUTH.get(k.name, "json")) || {};
        out.push({ u, admin: !!v.admin, at: v.at || "", by: v.by || "", last: v.last || "" });
      }
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
  }
  return out.sort((a, b) => (a.u < b.u ? -1 : 1));
}
async function putUser(env, u, rec) {
  await env.AUTH.put("u:" + u, JSON.stringify(rec));
  ucache.delete(u);
}

// ------------------------------------------------------------------ sessão
async function makeSession(env, user) {
  const exp = Date.now() + SESSION_H * 3600e3;
  const body = encodeURIComponent(user) + "|" + exp;
  return body + "|" + (await hmac(env.SESSION_SECRET, body));
}
// usuário da sessão (assinatura válida, não vencida e o usuário ainda existe) ou null
async function readSession(env, req) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + COOKIE + "=([^;]+)"));
  if (!m || !env.SESSION_SECRET) return null;
  const [u, exp, sig] = decodeURIComponent(m[1]).split("|");
  if (!u || !exp || !sig || +exp < Date.now()) return null;
  if (!same(sig, await hmac(env.SESSION_SECRET, u + "|" + exp))) return null;
  const name = decodeURIComponent(u);
  const rec = await getUserCached(env, name);
  return rec ? { u: name, admin: !!rec.admin, fixed: !!rec.fixed } : null;
}

// ------------------------------------------------------------------ respostas
const SEC = {
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000"
};
function page(html, status = 200, extra = {}) {
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SEC, ...extra }
  });
}
function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC } });
}
const redirect = (to, extra = {}) => new Response(null, { status: 302, headers: { Location: to, ...SEC, ...extra } });

// casca visual comum (login, senha, administração): fundo escuro com o vermelho da ferramenta
function shell(title, body, wide) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>TELEBIT RAN · ${esc(title)}</title><link rel="icon" type="image/png" href="https://i.imgur.com/S6EvitM.png">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:${wide ? "flex-start" : "center"};justify-content:center;font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif;
background:radial-gradient(1200px 600px at 10% 0%,#3a0d10 0%,#14161b 55%,#0d0f13 100%);color:#e8eaf0;padding:${wide ? "40px 16px" : "0"}}
.box{width:${wide ? "min(980px,96vw)" : "min(380px,92vw)"};background:#1b1e25;border:1px solid #2c313b;border-radius:16px;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.top{display:flex;align-items:center;gap:12px;margin-bottom:22px}.top img{height:46px}.top h1{margin:0;font-size:18px;letter-spacing:.3px}.top span{font-size:12px;color:#9aa3b2}
.top .sp{flex:1}.top a{color:#cfd5e2;font-size:13px;text-decoration:none;border:1px solid #343a46;border-radius:8px;padding:6px 12px}.top a:hover{background:#262a33}
label{display:block;font-size:12.5px;font-weight:600;color:#aeb6c4;margin:14px 0 5px}
input[type=text],input[type=password]{width:100%;padding:10px 12px;border-radius:9px;border:1px solid #343a46;background:#12151b;color:#fff;font-size:14.5px;outline:none}
input:focus{border-color:#c7000b;box-shadow:0 0 0 3px rgba(199,0,11,.25)}
button{padding:11px 16px;border:0;border-radius:9px;background:#c7000b;color:#fff;font-size:14px;font-weight:700;cursor:pointer}button:hover{background:#a80009}button:disabled{opacity:.5;cursor:not-allowed}
button.g{background:#2a2f39;color:#e8eaf0;font-weight:600}button.g:hover{background:#343a46}button.sm{padding:6px 10px;font-size:12.5px}
button.d{background:transparent;color:#ff8a8a;border:1px solid #6b2a2e}button.d:hover{background:#3a1518}
.full{width:100%;margin-top:22px}.msg{margin-top:14px;font-size:13px;min-height:18px}.err{color:#ff8a8a}.ok{color:#7ee2a8}
.foot{margin-top:18px;font-size:11px;color:#6f7888;text-align:center}
h2{font-size:15px;margin:22px 0 10px;color:#fff}.muted{color:#9aa3b2;font-size:12.5px}
table{width:100%;border-collapse:collapse;font-size:13.5px}th{text-align:left;font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:#9aa3b2;border-bottom:1px solid #2c313b;padding:8px}
td{padding:9px 8px;border-bottom:1px solid #23272f;vertical-align:middle}td.a{text-align:right;white-space:nowrap}td.a button{margin-left:6px}
.tag{font-size:11px;font-weight:700;border-radius:10px;padding:2px 8px;background:#3a1518;color:#ff9a9a}.tag.f{background:#2a2f39;color:#cfd5e2}
.row{display:grid;grid-template-columns:1fr 1fr auto auto;gap:10px;align-items:end}.row label{margin-top:0}.chk{display:flex;align-items:center;gap:6px;font-size:13px;color:#cfd5e2;padding-bottom:10px}
pre{white-space:pre-wrap;word-break:break-all;background:#0d0f13;padding:12px;border-radius:8px;font-size:12px;margin-top:14px}
@media(max-width:700px){.row{grid-template-columns:1fr}}
</style></head><body>${body}</body></html>`;
}
const brand = (sub, links = "") =>
  `<div class="top"><img src="https://i.imgur.com/S6EvitM.png" alt="" onerror="this.remove()"><div><h1>TELEBIT RAN</h1><span>${esc(sub)}</span></div><span class="sp"></span>${links}</div>`;

// tela de login
function loginPage(msg, user = "", next = "/") {
  return shell(
    "Entrar",
    `<form class="box" method="POST" action="/login" autocomplete="on">${brand("Ferramenta Huawei · acesso restrito")}
<input type="hidden" name="next" value="${esc(next)}">
<label for="u">Usuário</label><input id="u" name="u" type="text" value="${esc(user)}" autocomplete="username" autocapitalize="none" required autofocus>
<label for="p">Senha</label><input id="p" name="p" type="password" autocomplete="current-password" required>
<button class="full" type="submit">Entrar</button><div class="msg err">${esc(msg || "")}</div>
<div class="foot">RF Team · Telebit</div></form>`
  );
}
// gera a linha de um administrador fixo (segredo USERS); o hash é feito no navegador
function genPage() {
  return shell(
    "Gerar administrador",
    `<div class="box">${brand("Linha de administrador fixo (segredo USERS)")}
<p class="muted">Use só para administradores fixos. Os demais usuários são cadastrados na tela <b>Usuários</b>, dentro da ferramenta.</p>
<label>Usuário<input id="u" type="text" autocapitalize="none"></label><label>Senha<input id="p" type="password"></label>
<button class="full" id="g" type="button">Gerar</button><pre id="o"></pre></div>
<script>
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
document.getElementById("g").onclick=async()=>{const u=document.getElementById("u").value.trim().toLowerCase(),p=document.getElementById("p").value;
if(!/^[a-z0-9._-]{2,32}$/.test(u)||p.length<10){document.getElementById("o").textContent="Usuário (letras, números, . _ -) e senha de 10+ caracteres.";return;}
const salt=crypto.getRandomValues(new Uint8Array(16)),k=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveBits"]);
const h=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:100000},k,256);
document.getElementById("o").textContent='"'+u+'": "pbkdf2$100000$'+b64(salt)+'$'+b64(h)+'"';};
</script>`
  );
}
// troca da própria senha
function senhaPage(s) {
  return shell(
    "Minha senha",
    `<form class="box" id="f">${brand("Trocar minha senha · " + s.u, '<a href="/">← Ferramenta</a>')}
${s.fixed ? '<p class="muted">Você é administrador fixo (segredo USERS no Cloudflare): sua senha muda gerando uma linha nova em /login?gerar.</p>' : ""}
<label>Senha atual<input id="o" type="password" autocomplete="current-password" required></label>
<label>Nova senha (10+ caracteres)<input id="n" type="password" autocomplete="new-password" required minlength="10"></label>
<label>Repita a nova senha<input id="n2" type="password" autocomplete="new-password" required minlength="10"></label>
<button class="full" type="submit"${s.fixed ? " disabled" : ""}>Trocar senha</button><div class="msg" id="m"></div></form>
<script>
document.getElementById("f").onsubmit=async e=>{e.preventDefault();const m=document.getElementById("m"),n=document.getElementById("n").value;
if(n!==document.getElementById("n2").value){m.className="msg err";m.textContent="As duas senhas novas não batem.";return;}
const r=await fetch("/senha",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({old:document.getElementById("o").value,new:n})});
const j=await r.json().catch(()=>({}));m.className="msg "+(r.ok?"ok":"err");m.textContent=r.ok?"Senha trocada ✓":(j.e||"Falhou.");if(r.ok)e.target.reset();};
</script>`
  );
}
// administração de usuários (só administradores)
function adminPage(s, env) {
  const noKv = !env.AUTH;
  return shell(
    "Usuários",
    `<div class="box">${brand("Usuários da ferramenta", '<a href="/senha">Minha senha</a><a href="/">← Ferramenta</a>')}
${noKv ? '<p class="msg err">O armazenamento de usuários (KV “AUTH”) ainda não está ligado ao Worker. Por enquanto só os administradores fixos entram.</p>' : ""}
<h2>Cadastrar usuário</h2>
<form class="row" id="add"><label>Usuário<input id="nu" type="text" autocapitalize="none" placeholder="ex.: t1234567" required></label>
<label>Senha inicial (10+ caracteres)<input id="np" type="text" autocomplete="off" required minlength="10"></label>
<label class="chk"><input id="na" type="checkbox"> Administrador</label><button type="submit"${noKv ? " disabled" : ""}>Cadastrar</button></form>
<div class="msg" id="m"></div>
<h2>Usuários</h2><table><thead><tr><th>Usuário</th><th>Perfil</th><th>Cadastrado</th><th>Último acesso</th><th></th></tr></thead><tbody id="t"><tr><td colspan="5" class="muted">Carregando…</td></tr></tbody></table>
<p class="muted" style="margin-top:16px">Passe a senha inicial para a pessoa; ela troca em <b>Minha senha</b>. Remover alguém derruba a sessão dele em até 1 minuto.
Administradores fixos (segredo USERS) não podem ser removidos por aqui.</p></div>
<script>
const me=${JSON.stringify(s.u)},$=id=>document.getElementById(id);
const e=x=>String(x==null?"":x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const dt=x=>x?new Date(x).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"}):"—";
async function api(o){const r=await fetch("/admin/api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.e||"falhou");return j;}
function msg(t,ok){$("m").className="msg "+(ok?"ok":"err");$("m").textContent=t;}
async function load(){try{const j=await api({op:"list"});$("t").innerHTML=j.users.map(x=>"<tr><td><b>"+e(x.u.toUpperCase())+"</b>"+(x.u===me?' <span class=muted>(você)</span>':"")+"</td><td>"+
(x.fixed?'<span class="tag f">admin fixo</span>':x.admin?'<span class=tag>admin</span>':'<span class=muted>usuário</span>')+"</td><td>"+(x.fixed?"—":dt(x.at)+(x.by?' <span class=muted>por '+e(x.by.toUpperCase())+"</span>":""))+"</td><td>"+dt(x.last)+'</td><td class=a>'+
(x.fixed?"":'<button class="g sm" data-o=reset data-u="'+e(x.u)+'">Nova senha</button><button class="g sm" data-o=adm data-u="'+e(x.u)+'" data-a="'+(x.admin?0:1)+'">'+(x.admin?"Tirar admin":"Tornar admin")+'</button>'+
(x.u===me?"":'<button class="d sm" data-o=del data-u="'+e(x.u)+'">Remover</button>'))+"</td></tr>").join("");}catch(err){msg(err.message);}}
$("add").onsubmit=async ev=>{ev.preventDefault();const u=$("nu").value.trim().toLowerCase();try{await api({op:"add",u,p:$("np").value,admin:$("na").checked});msg("Usuário "+u.toUpperCase()+" cadastrado ✓",1);ev.target.reset();load();}catch(err){msg(err.message);}};
$("t").onclick=async ev=>{const b=ev.target.closest("[data-o]");if(!b)return;const u=b.dataset.u,o=b.dataset.o,U=u.toUpperCase();try{
if(o==="del"){if(!confirm("Remover "+U+"? A pessoa perde o acesso em até 1 minuto."))return;await api({op:"del",u});msg(U+" removido ✓",1);}
else if(o==="reset"){const p=prompt("Nova senha para "+U+" (10+ caracteres):");if(!p)return;await api({op:"reset",u,p});msg("Senha de "+U+" trocada ✓ — passe a nova senha para a pessoa.",1);}
else if(o==="adm"){await api({op:"admin",u,admin:b.dataset.a==="1"});msg("Perfil de "+U+" alterado ✓",1);}
load();}catch(err){msg(err.message);}};
load();
</script>`,
    true
  );
}

// ------------------------------------------------------------------ bloqueio por tentativas erradas (IP + usuário)
function lockedFor(key) {
  const t = tries.get(key);
  return t && t.until && t.until > Date.now() ? Math.ceil((t.until - Date.now()) / 60000) : 0;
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
// pedido de API veio da própria página? (barra uso por outro site)
const sameOrigin = (req, url) => {
  const o = req.headers.get("Origin");
  return !o || o === url.origin;
};

// API da tela Usuários: listar, cadastrar, nova senha, admin sim/não, remover
async function adminApi(env, s, body) {
  const op = body.op;
  if (op === "list") return json({ users: await listUsers(env) });
  if (!env.AUTH) return json({ e: "KV AUTH não ligado ao Worker." }, 503);
  const u = String(body.u || "")
    .trim()
    .toLowerCase();
  if (!NAME_RE.test(u)) return json({ e: "Usuário inválido (2–32: letras, números, . _ -)." }, 400);
  if (fixedUsers(env)[u]) return json({ e: "Administrador fixo: muda só pelo segredo USERS no Cloudflare." }, 400);
  const cur = await env.AUTH.get("u:" + u, "json");
  const now = new Date().toISOString();
  if (op === "add") {
    if (cur) return json({ e: "Já existe o usuário " + u.toUpperCase() + "." }, 409);
    if (String(body.p || "").length < 10) return json({ e: "Senha com pelo menos 10 caracteres." }, 400);
    await putUser(env, u, { h: await makeHash(String(body.p)), admin: !!body.admin, at: now, by: s.u });
    return json({ ok: 1 });
  }
  if (!cur) return json({ e: "Usuário " + u.toUpperCase() + " não existe." }, 404);
  if (op === "reset") {
    if (String(body.p || "").length < 10) return json({ e: "Senha com pelo menos 10 caracteres." }, 400);
    await putUser(env, u, { ...cur, h: await makeHash(String(body.p)), pw: now, pwBy: s.u });
    return json({ ok: 1 });
  }
  if (op === "admin") {
    if (u === s.u && !body.admin) return json({ e: "Você não pode tirar o próprio perfil de administrador." }, 400);
    await putUser(env, u, { ...cur, admin: !!body.admin });
    return json({ ok: 1 });
  }
  if (op === "del") {
    if (u === s.u) return json({ e: "Você não pode remover a si mesmo." }, 400);
    await env.AUTH.delete("u:" + u);
    ucache.delete(u);
    return json({ ok: 1 });
  }
  return json({ e: "Operação desconhecida." }, 400);
}

// repassa GET/POST da ferramenta ao Apps Script com a chave (só chega aqui quem tem sessão)
async function histProxy(env, req, url) {
  if (req.method !== "GET" && req.method !== "POST") return json({ ok: false, erro: "método não permitido" }, 405);
  if (req.method === "POST" && !sameOrigin(req, url)) return json({ ok: false, erro: "origem não permitida" }, 403);
  const to = new URL(HIST_GS);
  for (const [k, v] of url.searchParams) if (k !== "k") to.searchParams.append(k, v);
  if (env.HIST_KEY) to.searchParams.set("k", env.HIST_KEY);
  const opt =
    req.method === "POST" ? { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: await req.text() } : {};
  try {
    const r = await fetch(to.toString(), { ...opt, redirect: "follow" });
    const t = await r.text();
    // o Google responde HTML quando dá erro interno ou a implantação saiu do ar
    if (!r.ok || !/^\s*[{[]/.test(t)) return json({ ok: false, erro: "o Google não respondeu como esperado (" + r.status + ")" }, 502);
    return new Response(t, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC } });
  } catch (e) {
    return json({ ok: false, erro: "sem conexão com o Google" }, 502);
  }
}

// ------------------------------------------------------------------ grupos de abas da aba 17 (compartilhados por todos)
// KV AUTH, uma chave por grupo ("g:<id>") para duas pessoas mexendo em grupos diferentes não se atropelarem:
// {id, name, mos:["<seção>:<MO>"], at (ms da gravação), by (quem), del?}. Apagado fica como marca del:true (some para todos).
// GET = todos · POST {id, name, mos, del, base}: base = "at" que a tela conhecia; se alguém gravou depois, 409 com o atual.
async function gruposApi(env, s, req, url) {
  if (!env.AUTH) return json({ e: "KV AUTH não ligado ao Worker." }, 503);
  if (req.method === "GET") {
    const keys = [];
    let cursor;
    do {
      const r = await env.AUTH.list({ prefix: "g:", cursor });
      r.keys.forEach(k => keys.push(k.name));
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    const L = await Promise.all(keys.map(k => env.AUTH.get(k, "json")));
    return json({ user: s.u, groups: L.filter(Boolean) });
  }
  if (req.method !== "POST" || !sameOrigin(req, url)) return json({ e: "pedido inválido" }, 400);
  const t = await req.text();
  let b = null;
  try {
    b = t.length < 40000 ? JSON.parse(t) : null;
  } catch (e) {}
  const del = !!(b && b.del);
  const name = b && typeof b.name === "string" ? b.name.trim() : "";
  const okMos =
    b && Array.isArray(b.mos) && b.mos.length <= 300 && b.mos.every(m => typeof m === "string" && /^\w{1,60}:\w{1,80}$/.test(m));
  if (!b || !/^[a-z0-9]{2,40}$/.test(String(b.id)) || (!del && (!name || name.length > 80 || !okMos)))
    return json({ e: "grupo inválido" }, 400);
  const key = "g:" + b.id;
  const cur = await env.AUTH.get(key, "json");
  if (cur && cur.at > (+b.base || 0)) return json({ e: "conflito", cur }, 409);
  const g = { id: String(b.id), name, mos: del ? [] : [...new Set(b.mos)], at: Math.max(Date.now(), (+b.base || 0) + 1), by: s.u };
  if (del) g.del = true;
  await env.AUTH.put(key, JSON.stringify(g));
  return json({ ok: 1, at: g.at, by: g.by });
}

// ------------------------------------------------------------------ sites da aba 17 (Edição de site) para todos os usuários
// KV AUTH: "x:<sha256 do texto>" = XML original em gzip (gravado uma vez, nunca muda; vários sites podem usar o mesmo) ·
// "s:<id>" = mudanças do site (JSON da página) com o resumo em metadata {site, file, ver, size, nch, x, at, by, prev, own, del}.
//   GET /api/sites            lista (só os resumos)      GET ?id=…      mudanças (resumo no cabeçalho X-Site)
//   GET ?id=…&meta=1          só o resumo                GET ?x=<hash>  XML original (gzip)     GET ?x=…&has=1  já existe?
//   PUT ?x=<hash>             sobe o XML original        POST ?id=…&base=<at lido>&m=<resumo>   grava (409 = alguém gravou antes)
//   POST ?id=…&base=…&del=1   apaga para todos (só quem criou ou administrador; some de vez em 30 dias)
const SITE_ID = /^s[a-z0-9]{8,40}$/;
const SITE_MAX = 24 * 1024 * 1024; // limite do KV: 25 MiB por valor
async function sitesApi(env, s, req, url) {
  if (!env.AUTH) return json({ e: "KV AUTH não ligado ao Worker." }, 503);
  const q = url.searchParams;
  const id = q.get("id") || "";
  const x = q.get("x") || "";
  if (x && !/^[0-9a-f]{64}$/.test(x)) return json({ e: "pedido inválido" }, 400);
  if (id && !SITE_ID.test(id)) return json({ e: "pedido inválido" }, 400);
  if (req.method === "GET") {
    if (x) {
      const b = await env.AUTH.get("x:" + x, "stream");
      if (q.get("has")) {
        if (b) await b.cancel();
        return json({ has: !!b });
      }
      if (!b) return json({ e: "o XML original deste site não está na nuvem" }, 404);
      return new Response(b, {
        headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, max-age=31536000, immutable", ...SEC }
      });
    }
    if (id) {
      const r = await env.AUTH.getWithMetadata("s:" + id, "stream");
      if (!r.value || !r.metadata) return json({ e: "este site não está na nuvem" }, 404);
      if (q.get("meta")) {
        await r.value.cancel();
        return json({ m: r.metadata });
      }
      return new Response(r.value, {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "X-Site": encodeURIComponent(JSON.stringify(r.metadata)),
          ...SEC
        }
      });
    }
    const sites = [];
    let cursor;
    do {
      const r = await env.AUTH.list({ prefix: "s:", cursor });
      r.keys.forEach(k => k.metadata && sites.push({ id: k.name.slice(2), ...k.metadata }));
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    return json({ user: s.u, admin: !!s.admin, sites });
  }
  if ((req.method !== "POST" && req.method !== "PUT") || !sameOrigin(req, url)) return json({ e: "pedido inválido" }, 400);
  if (+(req.headers.get("Content-Length") || 0) > SITE_MAX) return json({ e: "arquivo grande demais para a nuvem" }, 413);
  if (req.method === "PUT") {
    if (!x) return json({ e: "pedido inválido" }, 400);
    const b = await req.arrayBuffer();
    const u = new Uint8Array(b, 0, Math.min(2, b.byteLength));
    if (b.byteLength > SITE_MAX || u[0] !== 0x1f || u[1] !== 0x8b) return json({ e: "XML inválido" }, 400);
    await env.AUTH.put("x:" + x, b);
    return json({ ok: 1 });
  }
  if (!id) return json({ e: "pedido inválido" }, 400);
  const key = "s:" + id;
  const base = +q.get("base") || 0;
  const cur = await env.AUTH.getWithMetadata(key, "text");
  const cm = cur.metadata;
  if (cm && cm.at > base) return json({ e: "conflito", cur: cm }, 409);
  const at = Math.max(Date.now(), base + 1);
  if (q.get("del")) {
    if (!cm) return json({ ok: 1, at });
    if (cm.own !== s.u && !s.admin)
      return json({ e: "só quem criou (" + String(cm.own).toUpperCase() + ") ou um administrador tira este site da nuvem" }, 403);
    await env.AUTH.put(key, cur.value || "{}", { metadata: { ...cm, del: true, at, by: s.u, prev: base }, expirationTtl: 30 * 86400 });
    return json({ ok: 1, at });
  }
  let m = null;
  try {
    m = JSON.parse(q.get("m") || "");
  } catch (e) {}
  const t = await req.text();
  if (!m || !m.site || !/^[0-9a-f]{64}$/.test(String(m.x)) || !/^\{/.test(t) || t.length > SITE_MAX)
    return json({ e: "site inválido" }, 400);
  const cut = (v, n) => String(v == null ? "" : v).slice(0, n);
  const meta = { site: cut(m.site, 60), file: cut(m.file, 100), ver: cut(m.ver, 50), size: +m.size || 0, nch: +m.nch || 0, x: m.x };
  Object.assign(meta, { at, by: s.u, prev: base, own: cm ? cm.own : s.u });
  await env.AUTH.put(key, t, { metadata: meta });
  return json({ ok: 1, at, by: s.u, own: meta.own });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const ip = req.headers.get("CF-Connecting-IP") || "?";
    const P = url.pathname;

    if (P === "/login" && url.searchParams.has("gerar")) return page(genPage());
    // diagnóstico da configuração (só diz se cada item existe e quem são os administradores fixos — nunca os valores)
    if (P === "/login" && url.searchParams.has("diag")) {
      let n;
      try {
        n = "OK · administradores fixos: " + (Object.keys(JSON.parse(env.USERS || "")).join(", ") || "(vazio)");
      } catch (e) {
        n = env.USERS ? "JSON inválido" : "NÃO EXISTE";
      }
      const L = [
        "SESSION_SECRET: " + (env.SESSION_SECRET ? "OK (" + String(env.SESSION_SECRET).length + " caracteres)" : "NÃO EXISTE"),
        "USERS: " + n,
        "KV AUTH (usuários da tela Usuários): " + (env.AUTH ? "OK" : "não ligado"),
        "HIST_KEY (chave do histórico): " + (env.HIST_KEY ? "OK" : "não criada — histórico ainda aberto"),
        "ASSETS: " + (env.ASSETS ? "OK" : "faltando (wrangler.jsonc não aplicado)"),
        "Sessão: " + SESSION_H + " h"
      ];
      return new Response(L.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...SEC } });
    }
    if (P === "/logout") return redirect("/login", { "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });

    if (P === "/login" && req.method === "POST") {
      if (!env.SESSION_SECRET) return page(loginPage("Login ainda não configurado: falta o segredo SESSION_SECRET. Veja /login?diag"), 503);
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
      const rec = await checkPass(env, user, pass);
      if (rec) {
        tries.delete(key);
        if (!rec.fixed && env.AUTH) await putUser(env, user, { ...rec, last: new Date().toISOString() }).catch(() => {});
        const c = await makeSession(env, user);
        return new Response(null, {
          status: 303,
          headers: {
            Location: next,
            "Set-Cookie": `${COOKIE}=${encodeURIComponent(c)}; Path=/; Max-Age=${SESSION_H * 3600}; HttpOnly; Secure; SameSite=Strict`,
            ...SEC
          }
        });
      }
      fail(key);
      await new Promise(r => setTimeout(r, 800)); // atrasa cada erro
      return page(loginPage("Usuário ou senha incorretos.", user, next), 401);
    }

    const s = await readSession(env, req);
    if (!s) {
      if (P === "/login") return page(loginPage("", "", safeNext(url.searchParams.get("next"))));
      const nav = (req.headers.get("Accept") || "").includes("text/html");
      if (!nav) return new Response("login necessário", { status: 401, headers: { "Cache-Control": "no-store", ...SEC } });
      return redirect("/login?next=" + encodeURIComponent(P + url.search));
    }
    if (P === "/login") return redirect("/");
    if (P === "/whoami") return json({ user: s.u, admin: s.admin });

    if (P === "/api/hist") return histProxy(env, req, url);
    if (P === "/api/grupos") return gruposApi(env, s, req, url);
    if (P === "/api/sites") return sitesApi(env, s, req, url);

    // troca da própria senha
    if (P === "/senha") {
      if (req.method !== "POST") return page(senhaPage(s));
      if (!sameOrigin(req, url)) return json({ e: "origem não permitida" }, 403);
      if (s.fixed) return json({ e: "Administrador fixo: troque pelo segredo USERS." }, 400);
      const b = await req.json().catch(() => ({}));
      if (String(b.new || "").length < 10) return json({ e: "Nova senha com pelo menos 10 caracteres." }, 400);
      const key = ip + "|" + s.u;
      if (lockedFor(key)) return json({ e: "Muitas tentativas. Aguarde alguns minutos." }, 429);
      const rec = await checkPass(env, s.u, String(b.old || ""));
      if (!rec) {
        fail(key);
        return json({ e: "Senha atual incorreta." }, 400);
      }
      await putUser(env, s.u, { ...rec, h: await makeHash(String(b.new)), pw: new Date().toISOString(), pwBy: s.u });
      return json({ ok: 1 });
    }

    // administração de usuários (só administradores)
    if (P === "/admin" || P === "/admin/api") {
      if (!s.admin)
        return P === "/admin"
          ? page(shell("Sem acesso", `<div class="box">${brand("Só administradores", '<a href="/">← Ferramenta</a>')}</div>`), 403)
          : json({ e: "Só administradores." }, 403);
      if (P === "/admin") return page(adminPage(s, env));
      if (req.method !== "POST" || !sameOrigin(req, url)) return json({ e: "pedido inválido" }, 400);
      return adminApi(env, s, await req.json().catch(() => ({})));
    }

    // logado: entrega o arquivo estático (sem cache compartilhado — conteúdo restrito)
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "private, no-cache");
    for (const k in SEC) out.headers.set(k, SEC[k]);
    return out;
  }
};
