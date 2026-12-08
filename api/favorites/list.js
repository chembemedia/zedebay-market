import { db } from "hatchable";
import { PRICE_SQL } from "lib/shared.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const { rows } = await db.query(
    "SELECT l.id, l.title, l.category, l.province, l.town, l.type, l.condition, l.bid_count, l.ends_at, l.status, (l.image_key IS NOT NULL) AS has_image, " +
      PRICE_SQL.replaceAll("type", "l.type").replaceAll("current_bid", "l.current_bid").replaceAll("start_price", "l.start_price").replaceAll("price_zmw", "l.price_zmw") +
      " AS price FROM favorites f JOIN listings l ON l.id = f.listing_id WHERE f.user_id = $1 ORDER BY f.created_at DESC LIMIT 200",
    [req.user.id]
  );
  res.json({ items: rows, ids: rows.map(r => r.id) });
}
