import { DEFAULT_BASE_URL, request, type RequestConfig } from "./http.js"
import { renderReactEmail } from "./react-email.js"
import { create_webhook_resource } from "./webhook.js"
import type {
	AvailableFilters,
	AvailableLeaseNumber,
	AvailableOptions,
	CallForwardingEnableParams,
	CallForwardingResponse,
	ContiguityConfig,
	ConversationCancelResponse,
	ConversationGetParams,
	ConversationHistoryParams,
	ConversationMessage,
	DomainDetails,
	DomainSummary,
	DomainsRegisterOptions,
	EmailSendParams,
	EntitlementSummary,
	FacetimeAnswerParams,
	FacetimeAvailableResponse,
	FacetimeCall,
	FacetimeCallRef,
	FacetimeDialParams,
	FacetimeToneParams,
	IdentityIPResponse,
	ImessageAvailabilityParams,
	ImessageAvailableResponse,
	ImessageHistoryResponse,
	ImessageReactParams,
	ImessageReadParams,
	ImessageSendParams,
	ImessageTypingParams,
	IntelligenceLookupParams,
	IntelligenceLookupResponse,
	LeaseAvailableResponse,
	LeaseConfigureParams,
	LeaseConfigureResponse,
	LeaseCreateOptions,
	LeaseCreateResponse,
	LeaseFilters,
	LeasedNumber,
	LeasedOptions,
	LeasedResponse,
	LeaseTerminateResponse,
	NumberFilters,
	OtpResendParams,
	OtpReverseCancelResponse,
	OtpReverseInitiateParams,
	OtpReverseInitiateResponse,
	OtpReverseVerifyResponse,
	OtpSendParams,
	OtpVerifyParams,
	OtpVerifyResponse,
	TextHistoryResponse,
	TextReactParams,
	TextSendParams,
	TextSendResponse,
	WebhookEventBase,
} from "./types.js"

const enc = (value: string) => encodeURIComponent(value)

function tracking_query(params?: { tracking?: boolean | null }): string {
	return params?.tracking ? "?tracking=true" : ""
}

function has_content(params: { message?: string; attachments?: string[] | null }): boolean {
	const has_attachments = Array.isArray(params.attachments) && params.attachments.length > 0
	const has_message = typeof params.message === "string" && params.message.trim() !== ""
	return has_attachments || has_message
}

function reply_addresses(event: WebhookEventBase): { to: string; from: string } {
	const data = event.data as { to?: unknown; from?: unknown }
	if (typeof data.to !== "string" || typeof data.from !== "string") {
		throw new Error("Webhook event data must have to and from for reply")
	}
	return { to: data.from, from: data.to }
}

function call_ID_from(target: FacetimeCallRef): string {
	if (typeof target === "string") return target
	if ("data" in target && target.data && typeof (target.data as { call_id?: unknown }).call_id === "string") {
		return (target.data as { call_id: string }).call_id
	}
	if ("call_id" in target && typeof target.call_id === "string") return target.call_id
	throw new Error("FaceTime webhook data must have call_id")
}

function matches_number(num: AvailableLeaseNumber, filters: NumberFilters): boolean {
	const caps_ok = filters.capabilities?.every((cap) => num.capabilities.channels.includes(cap)) ?? true
	const loc = filters.location
	return (
		caps_ok &&
		(!loc?.country || num.location.country === loc.country) &&
		(!loc?.region || num.location.region === loc.region) &&
		(!loc?.city || num.location.city === loc.city)
	)
}

function matches_available(num: AvailableLeaseNumber, filters: AvailableFilters): boolean {
	return (!filters.status || num.status === filters.status) && matches_number(num, filters)
}

function matches_lease(num: LeasedNumber, filters: LeaseFilters): boolean {
	return (!filters.status || num.lease_status === filters.status) && matches_number(num, filters)
}

function intelligence_query(params: IntelligenceLookupParams): string {
	const risk = params.contiguity_risk_scoring_beta === true
	const imessage = params.imessage === true || risk
	const facetime = params.facetime === true || risk
	const parts = [
		...(imessage ? ["imessage=true"] : []),
		...(facetime ? ["facetime=true"] : []),
		...(risk ? ["contiguity_risk_scoring_beta=true"] : []),
	]
	return parts.length > 0 ? `?${parts.join("&")}` : ""
}

