import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const me = req.user.id;
  const { rows } = await db.query(
    "WITH m AS (SELECT *, CASE WHEN sender_id = $1 THEN recipient_id ELSE sender_id END AS other FROM messages WHERE sender_id = $1 OR recipient_id = $1) " +
      "SELECT DISTINCT ON (m.listing_id, m.other) m.listing_id, m.other, m.body, m.created_at, m.sender_id, l.title, l.seller_id, l.seller_name, (l.image_key IS NOT NULL) AS has_image, " +
      "(SELECT count(*) FROM messages x WHERE x.listing_id = m.listing_id AND x.sender_id = m.other AND x.recipient_id = $1 AND NOT x.is_read)::int AS unread, " +
      "(SELECT sender_name FROM messages y WHERE y.listing_id = m.listing_id AND y.sender_id = m.other ORDER BY y.id DESC LIMIT 1) AS other_name " +
      "FROM m JOIN listings l ON l.id = m.listing_id ORDER BY m.listing_id, m.other, m.id DESC",
    [me]
  );
  const threads = rows.map(r => ({
    listing_id: r.listing_id, with: r.other, title: r.title, has_image: r.has_image, last: r.body, at: r.created_at, mine: r.sender_id === me, unread: r.unread,
    name: r.other_name || (r.other === r.seller_id ? r.seller_name : "Buyer")
  })).sort((a, b) => new Date(b.at) - new Date(a.at));
  res.json({ threads, unread: threads.reduce((s, t) => s + t.unread, 0) });
}
