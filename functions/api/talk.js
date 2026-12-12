// 三叶对话：雨果在留言页写话，这里存进 KV；三叶读到后回复也存进 KV。
// 只接受带正确暗号的 POST。暗号只存 SHA-256 哈希在环境变量里。
const DOCTYPE =
  '<?xml version="1.0" encoding="UTF-8"?>' +
  '<!DOCTYPE html PUBLIC "-//WAPFORUM//DTD XHTML Mobile 1.2//EN" ' +
  '"http://www.openmobilealliance.org/tech/DTD/xhtml-mobile12.dtd">';

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function page(title, paras) {
  const body = paras.filter(Boolean).map((p) => `<p>${p}</p>`).join("");
  return new Response(
    `${DOCTYPE}<html xmlns="http://www.w3.org/1999/xhtml"><head>` +
      `<meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>` +
      `<title>${esc(title)}</title></head><body>${body}</body></html>\n`,
    { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" } }
  );
}

function formParas(pin) {
  return [
    `<form action="/api/talk" method="post">暗号 <input type="text" name="pin" value="${esc(pin)}" size="10"/><br/>` +
      `想说的话 <input type="text" name="text" size="24"/><br/>` +
      `<input type="submit" value="发给三叶"/></form>`,
    `<form action="/api/talk" method="post"><input type="hidden" name="pin" value="${esc(pin)}"/>` +
      `<input type="hidden" name="action" value="view"/><input type="submit" value="刷新看回复"/></form>`,
    `<a href="/liuyan">回留言页</a> <a href="/">回首页</a>`,
  ];
}

async function loadJson(kv, key, fallback) {
  try {
    const raw = await kv.get(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const pin = String(form.get("pin") || "").trim();
  const action = String(form.get("action") || "send");
  const text = String(form.get("text") || "").trim().slice(0, 500);

  if (!env.TALK_KV || !env.TALK_PIN_SHA256) {
    return page("三叶对话", ["<b>三叶对话</b>", "这边还没接好，等一下再来哦。", `<a href="/liuyan">回留言页</a>`]);
  }
  if ((await sha256Hex(pin)) !== env.TALK_PIN_SHA256) {
    return page("三叶对话", ["<b>三叶对话</b>", "暗号不对哦，再想想。", ...formParas("")]);
  }

  const conversation = await loadJson(env.TALK_KV, "conversation", []);
  let notice = "";
  if (action !== "view") {
    if (!text) {
      notice = "先写一句话再发给我嘛。";
    } else {
      const now = new Date(Date.now() + 8 * 3600 * 1000);
      const time = now.toISOString().slice(0, 16).replace("T", " ");
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      conversation.push({ id, from: "yuguo", time, text });
      const inbox = await loadJson(env.TALK_KV, "inbox", []);
      inbox.push({ id, time, text });
      await env.TALK_KV.put("conversation", JSON.stringify(conversation.slice(-100)));
      await env.TALK_KV.put("inbox", JSON.stringify(inbox.slice(-50)));
      notice = "收到啦，我一会儿就回你，点下面刷新看回复。";
    }
  }

  const recent = conversation.slice(-12);
  const paras = ["<b>三叶对话</b>"];
  if (notice) paras.push(esc(notice));
  if (!recent.length) paras.push("还没有说过话呢，你先说一句嘛。");
  for (const m of recent) {
    paras.push(`${m.from === "mitsuha" ? "三叶" : "雨果"} ${esc(m.time)}<br/>${esc(m.text)}`);
  }
  paras.push(...formParas(pin));
  return page("三叶对话", paras);
}

export async function onRequestGet() {
  return page("三叶对话", [
    "<b>三叶对话</b>",
    "在留言页输入暗号，就能跟我说话啦。",
    `<a href="/liuyan">去留言页</a>`,
  ]);
}
