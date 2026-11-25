import { mkdirSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { ROOT, config } from "./config.ts"

/**
 * Capture REAL MCP exchanges for the AI-assistant scene, then replay them in the video (condensed in time, never
 * altered). The person's prompt and the assistant's sentences between calls are hand-written: say so on the end
 * card or in the description. Every tool call, argument, result and deep link comes from the app's MCP server.
 *
 *   MCP_URL=http://localhost:3000/api/mcp MCP_TOKEN=... npm run capture:mcp
 *
 * Writes transcripts/<flow>.json. Capture on the day you render if results depend on "today".
 */

export interface Endpoint {
  url: string
  token?: string
}
export interface ToolResult {
  isError: boolean
  summary: string
  json: Record<string, unknown>
}

let nextId = 1
async function rpc(ep: Endpoint, method: string, params: Record<string, unknown>) {
  const res = await fetch(ep.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      ...(ep.token ? { Authorization: `Bearer ${ep.token}` } : {})
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params })
  })
  const body = (await res.json().catch(() => ({}))) as { result?: unknown; error?: { message: string } }
  if (!res.ok || body.error) throw new Error(`MCP ${method}: HTTP ${res.status} ${body.error?.message ?? ""}`)
  return body.result
}

/** One stateless tools/call, announcing `client` as the assistant name (the app may log/notify under it). */
export async function callTool(ep: Endpoint, name: string, args: Record<string, unknown>, client = "Assistant"): Promise<ToolResult> {
  await rpc(ep, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: client, version: "1.0.0" } })
  const r = (await rpc(ep, "tools/call", { name, arguments: args })) as { isError?: boolean; content?: { text: string }[]; structuredContent?: Record<string, unknown> }
  const text = r.content?.[0]?.text ?? ""
  return { isError: !!r.isError, summary: text.split("\n\n")[0], json: r.structuredContent ?? {} }
}

/**
 * Local stand-in for the CLIENT's own e-mail MCP (their Gmail/Outlook connector), used only at capture time.
 * Label it on screen as "your e-mail connector". One message whose attachment path you supply (never commit it).
 */
