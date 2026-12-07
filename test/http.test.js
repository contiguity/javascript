import { afterEach, describe, expect, mock, test } from "bun:test"
import { Contiguity, ContiguityError } from "../dist/index.js"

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
		{ status: 200, headers: { "Content-Type": "application/json", "X-Request-ID": "req_test" } },
	)
}

function err(status, body, headers = {}) {
	return new Response(typeof body === "string" ? body : JSON.stringify(body), {
		status,
		headers: { "Content-Type": typeof body === "string" ? "text/plain" : "application/json", ...headers },
	})
}

describe("http", function http_suite() {
	test("Bearer auth, base_url trim, envelope flatten", async function envelope() {
		const fetch_mock = stub_fetch(async () => ok({ domains: [] }))
		const client = new Contiguity("contiguity_sk_test", { base_url: "https://v3.example.com/" })
		const res = await client.domains.list()

		expect(res.domains).toEqual([])
		expect(res.metadata).toEqual({
			id: "req_test",
			timestamp: "2026-12-07T07:00:00.000Z",
			api_version: "v2026.12.7",
			object: "response",
		})
		expect(fetch_mock.mock.calls[0][0]).toBe("https://v3.example.com/domains")
		expect(fetch_mock.mock.calls[0][1].headers.Authorization).toBe("Bearer contiguity_sk_test")
	})

	test("API errors keep request_id, agreement_url, product, resets_at", async function api_errors() {
		const client = new Contiguity("contiguity_sk_test")

		stub_fetch(async () =>
			err(429, {
				id: "err_rl",
				object: "error",
				product: "text",
				resets_at: "2026-12-07T07:01:00.000Z",
				data: { error: "rate limited", status: 429 },
			}),
		)
		const rl = await client.text.send({ to: "+15551234567", message: "hi" }).catch((e) => e)
		expect(rl).toBeInstanceOf(ContiguityError)
		expect(rl.status).toBe(429)
		expect(rl.data).toEqual({
			request_id: "err_rl",
			product: "text",
			resets_at: "2026-12-07T07:01:00.000Z",
		})

		stub_fetch(async () =>
			err(400, {
				id: "err_ft",
				object: "error",
				data: {
					error: "fast_track required",
					status: 400,
					agreement_url: "https://api.contiguity.com/entitlements/fast_track",
				},
			}),
		)
		const ft = await client.text.send({ to: "+15551234567", message: "hi" }).catch((e) => e)
		expect(ft.data.agreement_url).toBe("https://api.contiguity.com/entitlements/fast_track")

		stub_fetch(async () =>
			err(402, {
				id: "err_402",
				object: "error",
				data: { error: "Insufficient prepaid credits", status: 402 },
			}),
		)
		const pay = await client.text.send({ to: "+15551234567", message: "hi" }).catch((e) => e)
		expect(pay.status).toBe(402)
		expect(pay.message).toBe("Insufficient prepaid credits")
	})

	test("non-JSON and primitive JSON errors stay readable", async function fallback_errors() {
		const client = new Contiguity("contiguity_sk_test")

		stub_fetch(async () => err(504, "upstream request timeout"))
		const plain = await client.domains.list().catch((e) => e)
		expect(plain.message).toBe("upstream request timeout (504)")
		expect(plain.status).toBe(504)

		stub_fetch(async () =>
			new Response(JSON.stringify("upstream request timeout"), {
				status: 504,
				headers: { "Content-Type": "application/json" },
			}),
		)
		const prim = await client.domains.list().catch((e) => e)
		expect(prim.message).toBe('"upstream request timeout" (504)')
	})
})
