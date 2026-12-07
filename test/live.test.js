import { describe, expect, test } from "bun:test"
import { Contiguity, ContiguityError } from "../dist/index.js"

const API_KEY = process.env.CONTIGUITY_TEST_API_KEY
const live = Boolean(process.env.CONTIGUITY_LIVE_TESTS && API_KEY)
const test_to = process.env.CONTIGUITY_TEST_TO
const test_from = process.env.CONTIGUITY_TEST_FROM
const test_email = process.env.CONTIGUITY_TEST_EMAIL

describe("live", function live_suite() {
	test.skipIf(!live)("domains.list returns an envelope", async function domains() {
		const res = await new Contiguity(API_KEY).domains.list()
		expect(Array.isArray(res.domains)).toBe(true)
		expect(res.metadata.object).toBe("response")
		expect(res.metadata.id).toBeDefined()
	})

	test.skipIf(!live)("bad token and missing message throw ContiguityError", async function errors() {
		await expect(new Contiguity("contiguity_sk_invalid_token").domains.list()).rejects.toThrow(ContiguityError)
		await expect(new Contiguity(API_KEY).text.get("text_nonexistent_000")).rejects.toThrow(ContiguityError)
	})

	test.skipIf(!live || !test_to)("send + get text", async function text_roundtrip() {
		const client = new Contiguity(API_KEY)
		const sent = await client.text.send({
			to: test_to,
			message: "Contiguity SDK live test",
			...(test_from && { from: test_from }),
		})
		expect(typeof sent.message_id).toBe("string")
		const got = await client.text.get(sent.message_id)
		expect(got.metadata).toBeDefined()
	})

	test.skipIf(!live || !test_email)("send email", async function email() {
		const res = await new Contiguity(API_KEY).email.send({
			to: test_email,
			from: process.env.CONTIGUITY_TEST_EMAIL_FROM_NAME ?? "SDK Test",
			subject: "Contiguity SDK live test",
			text: "hello",
		})
		expect(typeof res.email_id).toBe("string")
	})
})
