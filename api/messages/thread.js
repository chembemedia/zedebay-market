import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const me = req.user.id;
  const id = Number((req.query || {}).listing_id);
  const l = (await db.query("SELECT id, title, seller_id, seller_name FROM listings WHERE id = $1", [id])).rows[0];
  if (!l) return res.status(404).json({ error: "Listing not found." });
  const other = me === l.seller_id ? String((req.query || {}).with || "") : l.seller_id;
  if (!other) return res.status(400).json({ error: "Missing conversation partner." });
  const msgs = (await db.query(
    "SELECT id, sender_id, sender_name, body, created_at FROM messages WHERE listing_id = $1 AND ((sender_id = $2 AND recipient_id = $3) OR (sender_id = $3 AND recipient_id = $2)) ORDER BY id LIMIT 300",
    [id, me, other]
  )).rows;
  await db.query("UPDATE messages SET is_read = true WHERE listing_id = $1 AND sender_id = $2 AND recipient_id = $3 AND NOT is_read", [id, other, me]);
  const otherName = other === l.seller_id ? l.seller_name : ((msgs.find(m => m.sender_id === other) || {}).sender_name || "Buyer");
  res.json({ listing: { id: l.id, title: l.title }, with: other, name: otherName, me, messages: msgs.map(m => ({ id: m.id, mine: m.sender_id === me, body: m.body, at: m.created_at })) });
}
