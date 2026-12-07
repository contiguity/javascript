export interface ResponseMetadata {
	id: string
	timestamp: string
	api_version: string
	object: string
}

export type ApiResponse<T> = T & { metadata: ResponseMetadata }

export interface ContiguityErrorData {
	request_id?: string
	agreement_url?: string
	product?: string
	resets_at?: string
}

export interface ContiguityConfig {
	debug?: boolean
	base_url?: string
}

// --- Webhooks ---

export type WebhookEventType =
	| "text.incoming.sms"
	| "text.incoming.mms"
	| "text.incoming.rcs"
	| "text.incoming.attachment"
	| "text.delivery.confirmed"
	| "text.delivery.failed"
	| "text.intl_delivery.likely"
	| "text.cancelled"
	| "imessage.incoming"
	| "imessage.incoming.attachment"
	| "imessage.delivery.confirmed"
	| "imessage.delivery.failed"
	| "imessage.cancelled"
	| "numbers.substitution"
	| "numbers.delayed"
	| "otp.reverse.verified"
	| "email.incoming"
	| "email.opened"
	| "identity.verification_session.started"
	| "identity.verification_session.processing"
	| "identity.verification_session.verified"
	| "identity.verification_session.failed"
	| "identity.verification_session.requires_input"
	| "identity.verification_session.manually_approved"
	| "identity.verification_session.manually_denied"
	| "identity.verification_report.generated"
	| "facetime.call.initiated"
	| "facetime.call.ringing"
	| "facetime.call.answered"
	| "facetime.call.rejected"
	| "facetime.call.failed"
	| "facetime.call.ended"

export interface WebhookEventBase<T = Record<string, unknown>> {
	id: string
	type: WebhookEventType
	timestamp: string
	api_version: string
	data: T
}

export interface WebhookAttachment {
	url: string
	mime?: string
	filename?: string
	size_bytes?: number
}

export interface TextIncomingData {
	from: string
	to: string
	body: string
	timestamp: string
	attachments?: WebhookAttachment[]
}

export interface ImessageIncomingData {
	from: string
	to: string
	body: string
	timestamp: string
	attachments?: WebhookAttachment[]
}

export interface TextDeliveryData {
	message_id: string
	from?: string
	to?: string
	timestamp: string
	error?: string
	reason?: string
	delivered_as?: "sms" | "mms" | "rcs"
}

export interface OtpReverseVerifiedData {
	otp_id: string
	number: string
	to: string
	service: "sms" | "imessage"
	factor: string
	status: "verified"
	expires_at: string
	verified_at: string | null
}

export interface MessageCancelledData {
	message_id: string
	from: string
	to: string
	timestamp: string
}

export interface EmailAddress {
	name: string | null
	address: string | null
	complete: string | null
}

export interface EmailIncomingAttachment {
	id: string
	filename: string
	content_type: string | null
	size: number | null
	url: string
}

export interface EmailIncomingData {
	message_id: string | null
	email_id: string
	from: EmailAddress | null
	to: EmailAddress | null
	cc: string[]
	bcc: string[]
	reply_to: EmailAddress | null
	subject: string | null
	body: {
		text: string | null
		html: string | null
		raw: string
	}
	timestamp: string
	headers: Record<string, unknown>
	in_reply_to: string | null
	references: string[]
	attachments: EmailIncomingAttachment[]
}

export interface EmailOpenedData {
	email_id: string
	to: string | string[]
	timestamp: string
	ip: string | null
	user_agent: string | null
}

export interface NumbersSubstitutionData {
	message_id: string
	original_number?: string
	used_number?: string
	original_from?: string
	substituted_from?: string
	channel?: string
	reason?: string
	timestamp: string
}

export interface NumbersDelayedData {
	message_id: string
	from: string
	channel: string
	reason: string
	timestamp: string
}

export interface IncomingMessageData {
	to: string
	from: string
	[key: string]: unknown
}

export type FacetimeCallData = FacetimeCall

