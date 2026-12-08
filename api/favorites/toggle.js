import { db } from "hatchable";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const id = Number((req.body || {}).listing_id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Bad listing." });
  const del = await db.query("DELETE FROM favorites WHERE user_id = $1 AND listing_id = $2 RETURNING listing_id", [req.user.id, id]);
  if (del.rows.length) return res.json({ fav: false });
  await db.query("INSERT INTO favorites (user_id, listing_id) SELECT $1, id FROM listings WHERE id = $2 ON CONFLICT DO NOTHING", [req.user.id, id]);
  res.json({ fav: true });
}
