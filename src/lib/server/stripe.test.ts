import { describe, expect, it } from "vitest";
import { verifyStripeWebhookSignature } from "./stripe";

// Known vector: HMAC-SHA256(secret, "1700000000." + payload), computed
// independently of this codebase.
const PAYLOAD = '{"id":"evt_test_123","type":"checkout.session.completed"}';
const SECRET = "whsec_test_secret";
const TIMESTAMP = 1_700_000_000;
const SIGNATURE = "af979887f958b8e2bef2b037f771e25eee9ec30cc9260b1ddf95b053f1622a05";

describe("verifyStripeWebhookSignature", () => {
  it("accepts the known-good signature within tolerance", () => {
    expect(
      verifyStripeWebhookSignature({
        payload: PAYLOAD,
        signatureHeader: `t=${TIMESTAMP},v1=${SIGNATURE}`,
        secret: SECRET,
        nowSeconds: TIMESTAMP + 60,
      }),
    ).toBe(true);
  });

  it("rejects tampered payloads, wrong secrets and stale timestamps", () => {
    expect(
      verifyStripeWebhookSignature({
        payload: `${PAYLOAD} `,
        signatureHeader: `t=${TIMESTAMP},v1=${SIGNATURE}`,
        secret: SECRET,
        nowSeconds: TIMESTAMP,
      }),
    ).toBe(false);
    expect(
      verifyStripeWebhookSignature({
        payload: PAYLOAD,
        signatureHeader: `t=${TIMESTAMP},v1=${SIGNATURE}`,
        secret: "whsec_other",
        nowSeconds: TIMESTAMP,
      }),
    ).toBe(false);
    expect(
      verifyStripeWebhookSignature({
        payload: PAYLOAD,
        signatureHeader: `t=${TIMESTAMP},v1=${SIGNATURE}`,
        secret: SECRET,
        nowSeconds: TIMESTAMP + 301,
      }),
    ).toBe(false);
  });

  it("rejects missing or malformed headers", () => {
    for (const header of [null, undefined, "", "v1=abc", `t=${TIMESTAMP}`, "t=notanumber,v1=abc"]) {
      expect(
        verifyStripeWebhookSignature({ payload: PAYLOAD, signatureHeader: header, secret: SECRET, nowSeconds: TIMESTAMP }),
      ).toBe(false);
    }
  });

  it("accepts when one of several v1 signatures matches (key rotation)", () => {
    expect(
      verifyStripeWebhookSignature({
        payload: PAYLOAD,
        signatureHeader: `t=${TIMESTAMP},v1=${"0".repeat(64)},v1=${SIGNATURE}`,
        secret: SECRET,
        nowSeconds: TIMESTAMP,
      }),
    ).toBe(true);
  });
});
