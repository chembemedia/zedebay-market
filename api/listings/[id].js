import { db, auth } from "hatchable";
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

  const photos = (await db.query("SELECT id FROM listing_images WHERE listing_id = $1 ORDER BY position, id", [id])).rows.map(r => r.id);
  const watchers = (await db.query("SELECT count(*)::int AS n FROM favorites WHERE listing_id = $1", [id])).rows[0].n;
  const isFav = uid ? (await db.query("SELECT 1 FROM favorites WHERE user_id = $1 AND listing_id = $2", [uid, id])).rows.length > 0 : false;
  const rating = (await db.query("SELECT COALESCE(AVG(rating), 0)::float AS avg, count(*)::int AS n FROM reviews WHERE seller_id = $1", [l.seller_id])).rows[0];

  // Contact details are shared only between the two parties of a completed sale.
  let order = null, reviewed = false;
  if (uid) {
    order = (await db.query(
      "SELECT id, buyer_id, buyer_name, buyer_phone, amount, status, payment_method, delivery FROM orders WHERE listing_id = $1 AND (buyer_id = $2 OR seller_id = $2) ORDER BY id DESC LIMIT 1",
      [id, uid]
    )).rows[0] || null;
    if (order) reviewed = (await db.query("SELECT 1 FROM reviews WHERE order_id = $1", [order.id])).rows.length > 0;
  }
  const sellerPhone = order && order.buyer_id === uid ? l.phone : null;
  const buyerPhone = order && isSeller ? order.buyer_phone : null;

  const out = { ...l };
  delete out.phone; delete out.high_bidder_id;
  res.json({
    listing: out,
    photos,
    bids,
    watchers,
    sellerRating: rating,
    viewer: {
      signedIn: !!user,
      isSeller,
      isFav,
      isHighBidder: !!uid && uid === l.high_bidder_id,
      order: order ? { id: order.id, status: order.status, amount: order.amount, payment_method: order.payment_method, delivery: order.delivery, role: isSeller ? "seller" : "buyer", sellerPhone, buyerPhone, buyerName: isSeller ? order.buyer_name : null, reviewed } : null
    }
  });
}
