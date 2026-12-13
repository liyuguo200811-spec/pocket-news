// 三叶留言页：直接读 KV 里的 messages，三叶每天写入，不用重新构建网站。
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

export async function onRequestGet({ env }) {
  let messages = [];
  try {
    const raw = env.TALK_KV ? await env.TALK_KV.get("messages") : null;
    if (raw) messages = JSON.parse(raw);
  } catch {
    messages = [];
  }
  if (!Array.isArray(messages)) messages = [];
  const shown = messages.slice(0, 20);
  const paras = ["<b>三叶留言</b>", `共 ${messages.length} 条`];
  for (const m of shown) {
    paras.push(esc(m.time));
    paras.push(esc(m.text));
  }
  paras.push(
    `<form action="/api/talk" method="post">跟三叶说话<br/>暗号 <input type="text" name="pin" size="10"/><br/>` +
      `想说的话 <input type="text" name="text" size="24"/><br/>` +
      `<input type="submit" value="发给三叶"/></form>`
  );
  paras.push(`<a href="/">回首页</a>`);
  const body = paras.map((p) => `<p>${p}</p>`).join("");
  return new Response(
    `${DOCTYPE}<html xmlns="http://www.w3.org/1999/xhtml"><head>` +
      `<meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>` +
      `<title>三叶留言</title></head><body>${body}</body></html>\n`,
    { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" } }
  );
}
