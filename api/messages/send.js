import { db } from "hatchable";
import { nameOf } from "lib/shared.js";
import { notify, link } from "lib/notify.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const b = req.body || {};
  const id = Number(b.listing_id);
  const body = String(b.body || "").trim().slice(0, 1000);
  if (!Number.isInteger(id) || !body) return res.status(400).json({ error: "Type a message first." });
  const l = (await db.query("SELECT seller_id, title FROM listings WHERE id = $1", [id])).rows[0];
  if (!l) return res.status(404).json({ error: "Listing not found." });

  let to;
  if (req.user.id === l.seller_id) {
    to = String(b.to_user || "");
    const hasThread = (await db.query("SELECT 1 FROM messages WHERE listing_id = $1 AND sender_id = $2 AND recipient_id = $3 LIMIT 1", [id, to, l.seller_id])).rows.length > 0;
    if (!hasThread) return res.status(403).json({ error: "You can only reply to people who messaged you." });
  } else {
    to = l.seller_id;
  }
  const prior = (await db.query("SELECT 1 FROM messages WHERE listing_id = $1 AND sender_id = $2 AND recipient_id = $3 AND NOT is_read LIMIT 1", [id, req.user.id, to])).rows.length > 0;
  await db.query("INSERT INTO messages (listing_id, sender_id, sender_name, recipient_id, body) VALUES ($1,$2,$3,$4,$5)", [id, req.user.id, nameOf(req.user), to, body]);
  // Only email when the previous message to this person has already been read, to avoid spamming.
  if (!prior) await notify(to, "New message about " + l.title, "<p><b>" + nameOf(req.user).replace(/</g, "") + "</b> sent you a message about <b>" + l.title.replace(/</g, "") + "</b>.</p><p><a href=\"" + link(id) + "\">Open ZedBay</a> and go to Messages to reply.</p>");
  res.json({ ok: true, with: to });
}
