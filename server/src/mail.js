import nodemailer from 'nodemailer';

const { SMTP_HOST, SMTP_PORT = 465, SMTP_USER, SMTP_PASS, MAIL_FROM = 'Severs Develop. <no-reply@severs.local>' } = process.env;
const transport = SMTP_HOST && nodemailer.createTransport({
  host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASS },
});

// Without SMTP the message is logged and returned, so the UI can show it in a "Demo mode" box.
export async function sendMail(to, subject, text) {
  if (!transport) {
    console.log(`[demo mail] to=${to} subject="${subject}"\n${text}`);
    return { demo: text };
  }
  await transport.sendMail({ from: MAIL_FROM, to, subject, text });
  return { demo: null };
}
