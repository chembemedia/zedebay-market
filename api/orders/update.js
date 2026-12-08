import { db } from "hatchable";
import { normPhone, PAYMENT_METHODS } from "lib/shared.js";
import { notify, link } from "lib/notify.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const b = req.body || {};
  const id = Number(b.order_id);
  const uid = req.user.id;
  const o = (await db.query("SELECT id, listing_id, buyer_id, seller_id, status FROM orders WHERE id = $1", [id])).rows[0];
  if (!o || (o.buyer_id !== uid && o.seller_id !== uid)) return res.status(404).json({ error: "Order not found." });

  if (b.action === "shipped" && o.seller_id === uid && o.status === "pending") {
    await db.query("UPDATE orders SET status = 'shipped' WHERE id = $1", [id]);
    await notify(o.buyer_id, "Your item is on its way", "<p>The seller marked your order as sent / handed over.</p><p><a href=\"" + link(o.listing_id) + "\">Open the order</a> and confirm when you receive it.</p>");
  } else if (b.action === "completed" && o.buyer_id === uid && o.status !== "completed") {
    await db.query("UPDATE orders SET status = 'completed' WHERE id = $1", [id]);
  } else if (b.action === "details" && o.buyer_id === uid && o.status === "pending") {
    const phone = normPhone(b.phone);
    if (!phone) return res.status(400).json({ error: "Enter a valid Zambian mobile number." });
    const payment = PAYMENT_METHODS.includes(b.payment_method) ? b.payment_method : "to_arrange";
    await db.query("UPDATE orders SET buyer_phone = $2, payment_method = $3, delivery = $4, note = $5 WHERE id = $1", [id, phone, payment, b.delivery === "delivery" ? "delivery" : "pickup", String(b.note || "").slice(0, 500)]);
  } else {
    return res.status(409).json({ error: "That action isn't available for this order right now." });
  }
  res.json({ ok: true });
}
