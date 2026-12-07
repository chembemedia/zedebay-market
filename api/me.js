import { db } from "hatchable";
import { settleEnded } from "lib/shared.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  await settleEnded();
  const uid = req.user.id;
  const [mine, bids, buys, sales] = await Promise.all([
    db.query("SELECT id, title, type, status, bid_count, created_at, ends_at, COALESCE(current_bid, start_price, price_zmw) AS price, (image_key IS NOT NULL) AS has_image FROM listings WHERE seller_id = $1 ORDER BY created_at DESC LIMIT 100", [uid]),
    db.query("SELECT l.id, l.title, l.status, l.ends_at, l.current_bid, (l.high_bidder_id = $1) AS winning, MAX(b.amount) AS my_bid FROM bids b JOIN listings l ON l.id = b.listing_id WHERE b.bidder_id = $1 GROUP BY l.id ORDER BY l.ends_at DESC LIMIT 100", [uid]),
    db.query("SELECT o.id, o.listing_id, o.amount, o.status, o.payment_method, o.delivery, o.buyer_phone, o.created_at, l.title, l.seller_name, l.phone AS seller_phone FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.buyer_id = $1 ORDER BY o.id DESC LIMIT 100", [uid]),
    db.query("SELECT o.id, o.listing_id, o.amount, o.status, o.payment_method, o.delivery, o.buyer_phone, o.buyer_name, o.note, o.created_at, l.title FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.seller_id = $1 ORDER BY o.id DESC LIMIT 100", [uid])
  ]);
  res.json({ user: { id: uid, email: req.user.email, name: req.user.name }, listings: mine.rows, bids: bids.rows, purchases: buys.rows, sales: sales.rows });
}