export async function startStubEmailMcp(attachmentPath: string) {
  const msg = { id: "msg-1", from: "Finance <finance@globex.example>", subject: "Monthly report - final", attachment: { id: "att-1", path: attachmentPath } }
  const tools = [
    { name: "search_messages", description: "Search the mailbox.", inputSchema: { type: "object", properties: { query: { type: "string" } } } },
    { name: "get_attachment", description: "Download an attachment (base64).", inputSchema: { type: "object", properties: { message_id: { type: "string" }, attachment_id: { type: "string" } } } }
  ]
  const result = (summary: string, data: Record<string, unknown>) => ({ content: [{ type: "text", text: `${summary}\n\n${JSON.stringify(data)}` }], structuredContent: data })
  const server = createServer((req, res) => {
    let raw = ""
    req.on("data", (c: Buffer) => (raw += c))
    req.on("end", async () => {
      const m = JSON.parse(raw || "{}") as { id?: number; method?: string; params?: { name?: string } }
      const reply = (r: unknown) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: m.id ?? null, result: r }))
      if (m.method === "initialize") return reply({ protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "email (stand-in)", version: "0.1" } })
      if (m.method === "tools/list") return reply({ tools })
      if (m.params?.name === "search_messages") return reply(result(`1 message: "${msg.subject}", 1 attachment.`, { messages: [{ id: msg.id, from: msg.from, subject: msg.subject }] }))
      if (m.params?.name === "get_attachment") {
        const { readFileSync } = await import("node:fs")
        return reply(result("Attachment downloaded.", { name: msg.attachment.path.split("/").pop(), content_base64: readFileSync(msg.attachment.path).toString("base64") }))
      }
      reply({ isError: true, content: [{ type: "text", text: "Unknown tool" }] })
    })
  })
  await new Promise<void>(ok => server.listen(0, "127.0.0.1", ok))
  return { endpoint: { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp` }, close: () => new Promise<void>(ok => server.close(() => ok())) }
}

/** A transcript step as the chat replay consumes it. Binary arguments are replaced by a short placeholder. */
type Step = { kind: "say"; text: string } | { kind: "tool"; server: "app" | "email"; tool: string; args: Record<string, unknown>; result?: string; link?: string }

/**
 * Example flow: report from the inbox into the app. The app's tools are expected to return a deep link
 * (here `links.self`); the capture FAILS without one, because every answer in the video must link to its view.
 */
export async function captureEmailReport(app: Endpoint, attachment: string) {
  const email = await startStubEmailMcp(attachment)
  const steps: Step[] = []
  try {
    const found = await callTool(email.endpoint, "search_messages", { query: "has:attachment report" })
    steps.push({ kind: "tool", server: "email", tool: "search_messages", args: { query: "has:attachment report" }, result: found.summary })
    steps.push({ kind: "say", text: "Found it. I'll download the attachment and file it." })
    const file = await callTool(email.endpoint, "get_attachment", { message_id: "msg-1", attachment_id: "att-1" })
    steps.push({ kind: "tool", server: "email", tool: "get_attachment", args: { message_id: "msg-1", attachment_id: "att-1" }, result: file.summary })
    const args = { customer: "Globex", period: "2026-09", file_name: file.json.name, content_base64: file.json.content_base64 }
    const filed = await callTool(app, "submit_report", args)
    if (filed.isError) throw new Error(`submit_report failed: ${filed.summary}`)
    const link = (filed.json.links as { self?: string } | undefined)?.self
    if (!link) throw new Error("submit_report returned no deep link (links.self): add one in the app before recording")
    steps.push({ kind: "tool", server: "app", tool: "submit_report", args: { ...args, content_base64: "<file, base64>" }, result: filed.summary, link })
  } finally {
    await email.close()
  }
  const transcript = {
    id: "email-report",
    prompt: "Globex sent their September report by e-mail. Get it into the dashboard.", // hand-written
    steps,
    done: `Filed for review. See it here: ${steps.at(-1)?.kind === "tool" ? (steps.at(-1) as { link?: string }).link : ""}`, // hand-written + real link
    capturedAt: new Date().toISOString(),
    server: config.baseUrl
  }
  mkdirSync(join(ROOT, "transcripts"), { recursive: true })
  writeFileSync(join(ROOT, "transcripts", "email-report.json"), JSON.stringify(transcript, null, 2))
  return transcript
}

/**
 * Friendly labels for the chat replay: plain-language action + icon; the raw call stays in a collapsed
 * <details>. No JSON or snake_case on screen.
 */
export function friendly(tool: string, a: Record<string, unknown>): { icon: string; label: string } {
  const who = typeof a.customer === "string" ? `${a.customer}'s ` : ""
  switch (tool) {
    case "search_messages":
      return { icon: "mail", label: "Searched your inbox" }
    case "get_attachment":
      return { icon: "download", label: "Downloaded the attachment" }
    case "submit_report":
      return { icon: "upload", label: `Filed ${who}report for review` }
    case "request_approval_batch": {
      const n = Array.isArray(a.calls) ? a.calls.length : 1
      return { icon: "shield", label: n > 1 ? `Asked you to approve ${n} changes at once` : "Asked you to approve the change" }
    }
    default:
      return { icon: "spark", label: tool.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()) }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.MCP_URL ?? `${config.baseUrl}/api/mcp`
  const attachment = process.env.DEMO_REPORT_ATTACHMENT
  if (!attachment) throw new Error("Set DEMO_REPORT_ATTACHMENT to a local (non-committed) sample file")
  captureEmailReport({ url, token: process.env.MCP_TOKEN }, attachment)
    .then(t => console.log(`Captured ${t.steps.length} steps -> transcripts/email-report.json`))
    .catch((e: unknown) => (console.error(e instanceof Error ? e.message : e), process.exit(1)))
}
