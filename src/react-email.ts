/** Render React Email component to html and plain text. Requires optional peer dep `@react-email/render`. */
export async function renderReactEmail(node: unknown): Promise<{ html: string; text: string }> {
	const mod = await import("@react-email/render").catch(() => {
		throw new Error("Failed to render React component. Install `@react-email/render` (and peer deps react, react-dom).")
	})
	const html = await mod.render(node)
	return { html, text: mod.toPlainText(html) }
}
