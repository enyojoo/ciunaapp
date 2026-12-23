// The design system viewer. tokens.css, cards.json and history.json are rebuilt on every page load, so the page always matches the codebase.
//   npm run design:viewer
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { changedSince, history } from "./history.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const repo = path.resolve(root, "..")
const port = Number(process.env.PORT) || 4871
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".md": "text/markdown" }
const send = (res, type, body, code = 200) => { res.writeHead(code, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store" }); res.end(body) }

http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/viewer.html")
  try {
    if (name === "/viewer.html") execFileSync(process.execPath, [path.join(root, "scripts/build-cards.mjs")], { stdio: "ignore" })
    if (name === "/history.json") {
      const status = JSON.parse(fs.readFileSync(path.join(root, "build-status.json"), "utf8"))
      return send(res, TYPES[".json"], JSON.stringify({ entries: history(repo), stale: changedSince(repo, status.commit, status.cards) }))
    }
  } catch (e) { console.error(e.message) }
  const file = path.join(root, name)
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, "text/plain", "not found", 404)
  send(res, TYPES[path.extname(file)] || "application/octet-stream", fs.readFileSync(file))
}).listen(port, "127.0.0.1", () => console.log(`design system: http://localhost:${port}/viewer.html`))
