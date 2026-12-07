import { createHmac, timingSafeEqual } from "node:crypto"
import type { WebhookEventBase, WebhookRequestLike } from "./types.js"

/** Verify Contiguity-Signature header (HMAC-SHA256, format `t=<epoch_sec>,v1=<hex>`). Pass raw body unmodified. */
export function verifyWebhookSignature(
	raw_body: string | Buffer,
	signature_header: string | null | undefined,
	secret: string | null | undefined,
	tolerance_seconds?: number,
): boolean {
	if (!secret || !signature_header || raw_body == null) return false
	const match = signature_header.match(/t=(\d+),v1=([a-f0-9]+)/)
	if (!match) return false

	const [, t, v1] = match
	if (!t || !v1) return false

	const body_str = typeof raw_body === "string" ? raw_body : raw_body.toString("utf-8")
	const expected = createHmac("sha256", secret).update(`${t}.${body_str}`).digest("hex")
	if (v1.length !== expected.length) return false

	try {
		if (!timingSafeEqual(Buffer.from(v1, "hex"), Buffer.from(expected, "hex"))) return false
	} catch {
		return false
	}

	if (tolerance_seconds != null) {
		const ts = Number.parseInt(t, 10)
		if (Number.isNaN(ts)) return false
		if (Math.abs(Math.floor(Date.now() / 1000) - ts) > tolerance_seconds) return false
	}

	return true
}

/** Parse raw webhook body into a typed event. Supports ISO-8601 (v3) and legacy numeric timestamps. */
export function parseWebhookPayload(raw_body: string | Buffer): WebhookEventBase {
	const str = typeof raw_body === "string" ? raw_body : raw_body.toString("utf-8")
	const event = JSON.parse(str) as Record<string, unknown>
	const valid_ts =
		(typeof event.timestamp === "string" && event.timestamp.length > 0) ||
		typeof event.timestamp === "number"

	if (typeof event.id !== "string" || typeof event.type !== "string" || !valid_ts) {
		throw new Error("Invalid webhook payload: missing id, type, or timestamp")
	}

	return event as unknown as WebhookEventBase
}

function get_header(req: WebhookRequestLike, name: string): string | null | undefined {
	const headers = req.headers
	if (!headers) return undefined
	if (typeof (headers as { get(k: string): string | null }).get === "function") {
		return (headers as { get(k: string): string | null }).get(name)
	}
	const record = headers as Record<string, string | undefined>
	const match = Object.keys(record).find((k) => k.toLowerCase() === name.toLowerCase())
	return match ? record[match] : undefined
}

export function create_webhook_resource() {
	return {
		verify(
			raw_body_or_req: string | Buffer | WebhookRequestLike,
			signature_or_secret?: string,
			secret_or_tolerance?: string | number,
			tolerance_seconds?: number,
		): boolean {
			if (typeof raw_body_or_req === "string" || Buffer.isBuffer(raw_body_or_req)) {
				const secret = typeof secret_or_tolerance === "string" ? secret_or_tolerance : null
				const tolerance = typeof secret_or_tolerance === "number" ? secret_or_tolerance : tolerance_seconds
				return verifyWebhookSignature(raw_body_or_req, signature_or_secret ?? null, secret, tolerance)
			}

			const raw = raw_body_or_req.rawBody ?? raw_body_or_req.body
			if (raw == null) return false
			const sig = get_header(raw_body_or_req, "contiguity-signature")
			const tolerance = typeof secret_or_tolerance === "number" ? secret_or_tolerance : tolerance_seconds
			return verifyWebhookSignature(raw, sig ?? null, signature_or_secret ?? null, tolerance)
		},

		parse(raw_body: string | Buffer): WebhookEventBase {
			return parseWebhookPayload(raw_body)
		},
	}
}
