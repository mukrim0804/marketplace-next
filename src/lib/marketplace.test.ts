import test from "node:test";
import assert from "node:assert/strict";
import {
  buildListingImagePath,
  calculateStripeAmounts,
  filterAndSortListings,
  formatCentsUsd,
  formatListingPrice,
  formatRelativeTime,
  getSellerDisplayName,
  isValidCheckoutSessionId,
  isValidStripeAccountId,
  mergeListing,
  sortMarketplaceCategories,
  validateImageMeta,
  validateListingInput,
  validateMessageInput,
  type MarketplaceListing,
} from "./marketplace.ts";

test("validateListingInput normalizes valid payload and catches bad fields", () => {
  const ok = validateListingInput({
    title: "  Road Bike 24-Inch  ",
    description: "Clean frame and smooth brakes.",
    price: "99.50",
    category: "Vehicles",
    sellerEmail: "  Mukrim0804@Gmail.com ",
    location: "Palo Alto, CA",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.normalized?.title, "Road Bike 24-Inch");
  assert.equal(ok.normalized?.price, 99.5);
  assert.equal(ok.normalized?.seller_email, "mukrim0804@gmail.com");

  const bad = validateListingInput({
    title: "A",
    description: "",
    price: "-5",
    category: "NotACategory",
    sellerEmail: "bad-email",
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.fieldErrors.title);
  assert.ok(bad.fieldErrors.price);
  assert.ok(bad.fieldErrors.category);
  assert.ok(bad.fieldErrors.sellerEmail);
});

test("validateMessageInput requires valid UUID, email, and message", () => {
  const ok = validateMessageInput({
    listingId: "123e4567-e89b-42d3-a456-426614174000",
    buyerEmail: "buyer@example.com",
    message: "Is this still available for pickup today?",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.normalized?.buyer_email, "buyer@example.com");

  const bad = validateMessageInput({
    listingId: "not-a-uuid",
    buyerEmail: "invalid",
    message: " ",
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.fieldErrors.listingId);
  assert.ok(bad.fieldErrors.buyerEmail);
  assert.ok(bad.fieldErrors.message);
});

test("validateImageMeta and buildListingImagePath enforce allowlist and safe paths", () => {
  assert.equal(validateImageMeta({ type: "image/jpeg", size: 1024 }), null);
  assert.ok(validateImageMeta({ type: "image/svg+xml", size: 512 }));
  assert.ok(validateImageMeta({ type: "image/png", size: 6 * 1024 * 1024 }));

  assert.equal(
    buildListingImagePath("image/webp", "AbC-123_xyz"),
    "uploads/abc-123_xyz.webp"
  );
  assert.equal(buildListingImagePath("application/pdf", "abc"), null);
});

test("formatListingPrice renders Free for zero and USD currency otherwise", () => {
  assert.equal(formatListingPrice(0), "Free");
  assert.equal(formatListingPrice(99), "$99");
  assert.equal(formatListingPrice(1250.5), "$1,250.50");
});

test("filterAndSortListings and mergeListing filter by category, keyword, and sort", () => {
  const items: MarketplaceListing[] = [
    {
      id: "1",
      title: "Commuter Bike",
      description: "24 inch navy bike",
      price: 99,
      category: "Vehicles",
      seller_email: "a@example.com",
      image_url: null,
      location: "Palo Alto, CA",
      status: "available",
      sold_at: null,
      created_at: "2026-12-23T08:00:00Z",
      updated_at: "2026-12-23T08:00:00Z",
    },
    {
      id: "2",
      title: "Mechanical Keyboard",
      description: "75% tactile switches",
      price: 85,
      category: "Electronics",
      seller_email: "b@example.com",
      image_url: null,
      location: "Stanford, CA",
      status: "available",
      sold_at: null,
      created_at: "2026-12-23T09:00:00Z",
      updated_at: "2026-12-23T09:00:00Z",
    },
  ];

  const byCat = filterAndSortListings(items, {
    category: "Electronics",
    query: "",
    sort: "newest",
  });
  assert.equal(byCat.length, 1);
  assert.equal(byCat[0].id, "2");

  const byQuery = filterAndSortListings(items, {
    category: "All",
    query: "bike",
    sort: "price_asc",
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, "1");

  const byPrice = filterAndSortListings(items, {
    category: "All",
    query: "",
    sort: "price_asc",
  });
  assert.equal(byPrice[0].id, "2");

  const merged = mergeListing(items, { ...items[0], title: "Updated Bike" });
  assert.equal(merged.length, 2);
  assert.equal(merged.find((item) => item.id === "1")?.title, "Updated Bike");
});

test("formatRelativeTime and getSellerDisplayName format cleanly", () => {
  const base = Date.parse("2026-12-23T10:00:00Z");
  assert.equal(formatRelativeTime("2026-12-23T09:59:30Z", base), "Just now");
  assert.equal(formatRelativeTime("2026-12-23T09:00:00Z", base), "1h ago");
  assert.equal(getSellerDisplayName("alex.chen@example.com"), "Alex Chen");
});

test("sortMarketplaceCategories orders by item count descending then A-Z", () => {
  const ordered = sortMarketplaceCategories({
    Vehicles: 1,
    Electronics: 2,
    "Home Goods": 1,
  });
  assert.equal(ordered[0], "Electronics");
  assert.equal(ordered[1], "Home Goods");
  assert.equal(ordered[2], "Vehicles");
  assert.equal(ordered[3], "Apparel");
  assert.equal(ordered[4], "Classifieds");
});

test("calculateStripeAmounts, formatCentsUsd, and Stripe ID validators work accurately", () => {
  const split = calculateStripeAmounts(48);
  assert.equal(split.amountCents, 4800);
  assert.equal(split.platformFeeCents, 480);
  assert.equal(split.sellerPayoutCents, 4320);

  const odd = calculateStripeAmounts(99.95);
  assert.equal(odd.amountCents, 9995);
  assert.equal(odd.platformFeeCents, 1000);
  assert.equal(odd.sellerPayoutCents, 8995);

  assert.equal(formatCentsUsd(4800), "$48.00");
  assert.equal(formatCentsUsd(480), "$4.80");

  assert.equal(isValidStripeAccountId("acct_1NabcDEF12345"), true);
  assert.equal(isValidStripeAccountId("bad_123"), false);
  assert.equal(isValidCheckoutSessionId("cs_test_a1B2c3_xyz"), true);
  assert.equal(isValidCheckoutSessionId("pi_123"), false);
});
