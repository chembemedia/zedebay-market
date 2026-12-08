import { email, db } from "hatchable";

export const SITE = "https://zedbay-marketplace.hatchable.site";
export const link = (id) => SITE + "/#/listing/" + id;

// Best-effort email to a user by id. Never throws.
export async function notify(userId, subject, html) {
  try {
    const r = (await db.query("SELECT email FROM users WHERE id = $1", [userId])).rows[0];
    if (!r || !r.email) return;
    await email.send({
      to: r.email,
      subject: "ZedBay: " + subject,
      html: '<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto"><h2 style="margin:0 0 12px"><span style="color:#198a00">Zed</span><span style="color:#ef7d00">Bay</span></h2>' + html + '<p style="color:#888;font-size:12px;margin-top:24px">You received this because you have a ZedBay account.</p></div>'
    });
  } catch (e) {
    console.error("notify failed:", e && e.message);
  }
}
