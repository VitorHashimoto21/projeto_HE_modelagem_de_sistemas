// Supabase Auth falso, só para a verificação local (docs/qualidade/VERIFICACAO_LOCAL.md).
// Responde ao login por senha, à renovação da sessão, ao /user e ao logout, com os usuários
// fictícios de USUARIOS_FALSOS ([{"id","email","senha"}]). Não simula o 2º fator nem o cadastro.
import http from "node:http";
import { randomUUID } from "node:crypto";
const USUARIOS = JSON.parse(process.env.USUARIOS_FALSOS ?? "[]"); // [{id,email,senha}]
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sessoes = new Map(); // token -> usuario
function emitir(u) {
  const agora = Math.floor(Date.now() / 1000);
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, email: u.email, aud: "authenticated", role: "authenticated", aal: "aal1", iat: agora, exp: agora + 3600, session_id: randomUUID() })}.${Buffer.from(randomUUID()).toString("base64url")}`;
  const refresh = randomUUID();
  sessoes.set(token, u); sessoes.set(refresh, u);
  return { access_token: token, token_type: "bearer", expires_in: 3600, expires_at: agora + 3600, refresh_token: refresh, user: usuario(u) };
}
const usuario = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-10-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, factors: [], created_at: "2026-10-01T00:00:00Z" });
http.createServer(async (req, res) => {
  let corpo = ""; for await (const c of req) corpo += c;
  const url = new URL(req.url, "http://x");
  const json = (s, o) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (url.pathname === "/auth/v1/token") {
    const b = corpo ? JSON.parse(corpo) : {};
    if (url.searchParams.get("grant_type") === "password") {
      const u = USUARIOS.find((x) => x.email === b.email && x.senha === b.password);
      return u ? json(200, emitir(u)) : json(400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials" });
    }
    const u = sessoes.get(b.refresh_token);
    return u ? json(200, emitir(u)) : json(400, { error: "invalid_grant", code: "refresh_token_not_found" });
  }
  if (url.pathname === "/auth/v1/user") {
    const u = sessoes.get((req.headers.authorization ?? "").replace(/^Bearer /, ""));
    return u ? json(200, usuario(u)) : json(401, { code: "bad_jwt", message: "invalid JWT" });
  }
  if (url.pathname === "/auth/v1/logout") { res.writeHead(204); return res.end(); }
  if (url.pathname.endsWith("/jwks.json")) return json(200, { keys: [] });
  json(404, { message: "rota falsa não implementada: " + url.pathname });
}).listen(54321, () => console.log("supabase falso em 54321"));