async function resolve_email_content(params: EmailSendParams): Promise<{ html?: string; text?: string }> {
	const react = params.react ?? params.body?.react
	if (react) return renderReactEmail(react)
	const html = params.html ?? params.body?.html ?? undefined
	const text = params.text ?? params.body?.text ?? undefined
	if (!html && !text) {
		throw new Error("Either html, text, or react must be provided")
	}
	return { ...(html !== undefined && { html }), ...(text !== undefined && { text }) }
}

function resolve_token(token?: string): string {
	const env = typeof process !== "undefined" ? process.env : undefined
	const resolved = token ?? env?.CONTIGUITY_API_KEY ?? env?.CONTIGUITY_TOKEN
	if (!resolved) {
		throw new Error(
			"Contiguity token required. Pass it to the constructor or set CONTIGUITY_API_KEY or CONTIGUITY_TOKEN.",
		)
	}
	if (!resolved.includes("contiguity_sk_") && !resolved.startsWith("rev_")) {
		throw new Error("Invalid Contiguity token: key must start with contiguity_sk_.")
	}
	return resolved
}

export class Contiguity {
	readonly text
	readonly imessage
	readonly email
	readonly otp
	readonly lease
	readonly domains
	readonly entitlements
	readonly agreements
	readonly conversations
	readonly facetime
	readonly intelligence
	readonly identity
	readonly webhook