export interface WebhookRequestLike {
	body?: string | Buffer
	rawBody?: string | Buffer
	headers?: Record<string, string | undefined> | { get(name: string): string | null }
}

// --- Text ---

export interface DeliveryStatus {
	status: string
	message: string
}

export interface TextSendParams {
	to: string
	message?: string
	from?: string | null
	attachments?: string[] | null
	fast_track?: boolean
	[key: string]: unknown
}

export interface TextSendResponse {
	message_id: string
	delivery: DeliveryStatus
}

export type TextReaction = "love" | "thumbsup" | "thumbsdown" | "haha" | "emphasized" | "questioned"

export interface TextReactParams {
	message_id?: string | null
	to?: string | null
	from?: string | null
	message?: string | null
	reaction: TextReaction
	[key: string]: unknown
}

// --- iMessage ---

export type ImessageEffect =
	| "slam"
	| "loud"
	| "gentle"
	| "invisible_ink"
	| "echo"
	| "spotlight"
	| "balloons"
	| "confetti"
	| "love"
	| "lasers"
	| "fireworks"
	| "celebration"
	| "shooting_star"

export interface ImessageSendParams {
	to: string
	message?: string
	from?: string | null
	fallback?: {
		when: Array<"imessage_unsupported" | "imessage_fails">
		from?: string | null
	} | null
	attachments?: string[] | null
	effect?: ImessageEffect | null
	markdown?: boolean
	fast_track?: boolean
	[key: string]: unknown
}

export interface ImessageTypingParams {
	to: string
	action: "start" | "stop"
	from?: string | null
	[key: string]: unknown
}

export type ImessageTapback = "love" | "like" | "dislike" | "laugh" | "emphasize" | "question"

export interface ImessageReactParams {
	message_id?: string | null
	to?: string | null
	from?: string | null
	tapback: ImessageTapback
	message?: string | null
	allow_from_me?: boolean | null
	[key: string]: unknown
}

export interface ImessageReadParams {
	to: string
	from: string
	[key: string]: unknown
}

export interface ImessageAvailabilityParams {
	to: string
	[key: string]: unknown
}

export interface ImessageAvailableResponse {
	available: boolean
}

// --- Conversations ---

export interface TrackingEntry {
	event: string
	title: string
	timestamp: string
}

export interface ReactionItem {
	reaction: string
	on: string
	timestamp: string
	action: string
	from: string
}

export interface ConversationGetParams {
	tracking?: boolean | null
}

export interface ConversationHistoryParams {
	to: string
	from: string
	limit?: number
	tracking?: boolean | null
}

export interface ConversationMessage {
	id: string
	to: string
	from: string
	message: string
	timestamp: string
	status: string
	attachments: string[]
	tracking?: TrackingEntry[]
}

export interface TextHistoryMessage {
	to: string
	from: string
	message: string
	timestamp: string
	delivery: {
		status: string
		delayed: boolean
		timestamp: string
	}
	attachments: string[]
	tracking?: TrackingEntry[]
}

export interface TextHistoryResponse {
	conversation: TextHistoryMessage[]
	reactions: ReactionItem[]
	chat: {
		limit: number
		total: number
		count: number
	}
}

export interface ImessageHistoryMessage extends TextHistoryMessage {
	read: string | null
	risk?: {
		auto_reported_as_spam: boolean
		marked_as_spam: boolean
	}
}

export interface ImessageHistoryResponse {
	conversation: ImessageHistoryMessage[]
	reactions: ReactionItem[]
	chat: {
		filtered?: boolean
		chat_marked_as_spam?: boolean
		limit: number
		total: number
		count: number
	}
}

export interface ConversationCancelResponse {
	cancelled: boolean
	msg_id: string
}

// --- Email ---

