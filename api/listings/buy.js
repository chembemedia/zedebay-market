import { db } from "hatchable";
import { nameOf, normPhone, PAYMENT_METHODS } from "lib/shared.js";
import { notify, link } from "lib/notify.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const b = req.body || {};
  const id = Number(b.listing_id);
  const phone = normPhone(b.phone);
  const payment = PAYMENT_METHODS.includes(b.payment_method) ? b.payment_method : "to_arrange";
  const delivery = b.delivery === "delivery" ? "delivery" : "pickup";
  const note = String(b.note || "").trim().slice(0, 500);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Bad listing." });
  if (!phone) return res.status(400).json({ error: "Enter a valid Zambian mobile number so the seller can reach you." });

  // Atomic claim: only one buyer can flip an active fixed-price listing to sold.
  const { rows } = await db.query(
    "UPDATE listings SET status = 'sold' WHERE id = $1 AND type = 'fixed' AND status = 'active' AND seller_id <> $2 RETURNING seller_id, price_zmw",
    [id, req.user.id]
  );
  if (!rows.length) return res.status(409).json({ error: "Sorry, this item is no longer available." });

  const o = await db.query(
    "INSERT INTO orders (listing_id, buyer_id, buyer_name, seller_id, amount, source, payment_method, delivery, buyer_phone, note) VALUES ($1,$2,$3,$4,$5,'buy_now',$6,$7,$8,$9) RETURNING id",
    [id, req.user.id, nameOf(req.user), rows[0].seller_id, rows[0].price_zmw, payment, delivery, phone, note]
  );
  await notify(rows[0].seller_id, "Your item sold!", "<p><b>" + nameOf(req.user).replace(/</g, "") + "</b> bought your item for <b>K" + Number(rows[0].price_zmw).toLocaleString("en-US") + "</b>.</p><p><a href=\"" + link(id) + "\">See their contact details</a> and arrange handover.</p>");
  res.json({ order_id: o.rows[0].id });
}
