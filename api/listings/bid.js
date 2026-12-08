import { db } from "hatchable";
import { nameOf, settleEnded } from "lib/shared.js";
import { notify, link } from "lib/notify.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  await settleEnded();
  const id = Number((req.body || {}).listing_id);
  const amount = Math.round(Number((req.body || {}).amount) * 100) / 100;
  if (!Number.isInteger(id) || !(amount > 0)) return res.status(400).json({ error: "Enter a valid bid amount." });
  const prev = (await db.query("SELECT high_bidder_id, title, seller_id FROM listings WHERE id = $1", [id])).rows[0];

  const { rows } = await db.query(
    "UPDATE listings SET current_bid = $2::numeric, bid_count = bid_count + 1, high_bidder_id = $3, high_bidder_name = $4 WHERE id = $1 AND type = 'auction' AND status = 'active' AND ends_at > now() AND seller_id <> $3 AND COALESCE(high_bidder_id, '') <> $3 AND $2::numeric >= CASE WHEN bid_count = 0 THEN start_price ELSE current_bid + min_increment END RETURNING id, current_bid",
    [id, amount, req.user.id, nameOf(req.user)]
  );
  if (!rows.length) {
    const l = (await db.query("SELECT seller_id, status, ends_at, bid_count, start_price, current_bid, min_increment, high_bidder_id FROM listings WHERE id = $1", [id])).rows[0];
    if (!l) return res.status(404).json({ error: "Listing not found." });
    if (l.seller_id === req.user.id) return res.status(403).json({ error: "You can't bid on your own listing." });
    if (l.status !== "active" || new Date(l.ends_at) <= new Date()) return res.status(409).json({ error: "This auction has ended." });
    if (l.high_bidder_id === req.user.id) return res.status(409).json({ error: "You are already the highest bidder." });
    const minBid = l.bid_count === 0 ? Number(l.start_price) : Number(l.current_bid) + Number(l.min_increment);
    return res.status(409).json({ error: "Your bid must be at least K" + minBid.toLocaleString("en-US") + "." });
  }
  await db.query("INSERT INTO bids (listing_id, bidder_id, bidder_name, amount) VALUES ($1,$2,$3,$4)", [id, req.user.id, nameOf(req.user), amount]);
  const money = "K" + amount.toLocaleString("en-US");
  if (prev && prev.high_bidder_id && prev.high_bidder_id !== req.user.id) {
    await notify(prev.high_bidder_id, "You've been outbid on " + prev.title, "<p>Someone placed a higher bid of <b>" + money + "</b> on <b>" + prev.title + "</b>.</p><p><a href=\"" + link(id) + "\">Bid again</a> before the auction ends.</p>");
  }
  if (prev) await notify(prev.seller_id, "New bid on " + prev.title, "<p>A new bid of <b>" + money + "</b> was placed on <b>" + prev.title + "</b>.</p><p><a href=\"" + link(id) + "\">View your listing</a></p>");
  res.json({ ok: true, current_bid: rows[0].current_bid });
}