export interface EmailSendParams {
	to: string | string[]
	from: string
	subject: string
	html?: string | null
	text?: string | null
	react?: unknown
	/** @deprecated Use top-level html, text, or react instead */
	body?: {
		text?: string | null
		html?: string | null
		react?: unknown
	}
	reply_to?: string | null
	cc?: string | string[] | null
	bcc?: string | string[] | null
	headers?: Record<string, string> | Array<{ name: string; value: string }> | null
	email_intelligence?: boolean | null
	[key: string]: unknown
}

// --- OTP ---

export type OtpAttempts = 3 | 5 | "unlimited"

export interface OtpSendParams {
	to: string
	language?: string
	name?: string | null
	attempts?: OtpAttempts
	[key: string]: unknown
}

/** @deprecated Use OtpSendParams instead. */
export type OtpNewParams = OtpSendParams

export interface OtpVerifyParams {
	otp_id: string
	otp: string
	[key: string]: unknown
}

export interface OtpVerifyResponse {
	verified: boolean
	attempts_remaining?: number
}

export interface OtpResendParams {
	otp_id: string
	[key: string]: unknown
}

export type OtpReverseService = "sms" | "imessage"

export interface OtpReverseInitiateParams {
	number?: string | null
	to?: string
	service?: OtpReverseService
	language?: string
	success_url?: string
	[key: string]: unknown
}

export interface OtpReverseInitiateResponse {
	otp_id: string
	number: string | null
	factor: string
	to: string
	service: OtpReverseService
	display_to?: string
	expires_at: string
	ui: {
		text: string
		qr_code: string
	}
	success_url: string | null
}

export interface OtpReverseVerifyResponse {
	otp_id: string
	status: "pending" | "verified" | "cancelled" | "expired"
	number: string | null
	expires_at: string
}

export interface OtpReverseCancelResponse {
	otp_id: string
	status: "cancelled"
}

// --- Domains ---

export interface DNSRecord {
	type: "MX" | "TXT" | "CNAME"
	name: string
	value: string
	purpose: string
}

export interface DomainsRegisterOptions {
	region?: string
	custom_return_path?: string
	[key: string]: unknown
}

export interface DomainSummary {
	domain: string
	status: string
	created_at: string
	id: string
	region: string
	sending_allowed: boolean
}

export interface DomainDetails extends DomainSummary {
	records: DNSRecord[]
	verifications?: {
		dkim: string
		mail_from: string
		domain: string
	}
}

// --- Entitlements ---

export interface EntitlementSummary {
	name: string
	description: string
	status: "granted" | "available" | "ineligible" | "rejected"
	entitlement_id?: string
	granted_at?: string
}

// --- Leases / Numbers ---

export type NumberStatus = "available" | "g-available" | "leased" | "unavailable"
export type LeaseStatus = "active" | "paused" | "expired" | "terminated"

export interface AvailableLeaseNumber {
	id: string
	status: NumberStatus
	number: {
		e164: string
		formatted: string
	}
	location: {
		country: string
		region: string
		city: string
	}
	carrier: string
	capabilities: {
		intl_sms: boolean
		channels: string[]
	}
	health: {
		reputation: number
		previous_owners: number
	}
	data: {
		requirements?: string[]
		e911_capable?: boolean
		[key: string]: unknown
	}
	created_at: string
	pricing: {
		currency: string
		upfront_fee: number
		monthly_rate: number
	}
}

export interface LeaseAvailableResponse {
	available: number
	numbers: AvailableLeaseNumber[]
}

export interface LeaseBilling {
	method: "monthly" | "service_contract"
	price?: {
		currency: string
		monthly_rate: number
		upfront_fee: number
	}
	period: {
		start: string
		end: string | null
	}
}

export interface LeasedNumber extends AvailableLeaseNumber {
	lease_id: string
	lease_status: LeaseStatus
	billing?: LeaseBilling
}

export interface LeasedResponse {
	leased: number
	numbers: LeasedNumber[]
}

export interface NumberFilters {
	capabilities?: string[]
	location?: {
		country?: string
		region?: string
		city?: string
	}
}

export interface AvailableFilters extends NumberFilters {
	status?: NumberStatus
}

