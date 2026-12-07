import { db } from "hatchable";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const id = Number((req.body || {}).listing_id);
  const { rows } = await db.query(
    "UPDATE listings SET status = 'cancelled' WHERE id = $1 AND seller_id = $2 AND status = 'active' AND bid_count = 0 RETURNING id",
    [id, req.user.id]
  );
  if (!rows.length) return res.status(409).json({ error: "This listing can't be removed (it has bids, was sold, or isn't yours)." });
  res.json({ ok: true });
}
