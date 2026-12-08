import { db } from "hatchable";
import { PRICE_SQL } from "lib/shared.js";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  const sid = String(req.params.id || "");
  const first = (await db.query("SELECT seller_name, min(created_at) AS since FROM listings WHERE seller_id = $1 GROUP BY seller_name ORDER BY min(created_at) LIMIT 1", [sid])).rows[0];
  if (!first) return res.status(404).json({ error: "Seller not found." });
  const rating = (await db.query("SELECT COALESCE(AVG(rating), 0)::float AS avg, count(*)::int AS n FROM reviews WHERE seller_id = $1", [sid])).rows[0];
  const reviews = (await db.query("SELECT reviewer_name, rating, comment, created_at, listing_id FROM reviews WHERE seller_id = $1 ORDER BY id DESC LIMIT 30", [sid])).rows;
  const sales = (await db.query("SELECT count(*)::int AS n FROM orders WHERE seller_id = $1 AND status = 'completed'", [sid])).rows[0].n;
  const items = (await db.query("SELECT id, title, category, province, town, type, bid_count, ends_at, (image_key IS NOT NULL) AS has_image, " + PRICE_SQL + " AS price FROM listings WHERE seller_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 48", [sid])).rows;
  res.json({ seller: { id: sid, name: first.seller_name, since: first.since, rating: rating.avg, reviews: rating.n, completed_sales: sales }, reviews, items });
}
