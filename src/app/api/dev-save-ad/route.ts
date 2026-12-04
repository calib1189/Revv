// TEMP: dev-only sink for the ad renderer. Delete before committing.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("no", { status: 404 });
  const url = new URL(req.url);
  const name = path.basename(url.searchParams.get("name") ?? "out.bin");
  const dir = path.join(process.cwd(), ".ad-work", "out");
  await mkdir(dir, { recursive: true });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (url.searchParams.get("append")) await appendFile(path.join(dir, name), bytes);
  else await writeFile(path.join(dir, name), bytes);
  return Response.json({ ok: true, bytes: bytes.length });
}
