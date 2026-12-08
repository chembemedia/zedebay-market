import { db, storage } from "hatchable";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).send("bad id");
  const row = (await db.query("SELECT image_key, content_type FROM listing_images WHERE id = $1", [id])).rows[0];
  if (!row) return res.status(404).send("no image");
  const f = await storage.get(row.image_key);
  res.setHeader("Content-Type", f.contentType || row.content_type || "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=604800");
  res.send(f.buffer);
}
