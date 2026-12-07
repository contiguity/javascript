import type { ApiResponse, ContiguityErrorData, ResponseMetadata } from "./types.js"

export const DEFAULT_BASE_URL = "https://api.contiguity.com"

export interface RequestConfig {
	token: string
	base_url: string
	debug: boolean
}

export class ContiguityError extends Error {
	constructor(
		message: string,
		public readonly status?: number,
		public readonly code?: string,
		public readonly data?: ContiguityErrorData,
	) {
		super(message)
		this.name = "ContiguityError"
		Object.setPrototypeOf(this, ContiguityError.prototype)
	}
}

interface RawEnvelope {
	id: string
	timestamp: string | number
	api_version: string
	object: string
	data: Record<string, unknown>
}

interface RawErrorEnvelope {
	id?: string
	object?: string
	message?: string
	status?: number
	product?: string
	resets_at?: string
	data?: {
		error?: string
		status?: number
		agreement_url?: unknown
	}
}

function parse_JSON(raw: string): unknown {
	try {
		return JSON.parse(raw)
	} catch {
		return null
	}
}

function error_data_from(err_json: RawErrorEnvelope, request_id?: string): ContiguityErrorData | undefined {
	const data: ContiguityErrorData = {
		...(request_id && { request_id }),
		...(err_json.data?.agreement_url != null && { agreement_url: String(err_json.data.agreement_url) }),
		...(typeof err_json.product === "string" && { product: err_json.product }),
		...(typeof err_json.resets_at === "string" && { resets_at: err_json.resets_at }),
	}
	return Object.keys(data).length > 0 ? data : undefined
}

export async function request<T = Record<string, unknown>>(
	config: RequestConfig,
	path: string,
	options: {
		method?: "GET" | "POST" | "DELETE"
		body?: Record<string, unknown>
	} = {},
): Promise<ApiResponse<T>> {
	const method = options.method ?? "GET"
	const url = `${config.base_url}${path}`

	if (config.debug) {
		console.debug("[Contiguity]", method, url, options.body ?? "")
	}

	const res = await fetch(url, {
		method,
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${config.token}`,
		},
		body: options.body ? JSON.stringify(options.body) : undefined,
	})

	const raw_text = await res.text()
	const parsed = parse_JSON(raw_text)

	if (!res.ok) {
		const header_req_ID = res.headers.get("x-request-id") ?? undefined
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			const err_json = parsed as RawErrorEnvelope
			const message = err_json.data?.error ?? err_json.message ?? err_json.object ?? "Unknown error"
			const status = err_json.data?.status ?? err_json.status ?? res.status
			const request_id = err_json.id ?? header_req_ID
			throw new ContiguityError(message, status, undefined, error_data_from(err_json, request_id))
		}
		const trimmed = raw_text.trim()
		throw new ContiguityError(
			trimmed ? `${trimmed} (${res.status})` : `HTTP ${res.status}`,
			res.status,
			undefined,
			header_req_ID ? { request_id: header_req_ID } : undefined,
		)
	}

	const envelope = parsed as RawEnvelope
	const metadata: ResponseMetadata = {
		id: envelope.id,
		timestamp: String(envelope.timestamp),
		api_version: envelope.api_version,
		object: envelope.object,
	}

	return { ...envelope.data, metadata } as ApiResponse<T>
}
