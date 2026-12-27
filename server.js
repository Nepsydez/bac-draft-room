"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "bac-draft.sqlite");
const POSITIONS = new Set(["Forward", "Midfield", "Defense", "GK"]);

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec(`
  CREATE TABLE IF NOT EXISTS player_registrations (
    id TEXT PRIMARY KEY,
    room TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    position TEXT NOT NULL CHECK (position IN ('Forward', 'Midfield', 'Defense', 'GK')),
    status TEXT NOT NULL DEFAULT 'registered',
    created_at TEXT NOT NULL,
    confirmation_sent_at TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS registrations_room_name
    ON player_registrations(room, lower(full_name));
  CREATE UNIQUE INDEX IF NOT EXISTS registrations_room_email
    ON player_registrations(room, lower(email));
  CREATE TABLE IF NOT EXISTS draft_rooms (
    room TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

const readBody = req => new Promise((resolve, reject) => {
  let body = "";
  req.on("data", chunk => {
    body += chunk;
    if (body.length > 20_000) {
      req.destroy();
      reject(new Error("Request body too large."));
    }
  });
  req.on("end", () => {
    try { resolve(JSON.parse(body || "{}")); }
    catch { reject(new Error("Request must contain valid JSON.")); }
  });
  req.on("error", reject);
});

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

async function sendConfirmation({ fullName, email, position, room }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!apiKey || !from) return false;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "BAC Draft registration confirmed",
      html: `<p>Hi ${escapeHtml(fullName)},</p><p>Your Baltimore Athletic Club draft registration is confirmed.</p><p><strong>Position:</strong> ${escapeHtml(position)}<br><strong>Room:</strong> ${escapeHtml(room)}</p><p>We will share the next draft details with you soon.</p><p>— Baltimore Athletic Club</p>`
    })
  });
  return response.ok;
}

async function register(req, res) {
  const input = await readBody(req);
  const fullName = String(input.fullName || "").trim();
  const email = String(input.email || "").trim().toLowerCase();
  const position = String(input.position || "").trim() === "Mids" ? "Midfield" : String(input.position || "").trim();
  const room = String(input.room || "BAC-2026").trim().toUpperCase().slice(0, 24) || "BAC-2026";

  if (fullName.length < 2 || fullName.length > 80) return json(res, 400, { error: "Enter a valid full name." });
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 160) return json(res, 400, { error: "Enter a valid email address." });
  if (!POSITIONS.has(position)) return json(res, 400, { error: "Choose Forward, Midfield, Defense, or GK." });

  const duplicate = db.prepare("SELECT id FROM player_registrations WHERE room = ? AND (lower(full_name) = lower(?) OR lower(email) = lower(?))").get(room, fullName, email);
  if (duplicate) return json(res, 409, { error: "That name or email is already registered for this draft." });

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare("INSERT INTO player_registrations (id, room, full_name, email, position, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, room, fullName, email, position, createdAt);

  let emailSent = false;
  try { emailSent = await sendConfirmation({ fullName, email, position, room }); }
  catch (error) { console.error("Confirmation email failed:", error.message); }
  if (emailSent) db.prepare("UPDATE player_registrations SET confirmation_sent_at = ? WHERE id = ?").run(new Date().toISOString(), id);

  return json(res, 201, {
    emailSent,
    registration: { id, name: fullName, email, position, status: "pending", createdAt }
  });
}

async function updateRegistration(req, res, id) {
  const configuredAdminPin = process.env.ADMIN_PIN;
  if (configuredAdminPin && req.headers["x-admin-pin"] !== configuredAdminPin) return json(res, 401, { error: "Admin authentication required." });
  const input = await readBody(req);
  const status = String(input.status || "");
  if (!["approved", "rejected", "pending"].includes(status)) return json(res, 400, { error: "Invalid registration status." });
  const result = db.prepare("UPDATE player_registrations SET status = ? WHERE id = ?").run(status, id);
  if (!result.changes) return json(res, 404, { error: "Registration not found." });
  return json(res, 200, { id, status });
}

function list(req, res, url) {
  const room = String(url.searchParams.get("room") || "BAC-2026").trim().toUpperCase();
  const rows = db.prepare("SELECT id, full_name AS name, position, status, created_at AS createdAt FROM player_registrations WHERE room = ? ORDER BY created_at ASC").all(room);
  return json(res, 200, { registrations: rows });
}

function publicDraftState(state) {
  const copy = { ...state };
  delete copy.adminPin;
  delete copy.captainPins;
  if (Array.isArray(copy.registrations)) copy.registrations = copy.registrations.map(r => ({ id: r.id, name: r.name, position: r.position, status: r.status, createdAt: r.createdAt }));
  return copy;
}

async function saveDraftState(req, res, room) {
  const input = await readBody(req);
  if (!input.state || typeof input.state !== "object") return json(res, 400, { error: "Draft state is required." });
  const updatedAt = new Date().toISOString();
  const state = publicDraftState(input.state);
  db.prepare("INSERT INTO draft_rooms (room, state_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(room) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at").run(room, JSON.stringify(state), updatedAt);
  return json(res, 200, { saved: true, updatedAt });
}

function getDraftState(res, room) {
  const row = db.prepare("SELECT state_json AS state, updated_at AS updatedAt FROM draft_rooms WHERE room = ?").get(room);
  if (!row) return json(res, 404, { error: "Draft room not found." });
  return json(res, 200, { state: JSON.parse(row.state), updatedAt: row.updatedAt });
}

const contentTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".ai": "application/pdf", ".json": "application/json" };
function serveStatic(req, res, url) {
  const relative = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const file = path.resolve(ROOT, `.${relative}`);
  // Only the page and its assets are public. Everything else in ROOT (the SQLite database, .env, .git) must stay private.
  const isPublic = file === path.join(ROOT, "index.html") || file.startsWith(path.join(ROOT, "assets") + path.sep);
  if (!isPublic) return json(res, 404, { error: "Not found" });
  fs.stat(file, (error, info) => {
    if (error || !info.isFile()) return json(res, 404, { error: "Not found" });
    res.writeHead(200, { "Content-Type": contentTypes[path.extname(file).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "POST" && url.pathname === "/api/registrations") return await register(req, res);
    if (req.method === "PATCH" && url.pathname.startsWith("/api/registrations/")) return await updateRegistration(req, res, decodeURIComponent(url.pathname.split("/").pop()));
    if (url.pathname.startsWith("/api/rooms/") && url.pathname.endsWith("/state")) {
      const room = decodeURIComponent(url.pathname.split("/")[3] || "BAC-2026").toUpperCase();
      if (req.method === "PUT") return await saveDraftState(req, res, room);
      if (req.method === "GET") return getDraftState(res, room);
    }
    if (req.method === "GET" && url.pathname === "/api/registrations") return list(req, res, url);
    if (req.method === "GET") return serveStatic(req, res, url);
    return json(res, 405, { error: "Method not allowed." });
  } catch (error) {
    console.error(error);
    return json(res, 500, { error: "The server could not complete that request." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`BAC Draft Room running at http://${HOST}:${PORT}`);
  console.log(`SQLite database: ${DB_FILE}`);
  if (!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) console.log("Email delivery is disabled. Set RESEND_API_KEY and FROM_EMAIL to send confirmations.");
});
