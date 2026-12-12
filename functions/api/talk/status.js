// 只报有没有新话，不暴露内容。三叶这边靠它知道雨果说话了。
export async function onRequestGet({ env }) {
  let pending = 0;
  let latest = "";
  try {
    const raw = env.TALK_KV ? await env.TALK_KV.get("inbox") : null;
    const inbox = raw ? JSON.parse(raw) : [];
    pending = Array.isArray(inbox) ? inbox.length : 0;
    latest = pending ? String(inbox[inbox.length - 1].id || "") : "";
  } catch {
    pending = 0;
  }
  return new Response(JSON.stringify({ pending, latest }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
