import { CATEGORIES, PROVINCES } from "lib/shared.js";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  res.json({ categories: CATEGORIES, provinces: PROVINCES });
}
