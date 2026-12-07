import { db } from "hatchable";
import { settleEnded, PRICE_SQL } from "lib/shared.js";

export const access = "public";
export const methods = ["GET"];

const PAGE = 24;

export default async function (req, res) {
  await settleEnded();
  const q = req.query || {};
  const where = ["status = 'active'"];
  const p = [];
  const add = (sql, v) => {
    p.push(v);
    where.push(sql.replaceAll("?", "$" + p.length));
  };
  if (q.q) add("(title ILIKE ? OR description ILIKE ?)", "%" + String(q.q).slice(0, 80) + "%");
  if (q.category) add("category = ?", String(q.category));
  if (q.province) add("province = ?", String(q.province));
  if (q.type === "fixed" || q.type === "auction") add("type = ?", q.type);
  if (q.seller) add("seller_id = ?", String(q.seller));
  if (Number(q.min) > 0) add(PRICE_SQL + " >= ?", Number(q.min));
  if (Number(q.max) > 0) add(PRICE_SQL + " <= ?", Number(q.max));

  const order = {
    newest: "created_at DESC",
    price_asc: PRICE_SQL + " ASC",
    price_desc: PRICE_SQL + " DESC",
    ending: "(CASE WHEN type = 'auction' THEN ends_at END) ASC NULLS LAST, created_at DESC"
  }[q.sort] || "created_at DESC";

  const page = Math.max(1, Number(q.page) || 1);
  const offset = (page - 1) * PAGE;

  const { rows } = await db.query(
    "SELECT id, title, category, province, town, type, condition, bid_count, ends_at, created_at, (image_key IS NOT NULL) AS has_image, " +
      PRICE_SQL + " AS price FROM listings WHERE " + where.join(" AND ") +
      " ORDER BY " + order + " LIMIT " + (PAGE + 1) + " OFFSET " + offset,
    p
  );
  const more = rows.length > PAGE;
  res.json({ items: rows.slice(0, PAGE), page, more });
}
