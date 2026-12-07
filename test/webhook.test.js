import { describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { Contiguity, parseWebhookPayload, verifyWebhookSignature } from "../dist/index.js"

const secret = "whsec_test_secret"

function sign(payload, epoch_sec) {
	const sig = createHmac("sha256", secret).update(`${epoch_sec}.${payload}`).digest("hex")
	return `t=${epoch_sec},v1=${sig}`
}

describe("webhooks", function webhook_suite() {
	test("verify HMAC signatures", function verify() {
		const now_ISO = new Date().toISOString()
		const body = JSON.stringify({
			id: "evt_1",
			type: "text.incoming.sms",
			timestamp: now_ISO,
			api_version: "v2026.12.7",
			data: { from: "+1", to: "+2", body: "hi", timestamp: now_ISO },
		})
		const epoch_sec = Math.floor(new Date(now_ISO).getTime() / 1000)
		const header = sign(body, epoch_sec)
		const client = new Contiguity("contiguity_sk_test")

		expect(verifyWebhookSignature(body, header, secret, 300)).toBe(true)
		expect(client.webhook.verify(body, header, secret, 300)).toBe(true)
		expect(
			client.webhook.verify(
				{ rawBody: body, headers: { "Contiguity-Signature": header } },
				secret,
				300,
			),
		).toBe(true)
		expect(
			client.webhook.verify(
				{ body: Buffer.from(body), headers: new Headers({ "contiguity-signature": header }) },
				secret,
				300,
			),
		).toBe(true)

		expect(verifyWebhookSignature(body, header, "wrong", 300)).toBe(false)
		expect(verifyWebhookSignature('{"id":"other"}', header, secret, 300)).toBe(false)
		expect(verifyWebhookSignature(body, null, secret)).toBe(false)
		expect(verifyWebhookSignature(body, header, "")).toBe(false)
		expect(verifyWebhookSignature(body, sign(body, epoch_sec - 400), secret, 300)).toBe(false)
	})

	test("parse accepts ISO timestamps and rejects incomplete payloads", function parse() {
		const event = parseWebhookPayload(
			JSON.stringify({
				id: "evt_1",
				type: "text.delivery.confirmed",
				timestamp: "2026-12-07T07:00:00.000Z",
				api_version: "v2026.12.7",
				data: { message_id: "text_1", delivered_as: "rcs" },
			}),
		)
		expect(event.type).toBe("text.delivery.confirmed")
		expect(event.timestamp).toBe("2026-12-07T07:00:00.000Z")
		expect(event.data.delivered_as).toBe("rcs")

		// legacy numeric still accepted during cutover
		expect(parseWebhookPayload(JSON.stringify({ id: "e", type: "text.incoming.sms", timestamp: 1 })).timestamp).toBe(1)

		expect(parseWebhookPayload(Buffer.from(JSON.stringify({ id: "e", type: "numbers.delayed", timestamp: "2026-12-07T07:00:00.000Z" }))).type).toBe(
			"numbers.delayed",
		)

		expect(() => parseWebhookPayload(JSON.stringify({ type: "x", timestamp: "2026-12-07T07:00:00.000Z" }))).toThrow(
			"Invalid webhook payload",
		)
		expect(() => parseWebhookPayload(JSON.stringify({ id: "e", type: "x" }))).toThrow("Invalid webhook payload")
		expect(() => parseWebhookPayload(JSON.stringify({ id: "e", type: "x", timestamp: "" }))).toThrow(
			"Invalid webhook payload",
		)
		expect(() => parseWebhookPayload("not json")).toThrow()
	})
})
