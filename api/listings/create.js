import { db, storage } from "hatchable";
import crypto from "node:crypto";
import { CATEGORIES, PROVINCES, nameOf, normPhone } from "lib/shared.js";

export const access = "user";
export const methods = ["POST"];

const MAX_IMG = 700 * 1024;
const MAX_PHOTOS = 5;

export default async function (req, res) {
  const b = req.body || {};
  const title = String(b.title || "").trim().slice(0, 120);
  const description = String(b.description || "").trim().slice(0, 4000);
  const category = CATEGORIES.some(c => c.slug === b.category) ? b.category : "other";
  const condition = ["new", "used", "refurbished"].includes(b.condition) ? b.condition : "used";
  const province = PROVINCES.includes(b.province) ? b.province : null;
  const town = String(b.town || "").trim().slice(0, 60);
  const type = b.type === "auction" ? "auction" : "fixed";
  const phone = normPhone(b.phone);

  if (title.length < 4) return res.status(400).json({ error: "Give your item a title of at least 4 characters." });
  if (!province) return res.status(400).json({ error: "Choose a province." });
  if (!phone) return res.status(400).json({ error: "Enter a valid Zambian mobile number, e.g. 0977 123 456." });

  let price = null, start = null, endsAt = null, inc = 5;
  if (type === "fixed") {
    price = Number(b.price);
    if (!(price > 0) || price > 100000000) return res.status(400).json({ error: "Enter a price in Kwacha greater than 0." });
  } else {
    start = Number(b.start_price);
    if (!(start > 0) || start > 100000000) return res.status(400).json({ error: "Enter a starting bid in Kwacha greater than 0." });
    const days = [1, 3, 5, 7, 10].includes(Number(b.days)) ? Number(b.days) : 7;
    endsAt = new Date(Date.now() + days * 86400000).toISOString();
    inc = start >= 10000 ? 100 : start >= 1000 ? 25 : 5;
  }

  const imgs = (Array.isArray(b.images) ? b.images : (b.image_data ? [b.image_data] : [])).slice(0, MAX_PHOTOS);
  const stored = [];
  for (const d of imgs) {
    const m = String(d).match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
    if (!m) return res.status(415).json({ error: "Photos must be JPEG, PNG or WebP images." });
    const bin = atob(m[2]);
    if (bin.length > MAX_IMG) return res.status(413).json({ error: "One of your photos is too large. Try a smaller one." });
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const key = "listings/" + req.user.id + "/" + crypto.randomUUID() + "." + (m[1] === "jpeg" ? "jpg" : m[1]);
    await storage.put(key, bytes, "image/" + m[1]);
    stored.push({ key, type: "image/" + m[1] });
  }

  const { rows } = await db.query(
    "INSERT INTO listings (seller_id, seller_name, title, description, category, condition, province, town, type, price_zmw, start_price, min_increment, ends_at, image_key, phone) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id",
    [req.user.id, nameOf(req.user), title, description, category, condition, province, town, type, price, start, inc, endsAt, stored[0] ? stored[0].key : null, phone]
  );
  const id = rows[0].id;
  for (let i = 0; i < stored.length; i++) {
    await db.query("INSERT INTO listing_images (listing_id, image_key, position, content_type) VALUES ($1,$2,$3,$4)", [id, stored[i].key, i, stored[i].type]);
  }
  res.json({ id });
}
