import Stripe from "stripe";

const secretKey = process.env.STRIPE_SECRET_KEY;
const targetUrl =
  process.argv[2] ??
  process.env.WEBHOOK_TARGET_URL ??
  "https://marketplace-next-pi.vercel.app/api/stripe/webhook";

if (!secretKey) {
  console.error(
    "Missing STRIPE_SECRET_KEY. Run with: STRIPE_SECRET_KEY=sk_test_... node scripts/register-stripe-webhook.mjs https://your-app.vercel.app/api/stripe/webhook"
  );
  process.exit(1);
}

const stripe = new Stripe(secretKey, { typescript: true });

const existing = await stripe.webhookEndpoints.list({ limit: 50 });
const match = existing.data.find(
  (ep) => ep.url === targetUrl && ep.status === "enabled"
);

if (match) {
  console.log("An enabled webhook endpoint already exists for this URL:");
  console.log(`  ID: ${match.id}`);
  console.log(`  URL: ${match.url}`);
  console.log(`  Events: ${match.enabled_events.join(", ")}`);
  console.log(
    "Note: Stripe only returns the signing secret (whsec_...) when an endpoint is first created. Delete or reveal it in Stripe Dashboard -> Developers -> Webhooks if you need the secret again."
  );
  process.exit(0);
}

const endpoint = await stripe.webhookEndpoints.create({
  url: targetUrl,
  connect: true,
  enabled_events: ["checkout.session.completed", "account.updated"],
  description: "Marketplace Stripe Connect Webhook (Test 4)",
});

console.log("Created Stripe Connect webhook endpoint!");
console.log(`  ID: ${endpoint.id}`);
console.log(`  URL: ${endpoint.url}`);
console.log(`  STRIPE_WEBHOOK_SECRET=${endpoint.secret}`);
