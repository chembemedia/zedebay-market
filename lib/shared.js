import { db } from "hatchable";
import { notify, link } from "lib/notify.js";

export const CATEGORIES = [
  { slug: "electronics", name: "Phones & Electronics", icon: "📱" },
  { slug: "computers", name: "Computers & Software", icon: "💻" },
  { slug: "vehicles", name: "Vehicles & Parts", icon: "🚗" },
  { slug: "property", name: "Property & Land", icon: "🏠" },
  { slug: "fashion", name: "Fashion & Chitenge", icon: "👗" },
  { slug: "home", name: "Home & Garden", icon: "🛋️" },
  { slug: "farming", name: "Farming & Agriculture", icon: "🌽" },
  { slug: "business", name: "Business & Industrial", icon: "🏭" },
  { slug: "sports", name: "Sports & Hobbies", icon: "⚽" },
  { slug: "books", name: "Books & Education", icon: "📚" },
  { slug: "services", name: "Services", icon: "🛠️" },
  { slug: "other", name: "Other", icon: "📦" }
];

export const PROVINCES = ["Lusaka", "Copperbelt", "Central", "Eastern", "Luapula", "Muchinga", "Northern", "North-Western", "Southern", "Western"];

export const PAYMENT_METHODS = ["to_arrange", "cash", "airtel_money", "mtn_momo", "zamtel_kwacha", "bank_transfer"];

export function nameOf(u) {
  return ((u && u.name && String(u.name).trim()) || String((u && u.email) || "user").split("@")[0]).slice(0, 40);
}

// Normalise a Zambian mobile number to +260XXXXXXXXX, or return null.
export function normPhone(raw) {
  const s = String(raw || "").replace(/[\s\-()]/g, "");
  const m = s.match(/^(?:\+?260|0)?([79]\d{8})$/);
  return m ? "+260" + m[1] : null;
}

export function mask(name) {
  const n = String(name || "?");
  return n.slice(0, 1).toUpperCase() + "***" + n.slice(-1);
}

// Close auctions whose time has run out; create an order for the winner and email both sides.
export async function settleEnded() {
  const { rows } = await db.query(
    "UPDATE listings SET status = CASE WHEN bid_count > 0 THEN 'sold' ELSE 'ended' END WHERE type = 'auction' AND status = 'active' AND ends_at <= now() RETURNING id, title, high_bidder_id, high_bidder_name, seller_id, current_bid, bid_count"
  );
  for (const r of rows) {
    if (r.bid_count > 0) {
      await db.query(
        "INSERT INTO orders (listing_id, buyer_id, buyer_name, seller_id, amount, source) VALUES ($1, $2, $3, $4, $5, 'auction')",
        [r.id, r.high_bidder_id, r.high_bidder_name, r.seller_id, r.current_bid]
      );
      await notify(r.high_bidder_id, "You won " + r.title + "!", "<p>Congratulations, you won <b>" + r.title + "</b> for <b>K" + Number(r.current_bid).toLocaleString("en-US") + "</b>.</p><p><a href=\"" + link(r.id) + "\">Open the listing</a> to add your contact details and reach the seller.</p>");
      await notify(r.seller_id, "Your auction sold", "<p><b>" + r.title + "</b> sold for <b>K" + Number(r.current_bid).toLocaleString("en-US") + "</b>.</p><p><a href=\"" + link(r.id) + "\">See the buyer's details</a>.</p>");
    }
  }
  return rows.length;
}

export const PRICE_SQL = "CASE WHEN type = 'auction' THEN COALESCE(current_bid, start_price) ELSE price_zmw END";
