import { afterEach, describe, expect, mock, test } from "bun:test"
import { Contiguity } from "../dist/index.js"

const original_fetch = globalThis.fetch

afterEach(function restore_fetch() {
	globalThis.fetch = original_fetch
})

function stub_fetch(handler) {
	const fn = mock(handler)
	globalThis.fetch = fn
	return fn
}

function ok(data) {
	return new Response(
		JSON.stringify({
			id: "req_test",
			timestamp: "2026-12-07T07:00:00.000Z",
			api_version: "v2026.12.7",
			object: "response",
			data,
		}),
		{ status: 200, headers: { "Content-Type": "application/json" } },
	)
}

const sample_number = {
	id: "+13059478667",
	status: "available",
	number: { e164: "+13059478667", formatted: "+1 (305) 947-8667" },
	location: { country: "US", region: "FL", city: "Miami" },
	carrier: "AT&T",
	capabilities: { intl_sms: false, channels: ["sms", "imessage"] },
	health: { reputation: 0.9, previous_owners: 1 },
	data: {},
	created_at: "2026-12-07T07:00:00.000Z",
	pricing: { currency: "USD", upfront_fee: 0, monthly_rate: 99 },
}

describe("client", function client_suite() {
	test("token validation", function tokens() {
		expect(() => new Contiguity("bad_token")).toThrow("Invalid Contiguity token")
		expect(new Contiguity("contiguity_sk_test").text).toBeDefined()
		expect(new Contiguity("rev_legacy_token").text).toBeDefined()
	})

	test("route table: method + path for public endpoints", async function routes() {
		const fetch_mock = stub_fetch(async (url) => {
			if (String(url).includes("/numbers/leases")) return ok({ available: 0, numbers: [] })
			if (String(url).includes("/numbers/leased")) return ok({ leased: 0, numbers: [] })
			return ok({})
		})
		const c = new Contiguity("contiguity_sk_test")

		const cases = [
			[() => c.domains.list(), "GET", "https://api.contiguity.com/domains"],
			[() => c.domains.get("a.com"), "GET", "https://api.contiguity.com/domains/a.com"],
			[() => c.entitlements.list(), "GET", "https://api.contiguity.com/entitlements"],
			[() => c.agreements.accept("https://api.contiguity.com/entitlements/fast_track"), "POST", "https://api.contiguity.com/entitlements/fast_track"],
			[() => c.lease.available(), "GET", "https://api.contiguity.com/numbers/leases"],
			[() => c.lease.leased(), "GET", "https://api.contiguity.com/numbers/leased"],
			[() => c.lease.create("+13059478667"), "POST", "https://api.contiguity.com/numbers/lease/%2B13059478667"],
			[() => c.lease.terminate("+13059478667"), "DELETE", "https://api.contiguity.com/numbers/leased/%2B13059478667"],
			[() => c.lease.configure({ number: "+13059478667", failover: { enabled: true } }), "POST", "https://api.contiguity.com/numbers/%2B13059478667/configure"],
			[() => c.lease.forwarding.get("+13059478667"), "GET", "https://api.contiguity.com/numbers/lease/%2B13059478667/call_forwarding"],
			[() => c.lease.forwarding.enable("+13059478667", { to: "+15551234567" }), "POST", "https://api.contiguity.com/numbers/lease/%2B13059478667/call_forwarding/enable"],
			[() => c.lease.forwarding.disable("+13059478667"), "POST", "https://api.contiguity.com/numbers/lease/%2B13059478667/call_forwarding/disable"],
			[() => c.text.send({ to: "+1", message: "hi" }), "POST", "https://api.contiguity.com/send/text"],
			[() => c.imessage.send({ to: "+1", message: "hi" }), "POST", "https://api.contiguity.com/send/imessage"],
			[() => c.email.send({ to: "a@b.com", from: "x", subject: "s", text: "t" }), "POST", "https://api.contiguity.com/send/email"],
			[() => c.otp.send({ to: "+1", attempts: 5 }), "POST", "https://api.contiguity.com/otp/send"],
			[() => c.otp.verify({ otp_id: "otp_1", otp: "123456" }), "POST", "https://api.contiguity.com/otp/verify"],
			[() => c.otp.reverse.verify("r_otp_1"), "GET", "https://api.contiguity.com/otp/reverse/verify/r_otp_1"],
			[() => c.conversations.cancel("text_1"), "POST", "https://api.contiguity.com/conversations/cancel/text_1"],
			[() => c.text.get("text_1", { tracking: true }), "GET", "https://api.contiguity.com/conversations/history/message/text_1?tracking=true"],
			[() => c.text.history({ to: "+1", from: "+2" }), "GET", "https://api.contiguity.com/conversations/history/text/%2B1/%2B2/20"],
			[() => c.imessage.availability("+1"), "GET", "https://api.contiguity.com/conversations/availability/imessage/%2B1"],
			[() => c.facetime.dial({ to: "+1" }), "POST", "https://api.contiguity.com/facetime/dial"],
			[() => c.facetime.get("call_1"), "GET", "https://api.contiguity.com/facetime/call_1"],
			[() => c.facetime.tone("call_1", { hz: 440 }), "POST", "https://api.contiguity.com/facetime/call_1/tone"],
			[() => c.intelligence.lookup("+1", { contiguity_risk_scoring_beta: true }), "GET", "https://api.contiguity.com/intelligence/%2B1?imessage=true&facetime=true&contiguity_risk_scoring_beta=true"],
			[() => c.identity.ip("1.2.3.4"), "GET", "https://api.contiguity.com/identity/lookup/ip/1.2.3.4"],
		]

		for (const [call, method, url] of cases) {
			await call()
			const last = fetch_mock.mock.calls.at(-1)
			expect(last[0]).toBe(url)
			expect(last[1].method).toBe(method)
		}
	})

	test("lease filters client-side", async function lease_filters() {
		stub_fetch(async (url) => {
			const leased = String(url).includes("/leased")
			const base = {
				...sample_number,
				...(leased
					? {
							status: "leased",
							lease_id: "lease_active",
							lease_status: "active",
							billing: { method: "monthly", period: { start: "2026-12-07T07:00:00.000Z", end: null } },
						}
					: {}),
			}
			return ok({
				[leased ? "leased" : "available"]: 4,
				numbers: [
					base,
					{ ...base, id: "+13059478668", ...(leased ? { lease_status: "paused" } : { status: "g-available" }) },
					{ ...base, id: "+13059478669", capabilities: { intl_sms: false, channels: ["sms"] } },
					{ ...base, id: "+13059478670", location: { country: "US", region: "FL", city: "Orlando" } },
				],
			})
		})

		const filter = {
			status: "available",
			capabilities: ["sms", "imessage"],
			location: { country: "US", region: "FL", city: "Miami" },
		}
		const available = await new Contiguity("contiguity_sk_test").lease.available({ filter })
		expect(available.available).toBe(1)
		expect(available.numbers[0].id).toBe("+13059478667")

		const leased = await new Contiguity("contiguity_sk_test").lease.leased({
			filter: { ...filter, status: "active" },
		})
		expect(leased.leased).toBe(1)
		expect(leased.numbers[0].lease_status).toBe("active")
	})

	test("email unwraps deprecated body and normalizes headers", async function email_transform() {
		const fetch_mock = stub_fetch(async () => ok({ email_id: "email_1" }))
		const email = new Contiguity("contiguity_sk_test").email

		await email.send({
			to: "a@b.com",
			from: "Test <t@example.com>",
			subject: "Hi",
			html: "<p>x</p>",
			text: "x",
			headers: [{ name: "X-Campaign", value: "welcome" }],
			email_intelligence: true,
		})
		await email.send({
			to: "a@b.com",
			from: "Test <t@example.com>",
			subject: "Hi",
			body: { text: "legacy" },
		})

		expect(JSON.parse(fetch_mock.mock.calls[0][1].body)).toEqual({
			to: "a@b.com",
			from: "Test <t@example.com>",
			subject: "Hi",
			headers: { "X-Campaign": "welcome" },
			email_intelligence: true,
			html: "<p>x</p>",
			text: "x",
		})
		expect(JSON.parse(fetch_mock.mock.calls[1][1].body)).toEqual({
			to: "a@b.com",
			from: "Test <t@example.com>",
			subject: "Hi",
			text: "legacy",
		})
	})

	test("send guards and webhook-style helpers", async function helpers() {
		const fetch_mock = stub_fetch(async () => ok({ message_id: "msg_1", call_id: "call_1", available: true }))
		const c = new Contiguity("contiguity_sk_test")

		await expect(c.text.send({ to: "+1" })).rejects.toThrow("Either message or attachments")
		await expect(c.imessage.send({ to: "+1" })).rejects.toThrow("Either message or attachments")
		await expect(c.imessage.react("add", { tapback: "love" })).rejects.toThrow("Provide either message_id")
		expect(() => c.otp.reverse.initiate({ service: "rcs" })).toThrow("Unsupported reverse OTP service")

		await c.text.send({ to: "+1", attachments: ["https://x/a.jpg"] })
		await c.text.reply(
			{ id: "evt", type: "text.incoming.sms", timestamp: "2026-12-07T07:00:00.000Z", data: { from: "+1555", to: "+1666" } },
			{ message: "pong" },
		)
		await c.facetime.answer({
			id: "evt",
			type: "facetime.call.ringing",
			timestamp: "2026-12-07T07:00:00.000Z",
			data: { call_id: "call_1" },
		})
		await expect(
			c.facetime.answer({
				id: "evt",
				type: "text.incoming.sms",
				timestamp: "2026-12-07T07:00:00.000Z",
				data: {},
			}),
		).rejects.toThrow("FaceTime webhook data must have call_id")

		expect(JSON.parse(fetch_mock.mock.calls[0][1].body)).toEqual({
			to: "+1",
			attachments: ["https://x/a.jpg"],
		})
		expect(JSON.parse(fetch_mock.mock.calls[1][1].body)).toEqual({
			message: "pong",
			to: "+1555",
			from: "+1666",
		})
		expect(fetch_mock.mock.calls[2][0]).toBe("https://api.contiguity.com/facetime/call_1/answer")
	})

	test("renderReactEmail works when peer is installed", async function react_email() {
		const React = (await import("react")).default
		const { renderReactEmail } = await import("../dist/index.js")
		const { html, text } = await renderReactEmail(React.createElement("div", null, "Hello"))
		expect(html).toContain("Hello")
		expect(text).toContain("Hello")
	})
})