	constructor(token?: string, config: ContiguityConfig = {}) {
		const req_config: RequestConfig = {
			token: resolve_token(token),
			base_url: (config.base_url ?? DEFAULT_BASE_URL).replace(/\/+$/, ""),
			debug: config.debug ?? false,
		}

		async function send_text(params: TextSendParams) {
			if (!has_content(params)) {
				throw new Error("Either message or attachments must be provided")
			}
			return request<TextSendResponse>(req_config, "/send/text", { method: "POST", body: params })
		}

		async function send_imessage(params: ImessageSendParams) {
			if (!has_content(params)) {
				throw new Error("Either message or attachments must be provided")
			}
			return request<TextSendResponse>(req_config, "/send/imessage", { method: "POST", body: params })
		}

		function apply_entitlement(name: string) {
			return request<{ granted: boolean; entitlement_id?: string }>(req_config, `/entitlements/${enc(name)}`, {
				method: "POST",
			})
		}

		function send_OTP(params: OtpSendParams) {
			return request<{ otp_id: string }>(req_config, "/otp/send", { method: "POST", body: params })
		}

		function get_number(number: string) {
			return request<AvailableLeaseNumber | LeasedNumber>(req_config, `/numbers/${enc(number)}`)
		}

		this.text = {
			send: send_text,
			reply(event: WebhookEventBase, params: Omit<TextSendParams, "to" | "from">) {
				return send_text({ ...params, ...reply_addresses(event) })
			},
			get(id: string, params?: ConversationGetParams) {
				return request<ConversationMessage>(
					req_config,
					`/conversations/history/message/${enc(id)}${tracking_query(params)}`,
				)
			},
			history(params: ConversationHistoryParams) {
				return request<TextHistoryResponse>(
					req_config,
					`/conversations/history/text/${enc(params.to)}/${enc(params.from)}/${params.limit ?? 20}${tracking_query(params)}`,
				)
			},
			react(action: "add" | "remove", params: TextReactParams) {
				return request<{ message_id: string }>(req_config, "/send/text/reactions", {
					method: "POST",
					body: { ...params, action },
				})
			},
		}

		this.imessage = {
			send: send_imessage,
			reply(event: WebhookEventBase, params: Omit<ImessageSendParams, "to" | "from">) {
				return send_imessage({ ...params, ...reply_addresses(event) })
			},
			typing(params: ImessageTypingParams) {
				return request<{ status: string; message?: string }>(req_config, "/send/imessage/typing", {
					method: "POST",
					body: params,
				})
			},
			get(id: string, params?: ConversationGetParams) {
				return request<ConversationMessage>(
					req_config,
					`/conversations/history/message/${enc(id)}${tracking_query(params)}`,
				)
			},
			history(params: ConversationHistoryParams) {
				return request<ImessageHistoryResponse>(
					req_config,
					`/conversations/history/imessage/${enc(params.to)}/${enc(params.from)}/${params.limit ?? 20}${tracking_query(params)}`,
				)
			},
			async react(action: "add" | "remove", params: ImessageReactParams) {
				const has_ID = typeof params.message_id === "string" && params.message_id.trim() !== ""
				const has_manual =
					typeof params.to === "string" &&
					params.to.trim() !== "" &&
					typeof params.from === "string" &&
					params.from.trim() !== "" &&
					typeof params.message === "string" &&
					params.message !== ""
				if (!has_ID && !has_manual) {
					throw new Error("Provide either message_id, or to, from, and message.")
				}
				return request<{ status: string; message: string }>(req_config, "/send/imessage/reactions", {
					method: "POST",
					body: { ...params, action },
				})
			},
			read(params: ImessageReadParams) {
				return request<{ status: string; message: string }>(req_config, "/send/imessage/read", {
					method: "POST",
					body: params,
				})
			},
			availability(target: string | ImessageAvailabilityParams) {
				const to = typeof target === "string" ? target : target.to
				return request<ImessageAvailableResponse>(
					req_config,
					`/conversations/availability/imessage/${enc(to)}`,
				)
			},
		}

		this.email = {
			async send(params: EmailSendParams) {
				const content = await resolve_email_content(params)
				const { body: _body, html: _html, text: _text, react: _react, headers: raw_headers, ...rest } = params
				const headers = Array.isArray(raw_headers)
					? Object.fromEntries(raw_headers.map((h) => [h.name, h.value]))
					: raw_headers
				return request<{ email_id: string }>(req_config, "/send/email", {
					method: "POST",
					body: { ...rest, ...(headers !== undefined && { headers }), ...content },
				})
			},
		}

		this.otp = {
			send: send_OTP,
			/** @deprecated Use send() instead. */
			new: send_OTP,
			verify(params: OtpVerifyParams) {
				return request<OtpVerifyResponse>(req_config, "/otp/verify", { method: "POST", body: params })
			},
			resend(params: OtpResendParams) {
				return request<{ resent: boolean }>(req_config, "/otp/resend", { method: "POST", body: params })
			},
			reverse: {
				initiate(params: OtpReverseInitiateParams = {}) {
					if (params.service != null && params.service !== "sms" && params.service !== "imessage") {
						throw new Error(`Unsupported reverse OTP service: ${String(params.service)}`)
					}
					return request<OtpReverseInitiateResponse>(req_config, "/otp/reverse/initiate", {
						method: "POST",
						body: params,
					})
				},
				verify(otp_id: string) {
					return request<OtpReverseVerifyResponse>(req_config, `/otp/reverse/verify/${enc(otp_id)}`)
				},
				cancel(otp_id: string) {
					return request<OtpReverseCancelResponse>(req_config, `/otp/reverse/cancel/${enc(otp_id)}`, {
						method: "POST",
					})
				},
			},
		}

		this.lease = {
			async available(options: AvailableOptions = {}) {
				const res = await request<LeaseAvailableResponse>(req_config, "/numbers/leases")
				const filters = options.filter ?? {}
				const numbers = res.numbers.filter((num) => matches_available(num, filters))
				return { ...res, available: numbers.length, numbers }
			},
			get: get_number,
			details: get_number,
			create(number: string, options: LeaseCreateOptions = {}) {
				return request<LeaseCreateResponse>(req_config, `/numbers/lease/${enc(number)}`, {
					method: "POST",
					body: options,
				})
			},
			async leased(options: LeasedOptions = {}) {
				const res = await request<LeasedResponse>(req_config, "/numbers/leased")
				const filters = options.filter ?? {}
				const numbers = res.numbers.filter((num) => matches_lease(num, filters))
				return { ...res, leased: numbers.length, numbers }
			},
			terminate(number: string) {
				return request<LeaseTerminateResponse>(req_config, `/numbers/leased/${enc(number)}`, {
					method: "DELETE",
				})
			},
			configure(params: LeaseConfigureParams) {
				const { number, ...body } = params
				return request<LeaseConfigureResponse>(req_config, `/numbers/${enc(number)}/configure`, {
					method: "POST",
					body,
				})
			},
			forwarding: {
				get(number: string) {
					return request<CallForwardingResponse>(req_config, `/numbers/lease/${enc(number)}/call_forwarding`)
				},
				enable(number: string, params: CallForwardingEnableParams) {
					return request<CallForwardingResponse>(
						req_config,
						`/numbers/lease/${enc(number)}/call_forwarding/enable`,
						{ method: "POST", body: params },
					)
				},
				disable(number: string) {
					return request<CallForwardingResponse>(
						req_config,
						`/numbers/lease/${enc(number)}/call_forwarding/disable`,
						{ method: "POST" },
					)
				},
			},
		}

		this.domains = {
			list() {
				return request<{ domains: DomainSummary[] }>(req_config, "/domains")
			},
			get(domain: string) {
				return request<DomainDetails>(req_config, `/domains/${enc(domain)}`)
			},
			register(domain: string, options: DomainsRegisterOptions = {}) {
				return request<DomainDetails>(req_config, `/domains/${enc(domain)}`, {
					method: "POST",
					body: options,
				})
			},
			delete(domain: string) {
				return request<{ success: boolean; message: string }>(req_config, `/domains/${enc(domain)}`, {
					method: "DELETE",
				})
			},
		}

		this.entitlements = {
			list() {
				return request<{ entitlements: EntitlementSummary[] }>(req_config, "/entitlements")
			},
			get(name: string) {
				return request<EntitlementSummary>(req_config, `/entitlements/${enc(name)}`)
			},
			apply: apply_entitlement,
			revoke(name: string) {
				return request<{ revoked: boolean }>(req_config, `/entitlements/${enc(name)}`, { method: "DELETE" })
			},
		}

		this.agreements = {
			accept(agreement_url: string) {
				const name = agreement_url.includes("/entitlements/")
					? agreement_url.split("/entitlements/").pop() ?? agreement_url
					: agreement_url
				return apply_entitlement(name)
			},
		}

		this.conversations = {
			cancel(msg_id: string) {
				return request<ConversationCancelResponse>(req_config, `/conversations/cancel/${enc(msg_id)}`, {
					method: "POST",
				})
			},
		}

		this.facetime = {
			dial(params: FacetimeDialParams) {
				return request<FacetimeCall>(req_config, "/facetime/dial", { method: "POST", body: params })
			},
			async get(call: FacetimeCallRef) {
				return request<FacetimeCall>(req_config, `/facetime/${enc(call_ID_from(call))}`)
			},
			async answer(call: FacetimeCallRef, params: FacetimeAnswerParams = {}) {
				return request<FacetimeCall>(req_config, `/facetime/${enc(call_ID_from(call))}/answer`, {
					method: "POST",
					body: params,
				})
			},
			async reject(call: FacetimeCallRef) {
				return request<FacetimeCall>(req_config, `/facetime/${enc(call_ID_from(call))}/reject`, {
					method: "POST",
				})
			},
			async hangup(call: FacetimeCallRef) {
				return request<FacetimeCall>(req_config, `/facetime/${enc(call_ID_from(call))}/hangup`, {
					method: "POST",
				})
			},
			async tone(call: FacetimeCallRef, params: FacetimeToneParams = {}) {
				return request<FacetimeCall>(req_config, `/facetime/${enc(call_ID_from(call))}/tone`, {
					method: "POST",
					body: params,
				})
			},
			availability(target: string | { to: string }) {
				const to = typeof target === "string" ? target : target.to
				return request<FacetimeAvailableResponse>(req_config, `/facetime/availability/${enc(to)}`)
			},
		}

		this.intelligence = {
			lookup(number: string, params: IntelligenceLookupParams = {}) {
				return request<IntelligenceLookupResponse>(
					req_config,
					`/intelligence/${enc(number)}${intelligence_query(params)}`,
				)
			},
		}

		this.identity = {
			ip(address: string) {
				return request<IdentityIPResponse>(req_config, `/identity/lookup/ip/${enc(address)}`)
			},
		}

		this.webhook = create_webhook_resource()
	}
}
