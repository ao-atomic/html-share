import { esc, type Env } from "./lib";

type Mail = { to: string; subject: string; text: string; html: string };

/** Resend で送る。キー未設定なら console.log に出すだけ（ローカル開発用） */
export async function sendMail(env: Env, mail: Mail): Promise<void> {
  if (!env.RESEND_API_KEY) {
    console.log(`[mail] RESEND_API_KEY 未設定のため送信せずに表示します\nTo: ${mail.to}\nSubject: ${mail.subject}\n${mail.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.MAIL_FROM || "HTML Share <noreply@example.com>",
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }),
  });
  if (!res.ok) {
    console.error(`[mail] Resend への送信に失敗しました: ${res.status} ${await res.text()}`);
    throw new Error("mail_failed");
  }
}

function wrap(body: string): string {
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Hiragino Sans','Noto Sans JP',sans-serif;font-size:15px;line-height:1.7;color:#1f2328;max-width:520px">${body}</div>`;
}

function button(href: string, label: string): string {
  return `<p><a href="${esc(href)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">${esc(label)}</a></p>`;
}

export function loginMail(to: string, link: string): Mail {
  return {
    to,
    subject: "HTML Share へのログイン",
    text: `次のリンクを開いてログインしてください（15 分間有効）。\n${link}\n\n心当たりがない場合は、このメールを無視してください。`,
    html: wrap(
      `<p>次のボタンを押してログインしてください。リンクは 15 分間有効です。</p>${button(link, "ログインする")}<p style="color:#59636e;font-size:13px">心当たりがない場合は、このメールを無視してください。</p>`,
    ),
  };
}

export function shareMail(to: string, ownerEmail: string, title: string, link: string): Mail {
  const who = `${ownerEmail} さん`;
  return {
    to,
    subject: `${who}が「${title}」を共有しました`,
    text: `${who}が「${title}」を共有しました。\n${link}`,
    html: wrap(`<p>${esc(who)}が「${esc(title)}」を共有しました。</p>${button(link, "開く")}`),
  };
}
