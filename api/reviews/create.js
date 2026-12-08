import { db } from "hatchable";
import { nameOf } from "lib/shared.js";
import { notify, link } from "lib/notify.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const b = req.body || {};
  const orderId = Number(b.order_id);
  const rating = Math.round(Number(b.rating));
  const comment = String(b.comment || "").trim().slice(0, 500);
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: "Choose a rating from 1 to 5 stars." });
  const o = (await db.query("SELECT id, listing_id, seller_id, buyer_id, status FROM orders WHERE id = $1", [orderId])).rows[0];
  if (!o || o.buyer_id !== req.user.id) return res.status(404).json({ error: "Order not found." });
  if (o.status !== "completed") return res.status(409).json({ error: "You can review the seller after confirming you received the item." });
  const ins = await db.query(
    "INSERT INTO reviews (order_id, listing_id, seller_id, reviewer_id, reviewer_name, rating, comment) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (order_id) DO NOTHING RETURNING id",
    [o.id, o.listing_id, o.seller_id, req.user.id, nameOf(req.user), rating, comment]
  );
  if (!ins.rows.length) return res.status(409).json({ error: "You've already reviewed this order." });
  await notify(o.seller_id, "You got a " + rating + "-star review", "<p>" + nameOf(req.user) + " left you " + rating + " star(s).</p><p><a href=\"" + link(o.listing_id) + "\">View listing</a></p>");
  res.json({ ok: true });
}
