import { request } from "../utils/request.js";
import type { ConversationCancelResponse } from "../schemas/conversations.js";
import type { RequestConfig } from "../utils/request.js";

export class ConversationsResource {
    constructor(private readonly config: RequestConfig) { }

    async cancel(message: string) {
        return request<ConversationCancelResponse>(
            this.config,
            `/cancel/${encodeURIComponent(message)}`,
            { method: "POST" }
        );
    }
}
