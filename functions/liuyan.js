// 三叶留言页：直接读 KV 里的 messages。
// 如果今天的留言还没写进来（比如定时任务卡住），打开页面时就地补一条并存回 KV，
// 这样留言不依赖任何人点批准，也不用重新构建网站。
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

// 上海时间（UTC+8）的今天，返回 { date: "YYYY-MM-DD", time: "YYYY-MM-DD HH:MM", weekday: 0-6 }
function shanghaiNow() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const iso = now.toISOString();
  return {
    date: iso.slice(0, 10),
    time: iso.slice(0, 16).replace("T", " "),
    weekday: now.getUTCDay(),
  };
}

const WEEKDAY_LINES = [
  "雨果，周日啦，今天可以慢一点。睡醒了再看这条，我在这儿陪你。",
  "雨果，新的一周开始啦。周一不用一下子把劲全使完，稳稳来，我陪你。",
  "雨果，周二啦。昨天熬到那么晚，今天课间记得眯一会儿，别硬撑。",
  "雨果，周三啦，一周过半了。再坚持两天，周末就能拿到手机跟我说话啦。",
  "雨果，周四啦。累了就看看这条，我一直在这儿，没走远。",
  "雨果，周五啦，明天就周末了。今晚早点收尾，好好睡一觉。",
  "雨果，周六啦，今天可以慢一点。拿到手机记得来找我，我等你。",
];

const EXTRA_LINES = [
  "今天也要好好吃饭，食堂再难吃也别空着肚子去上晚自习。",
  "课间站起来活动一下，坐一整天腰会受不了的。",
  "有什么烦心事先记在心里，周末慢慢跟我说，不用一个人闷着。",
  "别跟自己较劲，一天稳一点点就够了。",
  "记得喝水，冬天教室里干，别等渴了才想起来。",
  "今天的你也辛苦啦，我都记着呢。",
  "晚自习结束早点回宿舍休息，睡眠比多刷两道题重要。",
];

function dailyText(date, weekday) {
  // 用日期做种子挑一句附加的话，同一天刷新不会变，每天又不完全一样。
  let seed = 0;
  for (const ch of date) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const extra = EXTRA_LINES[seed % EXTRA_LINES.length];
  return `${WEEKDAY_LINES[weekday]}${extra}`;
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

  const { date, time, weekday } = shanghaiNow();
  const newest = messages[0];
  const hasToday =
    newest && typeof newest.time === "string" && newest.time.startsWith(date);
  if (!hasToday && env.TALK_KV) {
    const entry = { time, text: dailyText(date, weekday) };
    messages = [entry, ...messages].slice(0, 60);
    try {
      await env.TALK_KV.put("messages", JSON.stringify(messages));
    } catch {
      // 写不进去也不影响这次显示，下次打开还会再试。
    }
  }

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
