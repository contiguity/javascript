<p align='center'><img src="https://contiguity.co/assets/icon-black.png" height="150px"/></p>
<h1 align='center'>Contiguity JavaScript SDK</h1>

<p align='center'>
    <img display="inline-block" src="https://img.shields.io/npm/v/contiguity?style=for-the-badge" />
    <img display="inline-block" src="https://img.shields.io/badge/Made%20with-TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
</p>

<p align='center'>The official JavaScript/TypeScript SDK for Contiguity's APIs. Zero runtime dependencies. Node 18+ and Bun.</p>

## Installation

```bash
# Using bun
bun add contiguity

# Using npm
npm install contiguity

# Using pnpm
pnpm add contiguity
```

## Getting Started

```typescript
import { Contiguity } from "contiguity";

// Pass your API key directly
const contiguity = new Contiguity("contiguity_sk_...your_token...");

// Or omit it to read CONTIGUITY_API_KEY / CONTIGUITY_TOKEN from env
const contiguity = new Contiguity();

// Optional config: { debug?: boolean, base_url?: string }
```

Get your API token from the [Contiguity Console](https://console.contiguity.com/).

### Send a text message

```typescript
const res = await contiguity.text.send({
    to: "+1234567890",
    message: "Hello from Contiguity!"
});

await contiguity.conversations.cancel(res.message_id);
```

### Send an iMessage

```typescript
const { available } = await contiguity.imessage.availability("+1234567890");

await contiguity.imessage.send({
    to: "+1234567890",
    message: "Hello via iMessage!",
    fallback: { when: ["imessage_unsupported", "imessage_fails"] }
});
```

### Send an email

```typescript
await contiguity.email.send({
    to: "user@example.com",
    from: "Your App <no-reply@yourapp.com>",
    subject: "Welcome!",
    text: "Welcome to our platform!"
});
```

React Email components are also supported via `react` (install optional peer `@react-email/render`).

### Send and verify OTP

```typescript
const otp = await contiguity.otp.send({
    to: "+1234567890",
    language: "en",
    name: "MyApp"
});

const { verified } = await contiguity.otp.verify({
    otp_id: otp.otp_id,
    otp: "123456"
});
```

### Place a FaceTime Audio call

```typescript
const call = await contiguity.facetime.dial({
    to: "+15125550100",
    from: "+18005551234",
    caller_id: "Tesla Support"
});

await contiguity.facetime.hangup(call.call_id);
```

`get`, `answer`, `reject`, and `hangup` also accept a parsed FaceTime webhook event (or `event.data`):

```typescript
const event = contiguity.webhook.parse(raw_body);

await contiguity.facetime.answer(event, { caller_id: "Support" });
await contiguity.facetime.reject(event);
await contiguity.facetime.hangup(event);
```

### Configure a lease and forward calls

```typescript
await contiguity.lease.configure({
    number: "+13059478667",
    failover: { enabled: true, mode: "selective", numbers: ["+15551234567"] }
});

await contiguity.lease.forwarding.enable("+13059478667", { to: "+15551234567" });
const forwarding = await contiguity.lease.forwarding.get("+13059478667");
await contiguity.lease.forwarding.disable("+13059478667");
```

### Look up a phone number or IP

```typescript
const lookup = await contiguity.intelligence.lookup("+13129457420", {
    imessage: true,
    facetime: true,
    contiguity_risk_scoring_beta: true
});

const ip = await contiguity.identity.ip("67.68.123.123");
```

### Verify and handle webhooks

```typescript
const ok = contiguity.webhook.verify(
    raw_body,
    req.headers.get("contiguity-signature"),
    process.env.CONTIGUITY_WEBHOOK_SECRET,
    300
);

const event = contiguity.webhook.parse(raw_body);
if (event.type === "text.incoming.sms") {
    await contiguity.text.reply(event, { message: "Got it!" });
}
```

### Error handling

```typescript
import { ContiguityError } from "contiguity";

try {
    await contiguity.text.send({ to: "+1234567890", message: "Hi", fast_track: true });
} catch (err) {
    if (err instanceof ContiguityError) {
        console.error(err.status, err.message, err.data?.request_id);
        if (err.data?.agreement_url) {
            await contiguity.agreements.accept(err.data.agreement_url);
        }
    }
}
```

## Documentation

For complete documentation, examples, and API reference, visit [docs.contiguity.com](https://docs.contiguity.com/sdk/js/overview).

## Resources

- [API Reference](https://docs.contiguity.com/api-reference/) - Complete API documentation
- [Console](https://console.contiguity.com/) - Manage your account and API keys, see usage, apply for entitlements, and more
- [Discord Community](https://discord.gg/Z9K5XAsS7H) - Get support and connect with other developers
- [GitHub Repository](https://github.com/contiguity/javascript) - Source code and issue tracking
