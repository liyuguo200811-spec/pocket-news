// 三叶回复通道：只有带正确密钥的请求能读 inbox、写回复。
// 密钥原文只存在三叶本地，网站这边只存 SHA-256 哈希在环境变量里。
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" },
  });
}

async function loadJson(kv, key, fallback) {
  try {
    const raw = await kv.get(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function authorized(request, env) {
  if (!env.TALK_KV || !env.REPLY_SECRET_SHA256) return false;
  const secret = request.headers.get("x-reply-secret") || "";
  if (!secret) return false;
  return (await sha256Hex(secret)) === env.REPLY_SECRET_SHA256;
}

export async function onRequestGet({ request, env }) {
  if (!(await authorized(request, env))) return json({ ok: false }, 403);
  const inbox = await loadJson(env.TALK_KV, "inbox", []);
  const conversation = await loadJson(env.TALK_KV, "conversation", []);
  return json({ ok: true, inbox, conversation: conversation.slice(-20) });
}

export async function onRequestPost({ request, env }) {
  if (!(await authorized(request, env))) return json({ ok: false }, 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false }, 400);
  }
  const text = String(body.text || "").trim().slice(0, 500);
  if (!text) return json({ ok: false }, 400);
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const time = now.toISOString().slice(0, 16).replace("T", " ");
  const conversation = await loadJson(env.TALK_KV, "conversation", []);
  conversation.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    from: "mitsuha",
    time,
    text,
  });
  await env.TALK_KV.put("conversation", JSON.stringify(conversation.slice(-100)));
  await env.TALK_KV.put("inbox", "[]");
  return json({ ok: true, time });
}
