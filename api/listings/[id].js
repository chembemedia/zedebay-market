import { db, auth, storage } from "hatchable";
import { settleEnded, mask, PRICE_SQL } from "lib/shared.js";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Bad id" });
  await settleEnded();

  const { rows } = await db.query(
    "SELECT id, seller_id, seller_name, title, description, category, condition, province, town, type, price_zmw, start_price, min_increment, current_bid, bid_count, high_bidder_id, ends_at, status, phone, created_at, (image_key IS NOT NULL) AS has_image, " +
      PRICE_SQL + " AS price FROM listings WHERE id = $1",
    [id]
  );
  const l = rows[0];
  if (!l) return res.status(404).json({ error: "Listing not found" });

  const user = await auth.getUser(req);
  const uid = user ? user.id : null;
  const isSeller = uid === l.seller_id;

  const bids = (await db.query(
    "SELECT bidder_id, bidder_name, amount, created_at FROM bids WHERE listing_id = $1 ORDER BY amount DESC LIMIT 15",
    [id]
  )).rows.map(b => ({ who: b.bidder_id === uid ? "You" : mask(b.bidder_name), amount: b.amount, at: b.created_at }));

  // Contact details are shared only between the two parties of a completed sale.
  let order = null;
  if (uid) {
    order = (await db.query(
      "SELECT id, buyer_id, buyer_name, buyer_phone, amount, status, payment_method, delivery FROM orders WHERE listing_id = $1 AND (buyer_id = $2 OR seller_id = $2) ORDER BY id DESC LIMIT 1",
      [id, uid]
    )).rows[0] || null;
  }
  const sellerPhone = order && order.buyer_id === uid ? l.phone : null;
  const buyerPhone = order && isSeller ? order.buyer_phone : null;

  const out = { ...l };
  delete out.phone; delete out.seller_id; delete out.high_bidder_id;
  res.json({
    listing: out,
    bids,
    viewer: {
      signedIn: !!user,
      isSeller,
      isHighBidder: !!uid && uid === l.high_bidder_id,
      order: order ? { id: order.id, status: order.status, amount: order.amount, payment_method: order.payment_method, delivery: order.delivery, role: isSeller ? "seller" : "buyer", sellerPhone, buyerPhone, buyerName: isSeller ? order.buyer_name : null } : null
    }
  });
}
