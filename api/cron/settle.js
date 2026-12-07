import { settleEnded } from "lib/shared.js";

export const access = "scheduler";
export const schedule = "0 * * * *";

export default async function (req, res) {
  const n = await settleEnded();
  res.json({ settled: n });
}