export interface AvailableOptions {
	filter?: AvailableFilters
}

export interface LeaseFilters extends NumberFilters {
	status?: LeaseStatus
}

export interface LeasedOptions {
	filter?: LeaseFilters
}

export interface LeaseCreateOptions {
	billing_method?: "monthly" | "service_contract"
	[key: string]: unknown
}

export interface LeaseCreateResponse {
	lease_id: string
	number: string
	status: "active" | "paused"
	billing: LeaseBilling
}

export interface LeaseTerminateResponse {
	lease_id: string
	number_id: string
	status: "terminated"
	terminated_at: string
}

export interface LeaseConfigureParams {
	number: string
	failover: {
		enabled: boolean
		mode?: "all" | "selective"
		numbers?: string[]
	}
	[key: string]: unknown
}

export interface LeaseConfigureResponse {
	number: string
	failover: {
		enabled: boolean
		mode: "all" | "selective"
		numbers: string[]
	}
}

export interface CallForwardingEnableParams {
	to: string
	[key: string]: unknown
}

export type CallForwardingStatus = "active" | "queued"

export interface CallForwarding {
	enabled: boolean
	to: string | null
	status: CallForwardingStatus
	estimated_completion: string | null
}

export interface CallForwardingResponse {
	number: string
	call_forwarding: CallForwarding
}

// --- FaceTime ---

export type FacetimeCallRef = string | WebhookEventBase | { call_id: string } | Record<string, unknown>

export interface FacetimeDialParams {
	to: string
	from?: string | null
	caller_id?: string | null
	[key: string]: unknown
}

export interface FacetimeAnswerParams {
	caller_id?: string | null
	[key: string]: unknown
}

export interface FacetimeToneParams {
	hz?: number | null
	seconds?: number | null
	[key: string]: unknown
}

export type FacetimeCallDirection = "inbound" | "outbound"
export type FacetimeCallStatus =
	| "queued"
	| "ringing"
	| "in_progress"
	| "completed"
	| "failed"
	| "busy"
	| "no_answer"
	| "canceled"

export interface FacetimeWebRTC {
	url: string
	room: string
	token: string
	join: string | null
}

export interface FacetimeCall {
	call_id: string
	ft_audio_line: string
	to: string
	from: string
	caller_id: string | null
	direction: FacetimeCallDirection
	status: FacetimeCallStatus
	cause: string | null
	link: string | null
	webrtc: FacetimeWebRTC | null
	participants: string[]
	created_at: string
	answered_at: string | null
	ended_at: string | null
	duration: number | null
}

export interface FacetimeAvailableResponse {
	available: boolean
}

// --- Intelligence ---

export interface IntelligenceLookupParams {
	imessage?: boolean
	facetime?: boolean
	contiguity_risk_scoring_beta?: boolean
	[key: string]: unknown
}

export type IntelligenceRiskLevel = "low" | "medium" | "high" | "very_high"

export interface IntelligenceCarrier {
	name: string | null
	type: string | null
	mcc: string | null
	mnc: string | null
}

export interface IntelligencePorted {
	ported: boolean
	date: string | null
	original_carrier: string | null
	current_carrier: string | null
}

export interface IntelligenceRiskScore {
	score: number
	level: IntelligenceRiskLevel
	confidence: number
}

export interface IntelligenceLookupResponse {
	number: string | null
	formatted: string | null
	country: string | null
	caller_name: string | null
	line_type: string | null
	city: string | null
	region: string | null
	carrier: IntelligenceCarrier | null
	ported: IntelligencePorted | null
	imessage: boolean | null
	facetime: boolean | null
	contiguity_risk_scoring_beta: IntelligenceRiskScore | null
}

// --- Identity ---

export interface IdentityIPResponse {
	ip: string
	location: {
		country: string
		region: string
		city: string
		coordinates: {
			latitude: number
			longitude: number
		}
		accuracy: number
	}
	timezone: string
	isEU: boolean
}
