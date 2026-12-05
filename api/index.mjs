// server.ts
import express from "express";
import cookieParser from "cookie-parser";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import multer from "multer";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
try {
  dotenv.config({ quiet: true });
} catch {
}
function cleanEnvString(raw) {
  return (raw || "").replace(/[\r\n\t]+/g, "").trim().replace(/^["']+|["']+$/g, "").trim();
}
function normalizeSupabaseEndpoint(raw) {
  let cleaned = cleanEnvString(raw).replace(/\/+$/, "");
  if (!cleaned) return "";
  if (!/^https?:\/\//i.test(cleaned) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
    return "";
  } catch {
    return "";
  }
}
var PORT = Number(process.env.PORT) || 3e3;
var SUPABASE_URL = normalizeSupabaseEndpoint(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_PUBLISHABLE_URL || process.env.VITE_SUPABASE_PUBLISHABLE_URL
);
var SUPABASE_KEY = cleanEnvString(
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
);
var SESSION_SECRET = (process.env.SESSION_SECRET || "").trim() || crypto.randomBytes(32).toString("hex");
var isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
var COOKIE_NAME = "gti_session";
function isRealStudentAccount(u) {
  if (!u) return false;
  const uname = (u.username || "").trim().toLowerCase();
  const uid = (u.id || "").trim().toLowerCase();
  return !uname.startsWith("legacy_demo-") && !uname.startsWith("demo_") && !uid.startsWith("demo-student-");
}
var CATEGORIES = [
  "\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A",
  "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0648\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
  "\u0627\u0644\u0634\u0628\u0643\u0627\u062A \u0648\u0623\u0645\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A",
  "\u0627\u0644\u0627\u062A\u0635\u0627\u0644\u0627\u062A \u0648\u0627\u0644\u0623\u0644\u064A\u0627\u0641 \u0627\u0644\u0628\u0635\u0631\u064A\u0629",
  "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062C\u0631\u0627\u0641\u064A\u0643\u064A \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C",
  "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0647\u0646\u062F\u0633\u064A - AutoCAD \u0648 3D",
  "\u0635\u064A\u0627\u0646\u0629 \u0648\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0627\u0644\u0630\u0643\u064A\u0629",
  "\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0645\u0635\u0631\u0641\u064A\u0629",
  "\u0627\u0644\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0643\u0627\u062A\u0628",
  "\u0645\u0647\u0627\u0631\u0627\u062A \u0627\u0644\u062D\u0627\u0633\u0648\u0628 ICDL"
];
var TALENT_SPECIALTIES = ["\u0645\u0635\u0645\u0645", "\u0645\u0633\u0648\u0642", "\u0645\u0628\u0631\u0645\u062C", "\u0645\u062D\u0627\u0633\u0628", "\u0645\u0635\u0648\u0631", "\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B"];
var WALLET_TYPES = ["jaib", "floosak", "onecash", "kuraimi"];
var WALLET_LABELS = {
  jaib: "\u0645\u062D\u0641\u0638\u0629 \u062C\u064A\u0628",
  floosak: "\u0645\u062D\u0641\u0638\u0629 \u0641\u0644\u0648\u0633\u0643",
  onecash: "\u0645\u062D\u0641\u0638\u0629 \u0648\u0646 \u0643\u0627\u0634",
  kuraimi: "\u0627\u0644\u0643\u0631\u064A\u0645\u064A (\u062D\u0633\u0627\u0628 / \u062C\u0648\u0627\u0644)"
};
var PLATFORM_COMMISSION_RATE = 10;
var PLATFORM_COMMISSION_JAIB_NUMBER = "774907728";
var COMMISSION_DEADLINE_MS = 24 * 60 * 60 * 1e3;
var ROLES = ["student", "teacher", "owner"];
var ORDER_STATUSES = ["\u062C\u062F\u064A\u062F", "\u0642\u064A\u062F \u0627\u0644\u062A\u0646\u0641\u064A\u0630", "\u062A\u0645 \u0627\u0644\u062A\u0633\u0644\u064A\u0645", "\u0645\u0644\u063A\u064A"];
var META_BUCKET = "gti-files";
var REVIEWS_META_PATH = "_meta/reviews.json";
var AVATARS_META_PATH = "_meta/avatars.json";
var DEMO_WORKS_META_PATH = "_meta/demo_works_v2.json";
var DEMO_ORDERS_META_PATH = "_meta/demo_orders.json";
var STUDENT_PROFILES_META_PATH = "_meta/student_profiles.json";
var FEMALE_REQUESTS_META_PATH = "_meta/female_requests.json";
var MALE_HIRE_REQUESTS_META_PATH = "_meta/hire_requests.json";
var LEGACY_STUDENT_MAP_PATH = "_meta/legacy_student_map.json";
var WORK_CATEGORIES_META_PATH = "_meta/work_categories.json";
var NOTIFICATION_READS_META_PATH = "_meta/notification_reads.json";
var COMMISSIONS_META_PATH = "_meta/commissions.json";
var TEACHER_PROFILES_META_PATH = "_meta/teacher_profiles.json";
var ADMIN_WHATSAPP_DIGITS = "967774907728";
function isDeliveredStatus(status) {
  return status === "\u062A\u0645 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" || status === "\u0645\u0643\u062A\u0645\u0644";
}
function createSafeSupabaseClient() {
  const fallbackClient = () => createClient("https://placeholder.invalid", "placeholder-anon-key", {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  if (!isSupabaseConfigured) {
    return { client: fallbackClient(), configured: false };
  }
  try {
    return {
      client: createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }),
      configured: true
    };
  } catch {
    return { client: fallbackClient(), configured: false };
  }
}
var { client: supabase, configured: isSupabaseReady } = createSafeSupabaseClient();
var notificationSubscribers = /* @__PURE__ */ new Set();
var notificationReadsCache = null;
function broadcastNotification(target) {
  const userSet = new Set((target.userIds || []).filter(Boolean));
  const roleSet = new Set(target.roles || []);
  const payload = JSON.stringify({
    type: target.type || "refresh",
    ts: Date.now()
  });
  const chunk = `data: ${payload}

`;
  for (const sub of notificationSubscribers) {
    const matchesUser = userSet.size > 0 && userSet.has(sub.userId);
    const matchesRole = roleSet.size > 0 && roleSet.has(sub.role);
    if (!matchesUser && !matchesRole) continue;
    try {
      sub.res.write(chunk);
    } catch {
      notificationSubscribers.delete(sub);
    }
  }
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, stored) {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}
function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!decoded.id || !decoded.role || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1e3,
    path: "/"
  });
}
function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/"
  });
}
function isMissingTableError(error) {
  if (!error) return false;
  return error.code === "PGRST205" || error.code === "42P01" || (error.message?.includes("Could not find the table") ?? false);
}
function getSetupSql() {
  try {
    const sqlPath = path.resolve(process.cwd(), "supabase_setup.sql");
    return fs.readFileSync(sqlPath, "utf8");
  } catch {
    return "";
  }
}
function isSafeHttpUrl(url) {
  if (!url) return true;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function verifyMutationOrigin(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return true;
  }
  if (req.headers["x-requested-with"] === "XMLHttpRequest") {
    return true;
  }
  const origin = req.headers.origin;
  const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (origin && rawHost) {
    try {
      const originHost = new URL(origin).host;
      return originHost === rawHost;
    } catch {
      return false;
    }
  }
  return false;
}
var ADDRESS_PREFIX = "[\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0641\u064A \u0635\u0646\u0639\u0627\u0621: ";
function packAddressIntoMessage(address, message) {
  const cleanAddr = address.trim();
  const cleanMsg = message.trim();
  if (!cleanAddr) return cleanMsg;
  return cleanMsg ? `${ADDRESS_PREFIX}${cleanAddr}]
${cleanMsg}` : `${ADDRESS_PREFIX}${cleanAddr}]`;
}
function normalizeOrderRow(row) {
  const rawAddress = typeof row.buyer_address === "string" ? row.buyer_address.trim() : "";
  const rawMessage = typeof row.message === "string" ? row.message : "";
  if (rawAddress) {
    return { ...row, buyer_address: rawAddress, message: rawMessage };
  }
  if (rawMessage.startsWith(ADDRESS_PREFIX)) {
    const closeIdx = rawMessage.indexOf("]");
    if (closeIdx !== -1) {
      const extractedAddr = rawMessage.slice(ADDRESS_PREFIX.length, closeIdx).trim();
      const restMsg = rawMessage.slice(closeIdx + 1).trim();
      return { ...row, buyer_address: extractedAddr, message: restMsg };
    }
  }
  return { ...row, buyer_address: "", message: rawMessage };
}
async function readStorageJson(storagePath, fallback) {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(storagePath);
    if (error || !data) return fallback;
    const text = await data.text();
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}
async function writeStorageJson(storagePath, payload) {
  try {
    const body = Buffer.from(JSON.stringify(payload), "utf8");
    const { error } = await supabase.storage.from(META_BUCKET).upload(storagePath, body, {
      contentType: "application/json",
      upsert: true
    });
    return !error;
  } catch {
    return false;
  }
}
async function getAvatarMap() {
  return readStorageJson(AVATARS_META_PATH, {});
}
async function saveAvatarToMap(userId, avatarUrl) {
  const current = await getAvatarMap();
  current[userId] = avatarUrl;
  await writeStorageJson(AVATARS_META_PATH, current);
}
async function getNotificationReadsMap() {
  if (notificationReadsCache) return notificationReadsCache;
  const loaded = await readStorageJson(NOTIFICATION_READS_META_PATH, {});
  notificationReadsCache = loaded && typeof loaded === "object" ? loaded : {};
  return notificationReadsCache;
}
async function markUserNotificationsRead(userId, idsToMark) {
  if (!userId || idsToMark.length === 0) {
    const map2 = await getNotificationReadsMap();
    return map2[userId] || [];
  }
  const map = { ...await getNotificationReadsMap() };
  const merged = Array.from(/* @__PURE__ */ new Set([...map[userId] || [], ...idsToMark])).slice(-250);
  map[userId] = merged;
  notificationReadsCache = map;
  await writeStorageJson(NOTIFICATION_READS_META_PATH, map);
  return merged;
}
var FEMALE_FIRST_NAMES = /* @__PURE__ */ new Set([
  "\u0633\u0627\u0631\u0629",
  "\u0633\u0627\u0631\u0647",
  "\u0646\u0648\u0631",
  "\u0645\u0631\u064A\u0645",
  "\u0641\u0627\u0637\u0645\u0629",
  "\u0641\u0627\u0637\u0645\u0647",
  "\u0623\u0645\u0627\u0646\u064A",
  "\u0627\u0645\u0627\u0646\u064A",
  "\u0639\u0627\u0626\u0634\u0629",
  "\u0639\u0627\u0626\u0634\u0647",
  "\u062E\u062F\u064A\u062C\u0629",
  "\u062E\u062F\u064A\u062C\u0647",
  "\u0632\u064A\u0646\u0628",
  "\u0623\u0633\u0645\u0627\u0621",
  "\u0627\u0633\u0645\u0627\u0621",
  "\u0647\u062F\u0649",
  "\u0645\u0647\u0627",
  "\u0631\u063A\u062F",
  "\u0623\u0631\u0648\u0649",
  "\u0627\u0631\u0648\u0649",
  "\u0628\u0644\u0642\u064A\u0633",
  "\u064A\u0627\u0633\u0645\u064A\u0646",
  "\u0633\u0644\u0645\u0649",
  "\u0625\u064A\u0645\u0627\u0646",
  "\u0627\u064A\u0645\u0627\u0646",
  "\u0631\u064A\u0645",
  "\u0646\u062F\u0649",
  "\u0622\u0644\u0627\u0621",
  "\u0627\u0644\u0627\u0621",
  "\u0634\u064A\u0645\u0627\u0621",
  "\u062F\u0639\u0627\u0621",
  "\u0631\u062D\u0645\u0629",
  "\u0631\u062D\u0645\u0647",
  "\u062D\u0646\u0627\u0646",
  "\u0648\u0641\u0627\u0621",
  "\u0647\u0646\u062F",
  "\u0633\u0645\u0631",
  "\u0644\u0645\u064A\u0627\u0621",
  "\u063A\u062F\u064A\u0631",
  "\u0623\u0645\u0644",
  "\u0627\u0645\u0644",
  "\u0633\u0645\u064A\u0629",
  "\u0633\u0645\u064A\u0647",
  "\u062E\u0648\u0644\u0629",
  "\u062E\u0648\u0644\u0647",
  "\u0645\u0646\u0627\u0644",
  "\u0647\u062F\u064A\u0644",
  "\u0633\u062C\u0649",
  "\u0635\u0641\u0627\u0621",
  "\u0645\u0631\u0648\u0629",
  "\u0645\u0631\u0648\u0647"
]);
var ARABIC_TO_LATIN_INITIAL = {
  \u0623: "A",
  \u0627: "A",
  \u0625: "E",
  \u0622: "A",
  \u0628: "B",
  \u062A: "T",
  \u062B: "T",
  \u062C: "J",
  \u062D: "H",
  \u062E: "K",
  \u062F: "D",
  \u0630: "Z",
  \u0631: "R",
  \u0632: "Z",
  \u0633: "S",
  \u0634: "S",
  \u0635: "S",
  \u0636: "D",
  \u0637: "T",
  \u0638: "Z",
  \u0639: "A",
  \u063A: "G",
  \u0641: "F",
  \u0642: "Q",
  \u0643: "K",
  \u0644: "L",
  \u0645: "M",
  \u0646: "N",
  \u0647: "H",
  \u0648: "W",
  \u064A: "Y"
};
function inferGenderFromName(fullName) {
  const first = (fullName || "").trim().split(/\s+/)[0] || "";
  return FEMALE_FIRST_NAMES.has(first) ? "female" : "male";
}
function toPseudonym(fullName) {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "\u0637\u0627\u0644\u0628\u0629. G";
  const first = parts[0];
  if (first.endsWith(".")) return fullName.trim();
  const second = parts[1] || first;
  const ch = second[0]?.toUpperCase() || "A";
  const latin = ARABIC_TO_LATIN_INITIAL[ch] || (/^[A-Z]$/.test(ch) ? ch : "A");
  return `${first}. ${latin}`;
}
function inferSpecialtyFromMajor(major) {
  const m = (major || "").toLowerCase();
  if (m.includes("\u0628\u0631\u0645\u062C\u0629") || m.includes("\u0630\u0643\u0627\u0621") || m.includes("\u0634\u0628\u0643\u0627\u062A") || m.includes("\u0627\u062A\u0635\u0627\u0644\u0627\u062A") || m.includes("\u0647\u0648\u0627\u062A\u0641")) {
    return "\u0645\u0628\u0631\u0645\u062C";
  }
  if (m.includes("\u0645\u062D\u0627\u0633\u0628\u0629") || m.includes("\u0645\u0635\u0631\u0641")) {
    return "\u0645\u062D\u0627\u0633\u0628";
  }
  if (m.includes("\u0628\u062D\u0648\u062B") || m.includes("\u0628\u062D\u062B")) {
    return "\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B";
  }
  if (m.includes("\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629") || m.includes("\u062D\u0627\u0633\u0648\u0628") || m.includes("icdl") || m.includes("\u062A\u0633\u0648\u064A\u0642")) {
    return "\u0645\u0633\u0648\u0642";
  }
  if (m.includes("\u0645\u0648\u0646\u062A\u0627\u062C") || m.includes("\u062A\u0635\u0648\u064A\u0631")) {
    return "\u0645\u0635\u0648\u0631";
  }
  return "\u0645\u0635\u0645\u0645";
}
function defaultSkillsForMajor(major, specialty) {
  if (specialty === "\u0645\u0628\u0631\u0645\u062C") {
    return ["\u062A\u0637\u0648\u064A\u0631 \u0627\u0644\u0648\u064A\u0628", "\u0628\u0646\u0627\u0621 \u0627\u0644\u0623\u0646\u0638\u0645\u0629", "\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A"];
  }
  if (specialty === "\u0645\u062D\u0627\u0633\u0628") {
    return ["\u0646\u0638\u0627\u0645 \u0628\u0644\u0627\u0633 \u0648\u0627\u0644\u062A\u0627\u062C\u0631", "\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0645\u064A\u0632\u0627\u0646\u064A\u0627\u062A", "\u062A\u0642\u0627\u0631\u064A\u0631 \u0645\u0627\u0644\u064A\u0629"];
  }
  if (specialty === "\u0645\u0633\u0648\u0642") {
    return ["\u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0645\u062D\u062A\u0648\u0649", "\u062A\u0633\u0648\u064A\u0642 \u0631\u0642\u0645\u064A", "\u0625\u062F\u0627\u0631\u0629 \u062D\u0645\u0644\u0627\u062A"];
  }
  if (specialty === "\u0645\u0635\u0648\u0631") {
    return ["\u0645\u0648\u0646\u062A\u0627\u062C \u0625\u0639\u0644\u0627\u0646\u064A", "\u062A\u0635\u0648\u064A\u0631 \u0645\u0646\u062A\u062C\u0627\u062A", "\u062A\u0639\u062F\u064A\u0644 \u0623\u0644\u0648\u0627\u0646"];
  }
  if (specialty === "\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B") {
    return ["\u0643\u062A\u0627\u0628\u0629 \u0623\u0628\u062D\u0627\u062B \u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629", "\u062A\u0646\u0633\u064A\u0642 Word", "\u062A\u0644\u062E\u064A\u0635 \u0648\u0645\u0631\u0627\u062C\u0639\u0629"];
  }
  if ((major || "").includes("AutoCAD")) {
    return ["AutoCAD", "\u062A\u0635\u0645\u064A\u0645 3D", "\u0645\u062E\u0637\u0637\u0627\u062A \u0645\u0639\u0645\u0627\u0631\u064A\u0629"];
  }
  return ["\u062A\u0635\u0645\u064A\u0645 \u0645\u0646\u0634\u0648\u0631\u0627\u062A", "\u0647\u0648\u064A\u0629 \u0628\u0635\u0631\u064A\u0629", "\u0645\u0637\u0628\u0648\u0639\u0627\u062A"];
}
function normalizeCategoryName(raw) {
  return (raw || "").replace(/\s+/g, " ").trim().slice(0, 120);
}
var SPECIALTY_RELATED_DEPARTMENTS = {
  \u0645\u0635\u0645\u0645: ["\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062C\u0631\u0627\u0641\u064A\u0643\u064A \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C", "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0647\u0646\u062F\u0633\u064A - AutoCAD \u0648 3D"],
  \u0645\u0633\u0648\u0642: ["\u0627\u0644\u062A\u0633\u0648\u064A\u0642", "\u0627\u0644\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0643\u0627\u062A\u0628", "\u0645\u0647\u0627\u0631\u0627\u062A \u0627\u0644\u062D\u0627\u0633\u0648\u0628 ICDL"],
  \u0645\u0628\u0631\u0645\u062C: [
    "\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A",
    "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0648\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
    "\u0627\u0644\u0634\u0628\u0643\u0627\u062A \u0648\u0623\u0645\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A",
    "\u0627\u0644\u0627\u062A\u0635\u0627\u0644\u0627\u062A \u0648\u0627\u0644\u0623\u0644\u064A\u0627\u0641 \u0627\u0644\u0628\u0635\u0631\u064A\u0629",
    "\u0635\u064A\u0627\u0646\u0629 \u0648\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0627\u0644\u0630\u0643\u064A\u0629"
  ],
  \u0645\u062D\u0627\u0633\u0628: ["\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0645\u0635\u0631\u0641\u064A\u0629"],
  \u0645\u0635\u0648\u0631: ["\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062C\u0631\u0627\u0641\u064A\u0643\u064A \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C"],
  "\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B": ["\u0645\u0647\u0627\u0631\u0627\u062A \u0627\u0644\u062D\u0627\u0633\u0648\u0628 ICDL", "\u0627\u0644\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0643\u0627\u062A\u0628"]
};
var DEPARTMENT_RELATED_SPECIALTIES = {
  "\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0648\u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A": ["\u0645\u0628\u0631\u0645\u062C"],
  "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0648\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A": ["\u0645\u0628\u0631\u0645\u062C"],
  "\u0627\u0644\u0634\u0628\u0643\u0627\u062A \u0648\u0623\u0645\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A": ["\u0645\u0628\u0631\u0645\u062C"],
  "\u0627\u0644\u0627\u062A\u0635\u0627\u0644\u0627\u062A \u0648\u0627\u0644\u0623\u0644\u064A\u0627\u0641 \u0627\u0644\u0628\u0635\u0631\u064A\u0629": ["\u0645\u0628\u0631\u0645\u062C"],
  "\u0635\u064A\u0627\u0646\u0629 \u0648\u0628\u0631\u0645\u062C\u0629 \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0627\u0644\u0630\u0643\u064A\u0629": ["\u0645\u0628\u0631\u0645\u062C"],
  "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062C\u0631\u0627\u0641\u064A\u0643\u064A \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C": ["\u0645\u0635\u0645\u0645", "\u0645\u0635\u0648\u0631"],
  "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0647\u0646\u062F\u0633\u064A - AutoCAD \u0648 3D": ["\u0645\u0635\u0645\u0645"],
  "\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u0645\u0635\u0631\u0641\u064A\u0629": ["\u0645\u062D\u0627\u0633\u0628"],
  "\u0627\u0644\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0643\u0627\u062A\u0628": ["\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B", "\u0645\u0633\u0648\u0642"],
  "\u0645\u0647\u0627\u0631\u0627\u062A \u0627\u0644\u062D\u0627\u0633\u0648\u0628 ICDL": ["\u0643\u0627\u062A\u0628 \u0628\u062D\u0648\u062B", "\u0645\u0633\u0648\u0642"],
  \u0627\u0644\u062A\u0633\u0648\u064A\u0642: ["\u0645\u0633\u0648\u0642"]
};
function doesWorkMatchCategoryFilter(work, requestedFilter) {
  const target = normalizeCategoryName(requestedFilter);
  if (!target) return true;
  const workCat = normalizeCategoryName(work.category);
  if (workCat === target) return true;
  const targetLower = target.toLowerCase();
  const workCatLower = workCat.toLowerCase();
  if (TALENT_SPECIALTIES.includes(target)) {
    const sp = target;
    if (normalizeCategoryName(work.student_specialty || "") === sp) {
      return true;
    }
    const relatedDepts = SPECIALTY_RELATED_DEPARTMENTS[sp] || [];
    if (relatedDepts.some((dept) => normalizeCategoryName(dept) === workCat)) {
      return true;
    }
    if (workCatLower.includes(targetLower)) {
      return true;
    }
    return false;
  }
  const mappedSpecialties = DEPARTMENT_RELATED_SPECIALTIES[target];
  if (mappedSpecialties) {
    const studentMajor = normalizeCategoryName(work.student_major || "");
    if (studentMajor === target && mappedSpecialties.some((sp) => normalizeCategoryName(sp) === workCat)) {
      return true;
    }
    return false;
  }
  return workCatLower === targetLower || workCatLower.includes(targetLower);
}
function doesTalentMatchCategoryFilter(talent, requestedFilter) {
  const target = normalizeCategoryName(requestedFilter);
  if (!target) return true;
  const sp = normalizeCategoryName(talent.specialty);
  const major = normalizeCategoryName(talent.major);
  if (sp === target || major === target) return true;
  if (TALENT_SPECIALTIES.includes(target)) {
    const relatedDepts = SPECIALTY_RELATED_DEPARTMENTS[target] || [];
    if (relatedDepts.some((d) => normalizeCategoryName(d) === major)) return true;
  }
  if ((talent.preview_works || []).some(
    (pw) => doesWorkMatchCategoryFilter(
      { category: pw.category, student_specialty: talent.specialty, student_major: talent.major },
      target
    )
  )) {
    return true;
  }
  return sp.toLowerCase().includes(target.toLowerCase()) || major.toLowerCase().includes(target.toLowerCase());
}
function toLegacyDbWorkCategory(category) {
  const c = normalizeCategoryName(category).toLowerCase();
  if (c.includes("\u0645\u062D\u0627\u0633\u0628") || c.includes("\u0645\u0635\u0631\u0641") || c.includes("\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629") || c.includes("\u0645\u0643\u0627\u062A\u0628") || c.includes("icdl") || c.includes("\u062D\u0627\u0633\u0648\u0628") || c.includes("\u0628\u062D\u0648\u062B") || c.includes("\u0628\u062D\u062B") || c.includes("\u0645\u0633\u0648\u0642") || c.includes("\u062A\u0633\u0648\u064A\u0642")) {
    return "\u0645\u062D\u0627\u0633\u0628\u0629";
  }
  if (c.includes("\u0634\u0628\u0643\u0627\u062A") || c.includes("\u0623\u0645\u0646") || c.includes("\u0627\u062A\u0635\u0627\u0644\u0627\u062A") || c.includes("\u0623\u0644\u064A\u0627\u0641") || c.includes("\u0647\u0648\u0627\u062A\u0641")) {
    return "\u0627\u062A\u0635\u0627\u0644\u0627\u062A";
  }
  if (c.includes("\u062A\u0635\u0645\u064A\u0645") || c.includes("\u0645\u0635\u0645\u0645") || c.includes("\u062C\u0631\u0627\u0641\u064A\u0643") || c.includes("\u0645\u0648\u0646\u062A\u0627\u062C") || c.includes("\u0645\u0635\u0648\u0631") || c.includes("\u062A\u0635\u0648\u064A\u0631") || c.includes("autocad") || c.includes("3d")) {
    return "\u062A\u0635\u0645\u064A\u0645";
  }
  return "\u0628\u0631\u0645\u062C\u0629";
}
function isWorkCategoryConstraintError(error) {
  if (!error) return false;
  return error.code === "23514" || Boolean(error.message?.includes("works_category_check"));
}
var memoryProfilesMap = null;
var memoryTeacherProfilesMap = null;
var memoryFemaleRequests = null;
var memoryMaleHireRequests = null;
var memoryLegacyStudentMap = null;
var memoryWorkCategoriesMap = null;
var memoryCommissions = null;
var enforcingDeadlinesPromise = null;
async function getWorkCategoriesMap() {
  const fromStorage = await readStorageJson(WORK_CATEGORIES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryWorkCategoriesMap = fromStorage;
    return fromStorage;
  }
  return memoryWorkCategoriesMap ?? {};
}
async function saveWorkCategoryExact(workId, exactCategory) {
  const clean = normalizeCategoryName(exactCategory);
  if (!workId || !clean) return;
  const current = await getWorkCategoriesMap();
  current[workId] = clean;
  memoryWorkCategoriesMap = current;
  await writeStorageJson(WORK_CATEGORIES_META_PATH, current);
}
async function removeWorkCategoryExact(workId) {
  if (!workId) return;
  const current = await getWorkCategoriesMap();
  if (current[workId]) {
    delete current[workId];
    memoryWorkCategoriesMap = current;
    await writeStorageJson(WORK_CATEGORIES_META_PATH, current);
  }
}
async function insertWorkRecord(payload) {
  const exactCategory = normalizeCategoryName(payload.category) || CATEGORIES[0];
  let { data: inserted, error } = await supabase.from("works").insert({ ...payload, category: exactCategory }).select("*").single();
  if (isWorkCategoryConstraintError(error)) {
    const fallbackCategory = toLegacyDbWorkCategory(exactCategory);
    const retry = await supabase.from("works").insert({ ...payload, category: fallbackCategory }).select("*").single();
    inserted = retry.data;
    error = retry.error;
    if (!error && inserted) {
      await saveWorkCategoryExact(inserted.id, exactCategory);
      return { data: { ...inserted, category: exactCategory }, error: null };
    }
  } else if (!error && inserted) {
    await saveWorkCategoryExact(inserted.id, exactCategory);
    return { data: { ...inserted, category: exactCategory }, error: null };
  }
  return { data: inserted, error };
}
async function updateWorkRecord(workId, updatePayload) {
  const nextCategory = typeof updatePayload.category === "string" ? normalizeCategoryName(updatePayload.category) : "";
  const payload = nextCategory ? { ...updatePayload, category: nextCategory } : updatePayload;
  let { data: updated, error } = await supabase.from("works").update(payload).eq("id", workId).select("*").single();
  if (nextCategory && isWorkCategoryConstraintError(error)) {
    const fallbackCategory = toLegacyDbWorkCategory(nextCategory);
    const retry = await supabase.from("works").update({ ...payload, category: fallbackCategory }).eq("id", workId).select("*").single();
    updated = retry.data;
    error = retry.error;
    if (!error && updated) {
      await saveWorkCategoryExact(workId, nextCategory);
      return { data: { ...updated, category: nextCategory }, error: null };
    }
  } else if (!error && updated && nextCategory) {
    await saveWorkCategoryExact(workId, nextCategory);
    return { data: { ...updated, category: nextCategory }, error: null };
  }
  return { data: updated, error };
}
async function getLegacyStudentMap() {
  const fromStorage = await readStorageJson(LEGACY_STUDENT_MAP_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryLegacyStudentMap = fromStorage;
    return fromStorage;
  }
  return memoryLegacyStudentMap ?? {};
}
async function getStudentProfilesMap() {
  const fromStorage = await readStorageJson(STUDENT_PROFILES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryProfilesMap = fromStorage;
    return fromStorage;
  }
  return memoryProfilesMap ?? {};
}
async function saveStudentProfileExtra(userId, extra) {
  const current = await getStudentProfilesMap();
  current[userId] = extra;
  memoryProfilesMap = current;
  await writeStorageJson(STUDENT_PROFILES_META_PATH, current);
}
async function getTeacherProfilesMap() {
  const fromStorage = await readStorageJson(TEACHER_PROFILES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryTeacherProfilesMap = fromStorage;
    return fromStorage;
  }
  return memoryTeacherProfilesMap ?? {};
}
async function saveTeacherProfileExtra(userId, extra) {
  const current = await getTeacherProfilesMap();
  current[userId] = extra;
  memoryTeacherProfilesMap = current;
  await writeStorageJson(TEACHER_PROFILES_META_PATH, current);
}
function getYemenDateKey(dateInput) {
  const d = dateInput ? new Date(dateInput) : /* @__PURE__ */ new Date();
  if (Number.isNaN(d.getTime())) return "";
  const yemenMs = d.getTime() + 3 * 60 * 60 * 1e3;
  return new Date(yemenMs).toISOString().slice(0, 10);
}
function isLeadTeacher(user, teacherProfilesMap) {
  if (!user || user.role !== "teacher") return false;
  if (user.id && teacherProfilesMap?.[user.id]?.is_department_teacher) {
    return false;
  }
  const cleanName = (user.full_name || "").trim();
  if (/amani/i.test(cleanName) || cleanName.includes("\u0623\u0645\u0627\u0646\u064A")) {
    return true;
  }
  const cleanMajor = normalizeCategoryName(user.major || "");
  return !cleanMajor || cleanMajor === "\u0647\u064A\u0626\u0629 \u0627\u0644\u062A\u062F\u0631\u064A\u0633" || cleanMajor === "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0639\u0647\u062F";
}
function getTeacherDepartmentScope(user, teacherProfilesMap) {
  if (user.role === "owner" || isLeadTeacher(user, teacherProfilesMap)) {
    return null;
  }
  return normalizeCategoryName(user.major || "") || "__unassigned__";
}
function resolveDepartmentBucket(rawValue) {
  const clean = normalizeCategoryName(rawValue || "").toLowerCase();
  if (!clean) return "";
  if (clean.includes("autocad") || clean.includes("3d") || clean.includes("\u0647\u0646\u062F\u0633\u064A")) {
    return "autocad";
  }
  if (clean === "\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062C\u0631\u0627\u0641\u064A\u0643\u064A \u0648\u0627\u0644\u0645\u0648\u0646\u062A\u0627\u062C" || clean === "\u0645\u0635\u0645\u0645" || clean === "\u0645\u0635\u0648\u0631" || clean.includes("\u062C\u0631\u0627\u0641\u064A\u0643") || clean.includes("\u0645\u0648\u0646\u062A\u0627\u062C") || clean.includes("\u062A\u0635\u0645\u064A\u0645") || clean.includes("\u062A\u0635\u0648\u064A\u0631")) {
    return "design";
  }
  if (clean.includes("\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A") || clean.includes("\u0630\u0643\u0627\u0621") || clean.includes("\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A")) {
    return "ai";
  }
  if (clean.includes("\u0634\u0628\u0643\u0627\u062A") || clean.includes("\u0623\u0645\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A")) {
    return "networks";
  }
  if (clean.includes("\u0627\u062A\u0635\u0627\u0644\u0627\u062A") || clean.includes("\u0623\u0644\u064A\u0627\u0641")) {
    return "telecom";
  }
  if (clean.includes("\u0647\u0648\u0627\u062A\u0641")) {
    return "phones";
  }
  if (clean.includes("\u0628\u0631\u0645\u062C\u0629") || clean === "\u0645\u0628\u0631\u0645\u062C" || clean.includes("\u0645\u0648\u0627\u0642\u0639") || clean.includes("\u062A\u0637\u0628\u064A\u0642\u0627\u062A")) {
    return "programming";
  }
  if (clean.includes("\u0645\u062D\u0627\u0633\u0628") || clean.includes("\u0645\u0635\u0631\u0641")) {
    return "accounting";
  }
  if (clean.includes("\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629") || clean.includes("\u0645\u0643\u0627\u062A\u0628") || clean.includes("\u0628\u062D\u0648\u062B") || clean.includes("\u0628\u062D\u062B")) {
    return "office_research";
  }
  if (clean.includes("icdl") || clean.includes("\u062D\u0627\u0633\u0648\u0628")) {
    return "icdl";
  }
  if (clean.includes("\u062A\u0633\u0648\u064A\u0642") || clean === "\u0645\u0633\u0648\u0642") {
    return "marketing";
  }
  return clean;
}
function doesDepartmentMatch(teacherDept, candidates) {
  if (!teacherDept) return true;
  if (teacherDept === "__unassigned__") return false;
  const cleanDept = normalizeCategoryName(teacherDept).toLowerCase();
  const teacherBucket = resolveDepartmentBucket(teacherDept);
  for (const raw of candidates) {
    const val = normalizeCategoryName(raw || "").toLowerCase();
    if (!val) continue;
    if (val === cleanDept) return true;
    const candidateBucket = resolveDepartmentBucket(val);
    if (teacherBucket && candidateBucket && teacherBucket === candidateBucket) {
      return true;
    }
  }
  return false;
}
function resolveStudentProfile(user, profilesMap) {
  const stored = profilesMap[user.id];
  if (stored) {
    const specialty2 = TALENT_SPECIALTIES.includes(stored.specialty) ? stored.specialty : inferSpecialtyFromMajor(user.major);
    const gender2 = stored.gender === "female" ? "female" : "male";
    const alias_name = gender2 === "female" ? stored.alias_name && stored.alias_name.trim() ? stored.alias_name.trim() : toPseudonym(user.full_name) : user.full_name;
    const primaryWallet = stored.primary_wallet && WALLET_TYPES.includes(stored.primary_wallet) ? stored.primary_wallet : "";
    return {
      gender: gender2,
      alias_name,
      specialty: specialty2,
      skills: Array.isArray(stored.skills) && stored.skills.length > 0 ? stored.skills : defaultSkillsForMajor(user.major, specialty2),
      avatar_style: stored.avatar_style === "initial" ? "initial" : "hijab",
      bio: stored.bio || "",
      wallet_jaib: typeof stored.wallet_jaib === "string" ? stored.wallet_jaib.trim() : "",
      wallet_floosak: typeof stored.wallet_floosak === "string" ? stored.wallet_floosak.trim() : "",
      wallet_onecash: typeof stored.wallet_onecash === "string" ? stored.wallet_onecash.trim() : "",
      wallet_kuraimi: typeof stored.wallet_kuraimi === "string" ? stored.wallet_kuraimi.trim() : "",
      primary_wallet: primaryWallet,
      commission_paused: Boolean(stored.commission_paused)
    };
  }
  const gender = inferGenderFromName(user.full_name);
  const specialty = inferSpecialtyFromMajor(user.major);
  return {
    gender,
    alias_name: gender === "female" ? toPseudonym(user.full_name) : user.full_name,
    specialty,
    skills: defaultSkillsForMajor(user.major, specialty),
    avatar_style: "hijab",
    bio: "",
    wallet_jaib: "",
    wallet_floosak: "",
    wallet_onecash: "",
    wallet_kuraimi: "",
    primary_wallet: "",
    commission_paused: false
  };
}
function getPrimaryWalletPublicInfo(profile) {
  if (profile.gender === "female" || !profile.primary_wallet) {
    return {
      primary_wallet_type: "",
      primary_wallet_label: "",
      primary_wallet_number: ""
    };
  }
  const key = profile.primary_wallet;
  const walletMap = {
    jaib: profile.wallet_jaib || "",
    floosak: profile.wallet_floosak || "",
    onecash: profile.wallet_onecash || "",
    kuraimi: profile.wallet_kuraimi || ""
  };
  const num = (walletMap[key] || "").trim();
  if (!num) {
    return {
      primary_wallet_type: "",
      primary_wallet_label: "",
      primary_wallet_number: ""
    };
  }
  return {
    primary_wallet_type: key,
    primary_wallet_label: WALLET_LABELS[key],
    primary_wallet_number: num
  };
}
function parseNumericAmountYER(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  if (typeof raw !== "string") return 0;
  const normalizedDigits = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776)).replace(/[,،\s]/g, "");
  const match = normalizedDigits.match(/\d+(\.\d+)?/);
  if (!match) return 0;
  const num = Math.round(Number(match[0]));
  return Number.isFinite(num) && num > 0 ? num : 0;
}
function formatCommissionNoticeTextServer(orderPrice, commissionAmount) {
  const priceStr = new Intl.NumberFormat("en-US").format(Math.round(orderPrice));
  const commStr = new Intl.NumberFormat("en-US").format(Math.round(commissionAmount));
  return `\u0648\u0627\u0641\u0642\u062A \u0639\u0644\u0649 \u0637\u0644\u0628 \u0628\u0640 ${priceStr}\u060C \u0639\u0644\u064A\u0643 \u0646\u0633\u0628\u0629 \u0645\u0648\u0642\u0639 ${PLATFORM_COMMISSION_RATE}% = ${commStr}\u060C \u062D\u0648\u0644\u0647\u0627 \u0627\u0644\u0622\u0646 \u0639\u0628\u0631 \u0645\u062D\u0641\u0638\u0629 \u062C\u064A\u0628 \u0625\u0644\u0649 \u0631\u0642\u0645 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 ${PLATFORM_COMMISSION_JAIB_NUMBER}\u060C \u0645\u0639\u0643 24 \u0633\u0627\u0639\u0629\u060C \u062B\u0645 \u0627\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0637\u0644\u0628`;
}
async function getCommissions() {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(COMMISSIONS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text());
      if (Array.isArray(parsed)) {
        memoryCommissions = parsed;
        return parsed;
      }
    }
  } catch {
  }
  return memoryCommissions ?? [];
}
async function saveCommissions(list) {
  memoryCommissions = list;
  await writeStorageJson(COMMISSIONS_META_PATH, list);
}
async function createCommissionIfEligible(params) {
  if (!params.studentId || params.studentId.startsWith("demo-student-")) return null;
  const orderPrice = parseNumericAmountYER(params.rawAmount);
  if (orderPrice <= 0) return null;
  const current = await getCommissions();
  const existing = current.find((c) => c.source_type === params.sourceType && c.source_id === params.sourceId);
  if (existing) return existing;
  const now = Date.now();
  const commissionAmount = Math.round(orderPrice * PLATFORM_COMMISSION_RATE / 100);
  if (commissionAmount <= 0) return null;
  const record = {
    id: `comm-${crypto.randomUUID()}`,
    student_id: params.studentId,
    student_name: params.studentName,
    student_gender: params.studentGender,
    source_type: params.sourceType,
    source_id: params.sourceId,
    request_title: params.requestTitle,
    order_price: orderPrice,
    commission_rate: PLATFORM_COMMISSION_RATE,
    commission_amount: commissionAmount,
    status: "pending",
    receipt_url: "",
    due_at: new Date(now + COMMISSION_DEADLINE_MS).toISOString(),
    created_at: new Date(now).toISOString()
  };
  current.unshift(record);
  await saveCommissions(current);
  return record;
}
async function enforceCommissionDeadlines() {
  if (enforcingDeadlinesPromise) {
    return enforcingDeadlinesPromise;
  }
  enforcingDeadlinesPromise = (async () => {
    try {
      const list = await getCommissions();
      if (list.length === 0) return;
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      let changed = false;
      const newlyOverdueStudents = /* @__PURE__ */ new Set();
      for (const item of list) {
        if (item.status !== "pending" || Boolean(item.receipt_url?.trim())) continue;
        const dueMs = new Date(item.due_at).getTime();
        if (!Number.isFinite(dueMs) || now < dueMs) continue;
        const wasAlreadyHandled = Boolean(item.second_warning_at && item.auto_suspended_at);
        if (!item.second_warning_at) {
          item.second_warning_at = nowIso;
          changed = true;
        }
        if (!item.auto_suspended_at) {
          item.auto_suspended_at = nowIso;
          changed = true;
        }
        if (!wasAlreadyHandled) {
          newlyOverdueStudents.add(item.student_id);
        }
      }
      if (newlyOverdueStudents.size > 0) {
        const profilesMap = await getStudentProfilesMap();
        for (const studentId of newlyOverdueStudents) {
          await supabase.from("users").update({ is_banned: true }).eq("id", studentId);
          const { data: userRow } = await supabase.from("users").select("id, full_name, major").eq("id", studentId).maybeSingle();
          const resolved = resolveStudentProfile(
            { id: studentId, full_name: userRow?.full_name || "\u0637\u0627\u0644\u0628", major: userRow?.major || "" },
            profilesMap
          );
          if (!resolved.commission_paused) {
            await saveStudentProfileExtra(studentId, { ...resolved, commission_paused: true });
          }
          broadcastNotification({
            userIds: [studentId],
            roles: ["owner", "teacher"],
            type: "commission_overdue"
          });
        }
      }
      if (changed) {
        await saveCommissions(list);
      }
    } catch {
    } finally {
      enforcingDeadlinesPromise = null;
    }
  })();
  return enforcingDeadlinesPromise;
}
async function getFemaleRequests() {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(FEMALE_REQUESTS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text());
      if (Array.isArray(parsed)) {
        memoryFemaleRequests = parsed;
        return parsed;
      }
    }
  } catch {
  }
  return memoryFemaleRequests ?? [];
}
async function saveFemaleRequests(list) {
  memoryFemaleRequests = list;
  await writeStorageJson(FEMALE_REQUESTS_META_PATH, list);
}
async function getMaleHireRequests() {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(MALE_HIRE_REQUESTS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text());
      if (Array.isArray(parsed)) {
        memoryMaleHireRequests = parsed;
        return parsed;
      }
    }
  } catch {
  }
  return memoryMaleHireRequests ?? [];
}
async function saveMaleHireRequests(list) {
  memoryMaleHireRequests = list;
  await writeStorageJson(MALE_HIRE_REQUESTS_META_PATH, list);
}
function sanitizeDemoWork(d) {
  const isFemale = d.student_gender === "female";
  return {
    ...d,
    student_name: isFemale ? toPseudonym(d.student_name) : d.student_name,
    student_phone: isFemale ? "" : d.student_phone || "",
    student_avatar: "",
    student_gender: isFemale ? "female" : "male",
    student_specialty: d.student_specialty || inferSpecialtyFromMajor(d.student_major),
    student_avatar_style: d.student_avatar_style || (isFemale ? "hijab" : "initial"),
    student_skills: Array.isArray(d.student_skills) ? d.student_skills : []
  };
}
var memoryDemoWorks = null;
var memoryDemoOrders = null;
async function getDemoWorks() {
  return memoryDemoWorks ?? [];
}
async function saveDemoWorks(list) {
  memoryDemoWorks = list;
  await writeStorageJson(DEMO_WORKS_META_PATH, list);
}
async function getDemoOrders() {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(DEMO_ORDERS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text());
      if (Array.isArray(parsed)) {
        memoryDemoOrders = parsed;
        return parsed;
      }
    }
  } catch {
  }
  return memoryDemoOrders ?? [];
}
async function saveDemoOrders(list) {
  memoryDemoOrders = list;
  await writeStorageJson(DEMO_ORDERS_META_PATH, list);
}
var legacySyncDone = true;
async function ensureLegacyStudentsLinked() {
  legacySyncDone = true;
}
async function getAllReviews() {
  const { data, error } = await supabase.from("reviews").select("*").order("created_at", { ascending: false });
  if (!error && data) {
    return data;
  }
  if (isMissingTableError(error)) {
    const list = await readStorageJson(REVIEWS_META_PATH, []);
    return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  return [];
}
async function createReviewRecord(input) {
  const { data, error } = await supabase.from("reviews").insert(input).select("*").single();
  if (!error && data) {
    return data;
  }
  if (isMissingTableError(error)) {
    const list = await readStorageJson(REVIEWS_META_PATH, []);
    if (list.some((r) => r.order_id === input.order_id)) {
      return null;
    }
    const created = {
      ...input,
      id: crypto.randomUUID(),
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    list.unshift(created);
    const saved = await writeStorageJson(REVIEWS_META_PATH, list);
    return saved ? created : null;
  }
  return null;
}
async function deleteReviewRecord(reviewId) {
  const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
  if (!error) {
    return true;
  }
  if (isMissingTableError(error)) {
    const list = await readStorageJson(REVIEWS_META_PATH, []);
    const next = list.filter((r) => r.id !== reviewId);
    return writeStorageJson(REVIEWS_META_PATH, next);
  }
  return false;
}
function normalizePhoneDigits(phone) {
  return (phone || "").replace(/[^\d]/g, "").slice(-9);
}
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  let rawToken = "";
  if (authHeader && authHeader.startsWith("Bearer ")) {
    rawToken = authHeader.slice(7).trim();
  } else if (req.cookies?.[COOKIE_NAME]) {
    rawToken = String(req.cookies[COOKIE_NAME]);
  }
  if (!rawToken) {
    res.status(401).json({ error: "\u064A\u062C\u0628 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B \u0644\u0644\u0645\u062A\u0627\u0628\u0639\u0629." });
    return;
  }
  const payload = verifyToken(rawToken);
  if (!payload) {
    clearSessionCookie(res);
    res.status(401).json({ error: "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u062C\u0644\u0633\u0629\u060C \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B." });
    return;
  }
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && !verifyMutationOrigin(req)) {
    res.status(403).json({ error: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647." });
    return;
  }
  const { data: user, error } = await supabase.from("users").select("id, username, full_name, phone, major, role, is_banned, created_at").eq("id", payload.id).maybeSingle();
  if (error) {
    if (isMissingTableError(error)) {
      res.status(503).json({ setupRequired: true, error: "\u062C\u062F\u0627\u0648\u0644 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u063A\u064A\u0631 \u0645\u0647\u064A\u0623\u0629 \u0628\u0639\u062F.", sql: getSetupSql() });
      return;
    }
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
    return;
  }
  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
    return;
  }
  const [avatarMap, profilesMap] = await Promise.all([
    getAvatarMap(),
    getStudentProfilesMap()
  ]);
  const extra = user.role === "student" ? resolveStudentProfile(user, profilesMap) : null;
  if (user.is_banned && !extra?.commission_paused) {
    clearSessionCookie(res);
    res.status(403).json({ error: "\u062A\u0645 \u062D\u0638\u0631 \u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0646 \u0642\u0628\u0644 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0639\u0647\u062F." });
    return;
  }
  req.user = {
    ...user,
    avatar_url: extra?.gender === "female" ? "" : user.avatar_url || avatarMap[user.id] || "",
    ...extra ? extra : {}
  };
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "owner" && req.user.role !== "teacher") {
    res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0641\u0642\u0637." });
    return;
  }
  next();
}
function requireOwner(req, res, next) {
  if (!req.user || req.user.role !== "owner") {
    res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0645\u0627\u0644\u0643 \u0645\u0639\u0647\u062F GTI \u0641\u0642\u0637." });
    return;
  }
  next();
}
var upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
    // 50MB max
  }
});
var ALLOWED_EXTENSIONS = /* @__PURE__ */ new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".pdf",
  ".mp4",
  ".webm",
  ".mov",
  ".zip",
  ".rar",
  ".7z",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt"
]);
async function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.get("/api/health", async (_req, res) => {
    if (!isSupabaseReady) {
      res.status(503).json({
        ok: false,
        setupRequired: true,
        configMissing: true,
        error: "\u0644\u0645 \u064A\u062A\u0645 \u0636\u0628\u0637 \u0631\u0627\u0628\u0637 \u0648\u0645\u0641\u062A\u0627\u062D supabase.com (SUPABASE_URL \u0648 SUPABASE_ANON_KEY) \u0628\u0639\u062F."
      });
      return;
    }
    const missing = [];
    let connectionError = "";
    for (const table of ["users", "works", "orders"]) {
      const { error } = await supabase.from(table).select("id").limit(1);
      if (isMissingTableError(error)) {
        missing.push(table);
      } else if (error && !connectionError) {
        connectionError = error.message || "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A Supabase.";
      }
    }
    if (missing.length > 0) {
      res.json({
        ok: false,
        setupRequired: true,
        missing,
        sql: getSetupSql()
      });
      return;
    }
    if (connectionError) {
      res.status(503).json({
        ok: false,
        setupRequired: true,
        configMissing: true,
        error: `\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A supabase.com: ${connectionError}`
      });
      return;
    }
    res.json({ ok: true, setupRequired: false });
  });
  app.use("/api", (req, res, next) => {
    if (!isSupabaseReady && req.path !== "/health") {
      res.status(503).json({
        setupRequired: true,
        configMissing: true,
        error: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629: \u064A\u0631\u062C\u0649 \u0631\u0628\u0637 \u0627\u0644\u0645\u0648\u0642\u0639 \u0628\u062D\u0633\u0627\u0628 supabase.com \u0648\u0625\u0636\u0627\u0641\u0629 SUPABASE_URL \u0648 SUPABASE_ANON_KEY."
      });
      return;
    }
    next();
  });
  app.post("/api/auth/register", async (req, res) => {
    try {
      const {
        first_name,
        last_name,
        major,
        password,
        confirmPassword,
        role,
        gender,
        alias_name,
        specialty,
        skills,
        avatar_style,
        phone
      } = req.body ?? {};
      if (!ROLES.includes(role)) {
        res.status(400).json({ error: "\u0646\u0648\u0639 \u0627\u0644\u062D\u0633\u0627\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const cleanFirstName = typeof first_name === "string" ? first_name.trim() : "";
      const cleanLastName = typeof last_name === "string" ? last_name.trim() : "";
      const cleanMajor = typeof major === "string" ? major.trim() : "";
      const rawPassword = typeof password === "string" ? password : "";
      const rawConfirm = typeof confirmPassword === "string" ? confirmPassword : "";
      if (cleanFirstName.length < 1 || cleanFirstName.length > 40) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." });
        return;
      }
      if (cleanLastName.length < 1 || cleanLastName.length > 40) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0644\u0642\u0628 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." });
        return;
      }
      const normalizedMajor = normalizeCategoryName(cleanMajor);
      if (role === "student" && !normalizedMajor) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0642\u0633\u0645\u0643 \u0623\u0648 \u062A\u062E\u0635\u0635\u0643." });
        return;
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u062A\u0642\u0644 \u0639\u0646 6 \u0623\u062D\u0631\u0641." });
        return;
      }
      if (rawPassword !== rawConfirm) {
        res.status(400).json({ error: "\u0643\u0644\u0645\u062A\u0627 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u062A\u064A\u0646." });
        return;
      }
      const fullName = `${cleanFirstName} ${cleanLastName}`;
      const baseUsername = `${cleanFirstName}${cleanLastName}`.replace(/\s+/g, "") || "user";
      const passwordHash = hashPassword(rawPassword);
      const userMajor = role === "student" ? normalizedMajor : role === "teacher" ? "\u0647\u064A\u0626\u0629 \u0627\u0644\u062A\u062F\u0631\u064A\u0633" : "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0639\u0647\u062F";
      const cleanGender = gender === "female" ? "female" : gender === "male" ? "male" : inferGenderFromName(fullName);
      const cleanPhone = role === "student" && cleanGender === "male" && typeof phone === "string" ? phone.trim().slice(0, 25) : "";
      let created = null;
      let lastInsertError = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        const autoUsername = `${baseUsername}${crypto.randomInt(1e3, 999999)}`;
        const payloadWithLastName = {
          username: autoUsername,
          full_name: fullName,
          last_name: cleanLastName,
          phone: cleanPhone,
          major: userMajor,
          password: passwordHash,
          role,
          is_banned: false
        };
        let { data, error: insertErr } = await supabase.from("users").insert(payloadWithLastName).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
        if (insertErr && (insertErr.code === "42703" || insertErr.message?.includes("last_name"))) {
          const { last_name: _ignored, ...payloadWithoutLastName } = payloadWithLastName;
          const retryRes = await supabase.from("users").insert(payloadWithoutLastName).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
          data = retryRes.data;
          insertErr = retryRes.error;
        }
        if (!insertErr && data) {
          created = { ...data, last_name: cleanLastName };
          lastInsertError = null;
          break;
        }
        lastInsertError = insertErr;
        if (insertErr?.code === "23505") {
          continue;
        }
        break;
      }
      if (lastInsertError || !created) {
        if (isMissingTableError(lastInsertError)) {
          res.status(503).json({
            setupRequired: true,
            error: "\u064A\u062C\u0628 \u062A\u0647\u064A\u0626\u0629 \u062C\u062F\u0627\u0648\u0644 \u0648\u0635\u0644\u0627\u062D\u064A\u0627\u062A Supabase \u0623\u0648\u0644\u0627\u064B.",
            sql: getSetupSql()
          });
          return;
        }
        res.status(500).json({ error: lastInsertError?.message || "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
        return;
      }
      if (role === "student") {
        const cleanSpecialty = TALENT_SPECIALTIES.includes(specialty) ? specialty : inferSpecialtyFromMajor(userMajor);
        const rawSkills = Array.isArray(skills) ? skills : typeof skills === "string" ? skills.split(/[،,]+/) : [];
        const cleanSkills = rawSkills.map((s) => typeof s === "string" ? s.trim() : "").filter(Boolean).slice(0, 8);
        const cleanAlias = cleanGender === "female" ? typeof alias_name === "string" && alias_name.trim() ? alias_name.trim().slice(0, 40) : toPseudonym(fullName) : fullName;
        const cleanAvatarStyle = avatar_style === "initial" ? "initial" : "hijab";
        const extra = {
          gender: cleanGender,
          alias_name: cleanAlias,
          specialty: cleanSpecialty,
          skills: cleanSkills.length > 0 ? cleanSkills : defaultSkillsForMajor(userMajor, cleanSpecialty),
          avatar_style: cleanAvatarStyle,
          bio: ""
        };
        await saveStudentProfileExtra(created.id, extra);
        created = { ...created, ...extra, avatar_url: "" };
      }
      const token = signToken({
        id: created.id,
        username: created.username,
        role: created.role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1e3
      });
      setSessionCookie(res, token);
      broadcastNotification({ roles: ["owner"], type: "user_registered" });
      res.status(201).json({ user: created, token });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u062A\u0633\u062C\u064A\u0644." });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      await ensureLegacyStudentsLinked();
      const { name, first_name, last_name, full_name, password, role } = req.body ?? {};
      const cleanInputName = typeof name === "string" ? name.trim() : "";
      const cleanFirstName = typeof first_name === "string" ? first_name.trim() : "";
      const cleanLastName = typeof last_name === "string" ? last_name.trim() : "";
      const lookupName = cleanInputName || typeof full_name === "string" && full_name.trim() || `${cleanFirstName} ${cleanLastName}`.trim();
      const rawPassword = typeof password === "string" ? password : "";
      if (!lookupName || !rawPassword) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645 \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631." });
        return;
      }
      const requestedRole = role && ROLES.includes(role) ? role : null;
      const [userRes, profilesMap, avatarMap, teacherProfilesMap] = await Promise.all([
        supabase.from("users").select("id, username, full_name, phone, major, password, role, is_banned, created_at"),
        getStudentProfilesMap(),
        getAvatarMap(),
        getTeacherProfilesMap()
      ]);
      const { data: userRows, error } = userRes;
      if (error) {
        if (isMissingTableError(error)) {
          res.status(503).json({
            setupRequired: true,
            error: "\u064A\u062C\u0628 \u062A\u0647\u064A\u0626\u0629 \u062C\u062F\u0627\u0648\u0644 \u0648\u0635\u0644\u0627\u062D\u064A\u0627\u062A Supabase \u0623\u0648\u0644\u0627\u064B.",
            sql: getSetupSql()
          });
          return;
        }
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
        return;
      }
      const normalizedLookup = lookupName.toLowerCase();
      const nameMatchedRows = (userRows ?? []).filter((row) => {
        const full = (row.full_name || "").trim().toLowerCase();
        const uname = (row.username || "").trim().toLowerCase();
        const alias = (profilesMap[row.id]?.alias_name || "").trim().toLowerCase();
        return full === normalizedLookup || full.startsWith(`${normalizedLookup} `) || uname === normalizedLookup || Boolean(alias) && alias === normalizedLookup;
      });
      const validCredRows = nameMatchedRows.filter((row) => verifyPassword(rawPassword, row.password));
      const isAllowedInPortal = (row) => {
        if (!requestedRole) return true;
        if (requestedRole === "student") return row.role === "student";
        if (requestedRole === "teacher") return row.role === "teacher";
        if (requestedRole === "owner") {
          return row.role === "owner" || isLeadTeacher(row, teacherProfilesMap);
        }
        return false;
      };
      const matchedUser = validCredRows.find(isAllowedInPortal);
      if (!matchedUser) {
        if (requestedRole === "teacher") {
          if (validCredRows.length > 0) {
            res.status(403).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0644\u0623\u0633\u0627\u062A\u0630\u0629 \u0641\u0642\u0637" });
            return;
          }
          res.status(401).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0623\u0648 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628." });
          return;
        }
        if (requestedRole === "owner") {
          if (nameMatchedRows.some(isAllowedInPortal)) {
            res.status(401).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628." });
            return;
          }
          res.status(403).json({ error: "\u0644\u064A\u0633 \u0644\u062F\u064A\u0643 \u0635\u0644\u0627\u062D\u064A\u0629" });
          return;
        }
        if (requestedRole === "student") {
          if (validCredRows.length > 0) {
            res.status(403).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0644\u0637\u0644\u0627\u0628 \u0641\u0642\u0637" });
            return;
          }
        }
        res.status(401).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0623\u0648 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628." });
        return;
      }
      const extra = matchedUser.role === "student" ? resolveStudentProfile(matchedUser, profilesMap) : null;
      if (matchedUser.is_banned && !extra?.commission_paused) {
        res.status(403).json({ error: "\u062A\u0645 \u062D\u0638\u0631 \u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628 \u0648\u0644\u0627 \u064A\u0645\u0643\u0646\u0647 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644." });
        return;
      }
      const { password: _omitted, ...baseUser } = matchedUser;
      const safeUser = {
        ...baseUser,
        avatar_url: extra?.gender === "female" ? "" : avatarMap[baseUser.id] || "",
        ...matchedUser.role === "teacher" ? {
          teacher_specialty: teacherProfilesMap[matchedUser.id]?.specialty || matchedUser.major,
          is_lead_teacher: isLeadTeacher(matchedUser, teacherProfilesMap)
        } : {},
        ...extra ? extra : {}
      };
      const token = signToken({
        id: safeUser.id,
        username: safeUser.username,
        role: safeUser.role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1e3
      });
      setSessionCookie(res, token);
      res.json({ user: safeUser, token });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644." });
    }
  });
  app.post("/api/auth/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    await enforceCommissionDeadlines();
    const [profilesMap, { data: freshUser }] = await Promise.all([
      getStudentProfilesMap(),
      supabase.from("users").select("id, username, full_name, phone, major, role, is_banned, created_at").eq("id", req.user.id).maybeSingle()
    ]);
    if (freshUser && req.user.role === "student") {
      const freshExtra = resolveStudentProfile(freshUser, profilesMap);
      res.json({
        user: {
          ...req.user,
          is_banned: Boolean(freshUser.is_banned),
          ...freshExtra,
          ...freshExtra.gender === "female" ? { avatar_url: "", phone: "" } : {}
        }
      });
      return;
    }
    res.json({ user: req.user });
  });
  app.patch("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const {
        full_name,
        phone,
        major,
        avatar_url,
        gender,
        alias_name,
        specialty,
        skills,
        avatar_style,
        bio,
        wallet_jaib,
        wallet_floosak,
        wallet_onecash,
        wallet_kuraimi,
        primary_wallet
      } = req.body ?? {};
      const updates = {};
      if (typeof full_name === "string") {
        const cleanName = full_name.trim();
        if (cleanName.length < 2 || cleanName.length > 80) {
          res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0628\u064A\u0646 \u062D\u0631\u0641\u064A\u0646 \u0648 80 \u062D\u0631\u0641\u0627\u064B." });
          return;
        }
        updates.full_name = cleanName;
      }
      const nextGender = req.user.role === "student" ? gender === "female" ? "female" : gender === "male" ? "male" : req.user.gender || "male" : "male";
      if (typeof phone === "string") {
        const cleanPhone = phone.trim();
        if (cleanPhone.length > 25) {
          res.status(400).json({ error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
          return;
        }
        updates.phone = nextGender === "female" ? "" : cleanPhone;
      } else if (nextGender === "female" && req.user.phone) {
        updates.phone = "";
      }
      if (typeof major === "string" && req.user.role === "teacher") {
        const cleanMajor = normalizeCategoryName(major);
        if (!cleanMajor) {
          res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0642\u0633\u0645 \u0635\u062D\u064A\u062D." });
          return;
        }
        const teacherProfilesMap = await getTeacherProfilesMap();
        const existingScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
        if (existingScope && normalizeCategoryName(existingScope) !== cleanMajor) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0645\u0639\u064A\u0646 \u0644\u0643 \u0625\u0644\u0627 \u0645\u0646 \u0627\u0644\u0645\u0627\u0644\u0643 \u0623\u0648 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629." });
          return;
        }
        updates.major = cleanMajor;
      } else if (typeof major === "string" && req.user.role === "student") {
        const cleanMajor = normalizeCategoryName(major);
        if (cleanMajor) {
          updates.major = cleanMajor;
        }
      }
      let cleanAvatar;
      if (typeof avatar_url === "string") {
        if (nextGender === "female") {
          cleanAvatar = "";
        } else {
          const trimmed = avatar_url.trim();
          if (!isSafeHttpUrl(trimmed)) {
            res.status(400).json({ error: "\u0631\u0627\u0628\u0637 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u062E\u0635\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
            return;
          }
          cleanAvatar = trimmed;
        }
      }
      let updatedUser = req.user;
      if (Object.keys(updates).length > 0 || cleanAvatar !== void 0) {
        const payload = cleanAvatar !== void 0 ? { ...updates, avatar_url: cleanAvatar } : updates;
        let { data: updated, error } = await supabase.from("users").update(payload).eq("id", req.user.id).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
        if (error && (error.code === "42703" || error.message?.includes("avatar_url"))) {
          if (Object.keys(updates).length > 0) {
            const retryRes = await supabase.from("users").update(updates).eq("id", req.user.id).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
            updated = retryRes.data;
            error = retryRes.error;
          } else {
            updated = req.user;
            error = null;
          }
        }
        if (error || !updated) {
          res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062D\u0633\u0627\u0628." });
          return;
        }
        if (cleanAvatar !== void 0) {
          await saveAvatarToMap(req.user.id, cleanAvatar);
        }
        const avatarMap = await getAvatarMap();
        updatedUser = {
          ...updated,
          avatar_url: nextGender === "female" ? "" : cleanAvatar !== void 0 ? cleanAvatar : req.user.avatar_url || avatarMap[req.user.id] || ""
        };
      }
      if (req.user.role === "student") {
        const profilesMap = await getStudentProfilesMap();
        const existingExtra = resolveStudentProfile(updatedUser, profilesMap);
        const cleanSpecialty = TALENT_SPECIALTIES.includes(specialty) ? specialty : existingExtra.specialty;
        const cleanSkills = Array.isArray(skills) ? skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 8) : typeof skills === "string" ? skills.split(/[،,]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8) : existingExtra.skills;
        const cleanAlias = nextGender === "female" ? typeof alias_name === "string" && alias_name.trim() ? alias_name.trim().slice(0, 40) : existingExtra.alias_name || toPseudonym(updatedUser.full_name) : updatedUser.full_name;
        const sanitizeWalletNum = (val, fallback) => {
          if (typeof val !== "string") return fallback;
          return val.trim().slice(0, 30);
        };
        const nextJaib = sanitizeWalletNum(wallet_jaib, existingExtra.wallet_jaib || "");
        const nextFloosak = sanitizeWalletNum(wallet_floosak, existingExtra.wallet_floosak || "");
        const nextOnecash = sanitizeWalletNum(wallet_onecash, existingExtra.wallet_onecash || "");
        const nextKuraimi = sanitizeWalletNum(wallet_kuraimi, existingExtra.wallet_kuraimi || "");
        let nextPrimaryWallet = existingExtra.primary_wallet || "";
        if (typeof primary_wallet === "string") {
          const trimmedWallet = primary_wallet.trim();
          if (!trimmedWallet) {
            nextPrimaryWallet = "";
          } else if (WALLET_TYPES.includes(trimmedWallet)) {
            nextPrimaryWallet = trimmedWallet;
          } else {
            res.status(400).json({ error: "\u0646\u0648\u0639 \u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
            return;
          }
        }
        const nextExtra = {
          gender: nextGender,
          alias_name: cleanAlias,
          specialty: cleanSpecialty,
          skills: cleanSkills.length > 0 ? cleanSkills : existingExtra.skills,
          avatar_style: avatar_style === "initial" ? "initial" : avatar_style === "hijab" ? "hijab" : existingExtra.avatar_style,
          bio: typeof bio === "string" ? bio.trim().slice(0, 400) : existingExtra.bio,
          wallet_jaib: nextJaib,
          wallet_floosak: nextFloosak,
          wallet_onecash: nextOnecash,
          wallet_kuraimi: nextKuraimi,
          primary_wallet: nextPrimaryWallet,
          commission_paused: Boolean(existingExtra.commission_paused)
        };
        await saveStudentProfileExtra(req.user.id, nextExtra);
        updatedUser = { ...updatedUser, ...nextExtra, ...nextGender === "female" ? { avatar_url: "", phone: "" } : {} };
      }
      res.json({ user: updatedUser });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062D\u0633\u0627\u0628." });
    }
  });
  app.get("/api/public-stats", async (_req, res) => {
    try {
      const [studentsRes, ordersRes] = await Promise.all([
        supabase.from("users").select("id, username, role").eq("role", "student"),
        supabase.from("orders").select("id, status")
      ]);
      if (studentsRes.error && !isMissingTableError(studentsRes.error)) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A \u0627\u0644\u0637\u0644\u0627\u0628." });
        return;
      }
      if (ordersRes.error && !isMissingTableError(ordersRes.error)) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A \u0627\u0644\u0637\u0644\u0628\u0627\u062A." });
        return;
      }
      const realStudents = (studentsRes.data ?? []).filter((u) => {
        const uname = (u.username || "").trim().toLowerCase();
        const uid = (u.id || "").trim().toLowerCase();
        return u.role === "student" && !uname.startsWith("legacy_demo-") && !uname.startsWith("demo_") && !uid.startsWith("demo-student-");
      });
      const completedOrders = (ordersRes.data ?? []).filter((o) => isDeliveredStatus(o.status));
      res.json({
        studentsCount: realStudents.length,
        completedOrdersCount: completedOrders.length,
        privacyPercentage: 100
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629." });
    }
  });
  app.get("/api/works", async (req, res) => {
    try {
      const category = normalizeCategoryName(typeof req.query.category === "string" ? req.query.category : "");
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const sort = typeof req.query.sort === "string" ? req.query.sort.trim() : "newest";
      const [worksRes, profilesMap, workCategoriesMap] = await Promise.all([
        supabase.from("works").select("id, user_id, student_name, title, description, price, category, image_url, file_url, created_at").order("created_at", { ascending: false }),
        getStudentProfilesMap(),
        getWorkCategoriesMap()
      ]);
      const { data: works, error } = worksRes;
      if (error && !isMissingTableError(error)) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0645\u0646 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
        return;
      }
      const workList = (works ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category
      }));
      const userIds = Array.from(new Set(workList.map((w) => w.user_id).filter(Boolean)));
      const workIds = workList.map((w) => w.id);
      const userMap = /* @__PURE__ */ new Map();
      const [authorsRes, avatarMap, allReviews, ordersRes] = await Promise.all([
        userIds.length > 0 ? supabase.from("users").select("id, username, full_name, phone, major, is_banned").in("id", userIds) : Promise.resolve({ data: [] }),
        getAvatarMap(),
        getAllReviews(),
        workIds.length > 0 ? supabase.from("orders").select("work_id, status").in("work_id", workIds) : Promise.resolve({ data: [] })
      ]);
      for (const author of authorsRes.data ?? []) {
        userMap.set(author.id, {
          username: author.username || "",
          full_name: author.full_name || "",
          phone: author.phone || "",
          major: author.major || "",
          is_banned: Boolean(author.is_banned)
        });
      }
      const reviewAgg = /* @__PURE__ */ new Map();
      for (const rev of allReviews) {
        const cur = reviewAgg.get(rev.work_id) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewAgg.set(rev.work_id, cur);
      }
      const completedAgg = /* @__PURE__ */ new Map();
      for (const ord of ordersRes.data ?? []) {
        if (isDeliveredStatus(ord.status)) {
          completedAgg.set(ord.work_id, (completedAgg.get(ord.work_id) || 0) + 1);
        }
      }
      let enriched = workList.filter((w) => {
        const author = userMap.get(w.user_id);
        if (author?.is_banned) return false;
        if (author && !isRealStudentAccount({ id: w.user_id, username: author.username })) return false;
        return true;
      }).map((w) => {
        const author = userMap.get(w.user_id);
        const profile = resolveStudentProfile(
          { id: w.user_id, full_name: author?.full_name || w.student_name, major: author?.major || w.category },
          profilesMap
        );
        const isFemale = profile.gender === "female";
        const rev = reviewAgg.get(w.id);
        const reviewsCount = rev ? rev.count : 0;
        const avgRating = rev && rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0;
        return {
          ...w,
          student_name: isFemale ? profile.alias_name : author?.full_name || w.student_name,
          student_phone: isFemale ? "" : author?.phone || "",
          student_major: author?.major || w.category,
          student_avatar: isFemale ? "" : avatarMap[w.user_id] || "",
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          completed_orders_count: completedAgg.get(w.id) || 0,
          is_demo: false
        };
      });
      if (category) {
        enriched = enriched.filter((w) => doesWorkMatchCategoryFilter(w, category));
      }
      if (search) {
        const lower = search.toLowerCase();
        enriched = enriched.filter(
          (w) => w.title.toLowerCase().includes(lower) || w.description.toLowerCase().includes(lower) || w.student_name.toLowerCase().includes(lower) || w.category.toLowerCase().includes(lower) || (w.student_specialty || "").toLowerCase().includes(lower) || (w.student_major || "").toLowerCase().includes(lower)
        );
      }
      if (sort === "cheapest") {
        enriched.sort((a, b) => Number(a.price) - Number(b.price));
      } else if (sort === "expensive") {
        enriched.sort((a, b) => Number(b.price) - Number(a.price));
      } else if (sort === "top_rated") {
        enriched.sort(
          (a, b) => (b.avg_rating || 0) - (a.avg_rating || 0) || (b.reviews_count || 0) - (a.reviews_count || 0) || (b.completed_orders_count || 0) - (a.completed_orders_count || 0)
        );
      }
      res.json({ works: enriched });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062C\u0644\u0628 \u0627\u0644\u0623\u0639\u0645\u0627\u0644." });
    }
  });
  app.get("/api/works/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (id.startsWith("demo-work-")) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u062A\u0645 \u062D\u0630\u0641\u0647." });
        return;
      }
      const { data: work, error } = await supabase.from("works").select("id, user_id, student_name, title, description, price, category, image_url, file_url, created_at").eq("id", id).maybeSingle();
      if (error) {
        if (isMissingTableError(error)) {
          res.status(503).json({ setupRequired: true, error: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u063A\u064A\u0631 \u0645\u0647\u064A\u0623\u0629." });
          return;
        }
        res.status(400).json({ error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      if (!work) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u062A\u0645 \u062D\u0630\u0641\u0647." });
        return;
      }
      const [authorRes, avatarMap, allReviews, ordersRes, profilesMap, workCategoriesMap] = await Promise.all([
        supabase.from("users").select("full_name, phone, major, is_banned").eq("id", work.user_id).maybeSingle(),
        getAvatarMap(),
        getAllReviews(),
        supabase.from("orders").select("id, status").eq("work_id", work.id),
        getStudentProfilesMap(),
        getWorkCategoriesMap()
      ]);
      const author = authorRes.data;
      if (author?.is_banned) {
        res.status(404).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u0627\u064B." });
        return;
      }
      const resolvedCategory = workCategoriesMap[work.id] || work.category;
      const profile = resolveStudentProfile(
        { id: work.user_id, full_name: author?.full_name || work.student_name, major: author?.major || resolvedCategory },
        profilesMap
      );
      const isFemale = profile.gender === "female";
      const workReviews = allReviews.filter((r) => r.work_id === work.id);
      const reviewsCount = workReviews.length;
      const avgRating = reviewsCount > 0 ? Number((workReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviewsCount).toFixed(1)) : 0;
      const completedOrdersCount = (ordersRes.data ?? []).filter((o) => isDeliveredStatus(o.status)).length;
      res.json({
        work: {
          ...work,
          category: resolvedCategory,
          student_name: isFemale ? profile.alias_name : author?.full_name || work.student_name,
          student_phone: isFemale ? "" : author?.phone || "",
          student_major: author?.major || resolvedCategory,
          student_avatar: isFemale ? "" : avatarMap[work.user_id] || "",
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          completed_orders_count: completedOrdersCount
        },
        reviews: workReviews
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0639\u0645\u0644." });
    }
  });
  app.post("/api/works", requireAuth, async (req, res) => {
    try {
      if (req.user.role !== "student") {
        res.status(403).json({ error: "\u0646\u0634\u0631 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0645\u062A\u0627\u062D \u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0637\u0644\u0627\u0628 \u0641\u0642\u0637." });
        return;
      }
      if (req.user.commission_paused) {
        res.status(403).json({
          error: "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u062F\u0641\u0639\u060C \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u2014 \u062D\u0633\u0627\u0628\u0643 \u0645\u0648\u0642\u0648\u0641 \u0645\u0624\u0642\u062A\u0627\u064B \u062D\u062A\u0649 \u0633\u062F\u0627\u062F \u0646\u0633\u0628\u0629 \u0627\u0644\u0645\u0648\u0642\u0639 (10%) \u0648\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644."
        });
        return;
      }
      const { title, description, price, image_url, file_url, category } = req.body ?? {};
      const requestedCategory = typeof category === "string" ? normalizeCategoryName(category) : "";
      const studentFallbackCategory = normalizeCategoryName(req.user.major || "") || normalizeCategoryName(req.user.specialty || "") || CATEGORIES[0];
      const finalCategory = requestedCategory || studentFallbackCategory;
      const cleanTitle = typeof title === "string" ? title.trim() : "";
      const cleanDesc = typeof description === "string" ? description.trim() : "";
      const numericPrice = Number(price);
      const cleanImageUrl = typeof image_url === "string" ? image_url.trim() : "";
      const cleanFileUrl = typeof file_url === "string" ? file_url.trim() : "";
      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0628\u064A\u0646 3 \u0648 120 \u062D\u0631\u0641\u0627\u064B." });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3e3) {
        res.status(400).json({ error: "\u0648\u0635\u0641 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u064A\u0642\u0644 \u0639\u0646 10 \u0623\u062D\u0631\u0641." });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0633\u0639\u0631 \u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0631\u064A\u0627\u0644 \u0627\u0644\u064A\u0645\u0646\u064A." });
        return;
      }
      if (!isSafeHttpUrl(cleanImageUrl) || !isSafeHttpUrl(cleanFileUrl)) {
        res.status(400).json({ error: "\u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
        return;
      }
      const isFemale = req.user.gender === "female";
      const displayAuthorName = isFemale ? req.user.alias_name || toPseudonym(req.user.full_name) : req.user.full_name;
      const { data: inserted, error } = await insertWorkRecord({
        user_id: req.user.id,
        student_name: displayAuthorName,
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice,
        category: finalCategory,
        image_url: cleanImageUrl,
        file_url: cleanFileUrl
      });
      if (error || !inserted) {
        res.status(500).json({ error: error?.message || "\u062A\u0639\u0630\u0631 \u0646\u0634\u0631 \u0627\u0644\u0639\u0645\u0644 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
        return;
      }
      res.status(201).json({
        work: {
          ...inserted,
          category: finalCategory,
          student_name: displayAuthorName,
          student_phone: isFemale ? "" : req.user.phone || "",
          student_avatar: isFemale ? "" : req.user.avatar_url || "",
          student_gender: req.user.gender || (isFemale ? "female" : "male"),
          student_specialty: req.user.specialty,
          student_avatar_style: req.user.avatar_style
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0646\u0634\u0631 \u0627\u0644\u0639\u0645\u0644." });
    }
  });
  app.patch("/api/works/:id", requireAuth, async (req, res) => {
    try {
      if (req.user.commission_paused) {
        res.status(403).json({
          error: "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u062F\u0641\u0639\u060C \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u2014 \u062D\u0633\u0627\u0628\u0643 \u0645\u0648\u0642\u0648\u0641 \u0645\u0624\u0642\u062A\u0627\u064B \u062D\u062A\u0649 \u0633\u062F\u0627\u062F \u0646\u0633\u0628\u0629 \u0627\u0644\u0645\u0648\u0642\u0639 (10%) \u0648\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0625\u062F\u0627\u0631\u0629."
        });
        return;
      }
      const { id } = req.params;
      const { title, description, price, image_url, file_url, category } = req.body ?? {};
      const cleanTitle = typeof title === "string" ? title.trim() : "";
      const cleanDesc = typeof description === "string" ? description.trim() : "";
      const numericPrice = Number(price);
      const cleanImageUrl = typeof image_url === "string" ? image_url.trim() : "";
      const cleanFileUrl = typeof file_url === "string" ? file_url.trim() : "";
      const cleanCategory = typeof category === "string" ? normalizeCategoryName(category) : "";
      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0628\u064A\u0646 3 \u0648 120 \u062D\u0631\u0641\u0627\u064B." });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3e3) {
        res.status(400).json({ error: "\u0648\u0635\u0641 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u064A\u0642\u0644 \u0639\u0646 10 \u0623\u062D\u0631\u0641." });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0633\u0639\u0631 \u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0631\u064A\u0627\u0644 \u0627\u0644\u064A\u0645\u0646\u064A." });
        return;
      }
      if (!isSafeHttpUrl(cleanImageUrl) || !isSafeHttpUrl(cleanFileUrl)) {
        res.status(400).json({ error: "\u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
        return;
      }
      if (id.startsWith("demo-work-")) {
        const current = await getDemoWorks();
        const idx = current.findIndex((w) => w.id === id);
        if (idx === -1) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        if (current[idx].user_id !== req.user.id) {
          res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644." });
          return;
        }
        current[idx] = {
          ...current[idx],
          title: cleanTitle,
          description: cleanDesc,
          price: numericPrice,
          ...cleanCategory ? { category: cleanCategory } : {},
          image_url: cleanImageUrl || current[idx].image_url,
          file_url: cleanFileUrl
        };
        await saveDemoWorks(current);
        res.json({ work: sanitizeDemoWork(current[idx]) });
        return;
      }
      const { data: existing, error: findErr } = await supabase.from("works").select("id, user_id, category").eq("id", id).maybeSingle();
      if (findErr || !existing) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (existing.user_id !== req.user.id) {
        res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644." });
        return;
      }
      const updateFields = {
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice,
        image_url: cleanImageUrl,
        file_url: cleanFileUrl
      };
      if (cleanCategory) {
        updateFields.category = cleanCategory;
      }
      const { data: updated, error: updateErr } = await updateWorkRecord(id, updateFields);
      if (updateErr || !updated) {
        res.status(500).json({ error: updateErr?.message || "\u062A\u0639\u0630\u0631 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0645\u0644." });
        return;
      }
      const workCategoriesMap = await getWorkCategoriesMap();
      res.json({
        work: {
          ...updated,
          category: cleanCategory || workCategoriesMap[id] || updated.category
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0645\u0644." });
    }
  });
  app.delete("/api/works/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === "owner" || req.user.role === "teacher";
      if (id.startsWith("demo-work-")) {
        const current = await getDemoWorks();
        const found = current.find((w) => w.id === id);
        if (!found) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        if (found.user_id !== req.user.id && !isAdmin) {
          res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0630\u0641 \u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644." });
          return;
        }
        await saveDemoWorks(current.filter((w) => w.id !== id));
        res.json({ ok: true });
        return;
      }
      const { data: existing, error: findErr } = await supabase.from("works").select("id, user_id").eq("id", id).maybeSingle();
      if (findErr || !existing) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (existing.user_id !== req.user.id && !isAdmin) {
        res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0630\u0641 \u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644." });
        return;
      }
      const { error: delErr } = await supabase.from("works").delete().eq("id", id);
      if (delErr) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0639\u0645\u0644." });
        return;
      }
      await removeWorkCategoryExact(id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0639\u0645\u0644." });
    }
  });
  app.post("/api/upload", requireAuth, upload.single("file"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u062E\u062A\u064A\u0627\u0631 \u0623\u064A \u0645\u0644\u0641 \u0644\u0644\u0631\u0641\u0639." });
        return;
      }
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: "\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629. \u0627\u0644\u0635\u064A\u063A \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629: \u0635\u0648\u0631\u060C PDF\u060C \u0641\u064A\u062F\u064A\u0648\u060C ZIP/RAR\u060C \u0645\u0633\u062A\u0646\u062F\u0627\u062A."
        });
        return;
      }
      const safeUuid = crypto.randomBytes(6).toString("hex");
      const asciiBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "file";
      const storagePath = `${req.user.id}/${Date.now()}-${safeUuid}-${asciiBase}${ext}`;
      const { error: uploadError } = await supabase.storage.from("gti-files").upload(storagePath, file.buffer, {
        contentType: file.mimetype || "application/octet-stream",
        upsert: false
      });
      if (uploadError) {
        res.status(500).json({
          error: `\u062A\u0639\u0630\u0631 \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641 \u0625\u0644\u0649 \u0645\u0633\u0627\u062D\u0629 gti-files: ${uploadError.message}`
        });
        return;
      }
      const { data: publicUrlData } = supabase.storage.from("gti-files").getPublicUrl(storagePath);
      res.status(201).json({
        url: publicUrlData.publicUrl,
        path: storagePath,
        name: file.originalname,
        size: file.size,
        mimeType: file.mimetype
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641." });
    }
  });
  app.get("/api/my-files", requireAuth, async (req, res) => {
    try {
      const folder = req.user.id;
      const { data, error } = await supabase.storage.from("gti-files").list(folder, {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" }
      });
      if (error) {
        res.status(500).json({ error: `\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0645\u0646 gti-files: ${error.message}` });
        return;
      }
      const files = (data ?? []).filter((item) => item.name && item.name !== ".emptyFolderPlaceholder").map((item) => {
        const fullPath = `${folder}/${item.name}`;
        const { data: urlData } = supabase.storage.from("gti-files").getPublicUrl(fullPath);
        return {
          name: item.name,
          path: fullPath,
          url: urlData.publicUrl,
          size: item.metadata?.size ?? 0,
          mimeType: item.metadata?.mimetype ?? "",
          created_at: item.created_at ?? ""
        };
      });
      res.json({ files });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062C\u0644\u0628 \u0645\u0644\u0641\u0627\u062A\u0643." });
    }
  });
  app.delete("/api/my-files", requireAuth, async (req, res) => {
    try {
      const filePath = typeof req.body?.path === "string" ? req.body.path.trim() : "";
      const expectedPrefix = `${req.user.id}/`;
      if (!filePath || !filePath.startsWith(expectedPrefix) || filePath.includes("..")) {
        res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0630\u0641 \u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641." });
        return;
      }
      const { data: urlData } = supabase.storage.from("gti-files").getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;
      const { error } = await supabase.storage.from("gti-files").remove([filePath]);
      if (error) {
        res.status(500).json({ error: `\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0645\u0644\u0641: ${error.message}` });
        return;
      }
      await supabase.from("works").update({ file_url: "" }).eq("user_id", req.user.id).eq("file_url", publicUrl);
      await supabase.from("works").update({ image_url: "" }).eq("user_id", req.user.id).eq("image_url", publicUrl);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0645\u0644\u0641." });
    }
  });
  app.get("/api/my-works", requireAuth, async (req, res) => {
    try {
      await ensureLegacyStudentsLinked();
      const [worksRes, demoWorksRaw, demoOrders, workCategoriesMap] = await Promise.all([
        supabase.from("works").select("*").eq("user_id", req.user.id).order("created_at", { ascending: false }),
        getDemoWorks(),
        getDemoOrders(),
        getWorkCategoriesMap()
      ]);
      if (worksRes.error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0623\u0639\u0645\u0627\u0644\u0643." });
        return;
      }
      const realWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
        is_demo: false
      }));
      const linkedDemoWorks = demoWorksRaw.filter((d) => d.user_id === req.user.id).map(sanitizeDemoWork);
      const myWorks = [...realWorks, ...linkedDemoWorks];
      const realWorkIds = realWorks.map((w) => w.id);
      const demoWorkIds = linkedDemoWorks.map((w) => w.id);
      const allWorkIds = myWorks.map((w) => w.id);
      const [allReviews, ordersRes] = await Promise.all([
        getAllReviews(),
        realWorkIds.length > 0 ? supabase.from("orders").select("id, work_id, status").in("work_id", realWorkIds) : Promise.resolve({ data: [] })
      ]);
      const myReviews = allReviews.filter((r) => r.student_id === req.user.id || allWorkIds.includes(r.work_id));
      const baseDemoRevCount = linkedDemoWorks.reduce((acc, d) => acc + (d.reviews_count || 0), 0);
      const baseDemoRevSum = linkedDemoWorks.reduce((acc, d) => acc + (d.avg_rating || 0) * (d.reviews_count || 0), 0);
      const reviewsCount = myReviews.length + baseDemoRevCount;
      const totalRevSum = myReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) + baseDemoRevSum;
      const avgRating = reviewsCount > 0 ? Number((totalRevSum / reviewsCount).toFixed(1)) : 0;
      const realOrdersList = ordersRes.data ?? [];
      const matchingDemoOrders = demoOrders.filter((o) => demoWorkIds.includes(o.work_id));
      const baseDemoCompleted = linkedDemoWorks.reduce((acc, d) => acc + (d.completed_orders_count || 0), 0);
      const completedOrdersCount = realOrdersList.filter((o) => isDeliveredStatus(o.status)).length + matchingDemoOrders.filter((o) => isDeliveredStatus(o.status)).length + baseDemoCompleted;
      res.json({
        works: myWorks,
        stats: {
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: myWorks.length,
          orders_count: realOrdersList.length + matchingDemoOrders.length,
          completed_orders_count: completedOrdersCount
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062C\u0644\u0628 \u0623\u0639\u0645\u0627\u0644\u0643." });
    }
  });
  app.get("/api/my-orders", requireAuth, async (req, res) => {
    try {
      await ensureLegacyStudentsLinked();
      const [worksRes, demoWorksRaw, demoOrders] = await Promise.all([
        supabase.from("works").select("id").eq("user_id", req.user.id),
        getDemoWorks(),
        getDemoOrders()
      ]);
      if (worksRes.error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0637\u0644\u0628\u0627\u062A." });
        return;
      }
      const realWorkIds = (worksRes.data ?? []).map((w) => w.id);
      const demoWorkIds = demoWorksRaw.filter((d) => d.user_id === req.user.id).map((d) => d.id);
      const [ordersRes, allReviews] = await Promise.all([
        realWorkIds.length > 0 ? supabase.from("orders").select("*").in("work_id", realWorkIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
        getAllReviews()
      ]);
      if (ordersRes.error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0648\u0627\u0631\u062F\u0629." });
        return;
      }
      const reviewedOrderIds = new Set(allReviews.map((r) => r.order_id));
      const realNormalized = (ordersRes.data ?? []).map((row) => ({
        ...normalizeOrderRow(row),
        has_review: reviewedOrderIds.has(row.id)
      }));
      const demoNormalized = demoOrders.filter((o) => demoWorkIds.includes(o.work_id)).map((row) => ({
        ...normalizeOrderRow(row),
        has_review: reviewedOrderIds.has(row.id)
      }));
      const combined = [...realNormalized, ...demoNormalized].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      res.json({ orders: combined });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062C\u0644\u0628 \u0627\u0644\u0637\u0644\u0628\u0627\u062A." });
    }
  });
  app.patch("/api/my-orders/:id/status", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const status = typeof req.body?.status === "string" ? req.body.status.trim() : "";
      if (!ORDER_STATUSES.includes(status)) {
        res.status(400).json({ error: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
        return;
      }
      const isAdmin = req.user.role === "owner" || req.user.role === "teacher";
      if (id.startsWith("demo-order-")) {
        const [demoOrders, demoWorks] = await Promise.all([getDemoOrders(), getDemoWorks()]);
        const targetIdx = demoOrders.findIndex((o) => o.id === id);
        if (targetIdx === -1) {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const linkedWork = demoWorks.find((w) => w.id === demoOrders[targetIdx].work_id);
        if (!isAdmin && linkedWork?.user_id !== req.user.id) {
          res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628." });
          return;
        }
        demoOrders[targetIdx] = { ...demoOrders[targetIdx], status };
        await saveDemoOrders(demoOrders);
        if ((status === "\u0642\u064A\u062F \u0627\u0644\u062A\u0646\u0641\u064A\u0630" || isDeliveredStatus(status)) && linkedWork?.user_id) {
          const profilesMap = await getStudentProfilesMap();
          const { data: stUser } = await supabase.from("users").select("id, full_name, major").eq("id", linkedWork.user_id).maybeSingle();
          const stProfile = stUser ? resolveStudentProfile(stUser, profilesMap) : { gender: linkedWork.student_gender || "male", alias_name: linkedWork.student_name };
          await createCommissionIfEligible({
            studentId: linkedWork.user_id,
            studentName: stProfile.gender === "female" ? stProfile.alias_name : stUser?.full_name || linkedWork.student_name,
            studentGender: stProfile.gender,
            sourceType: "order",
            sourceId: id,
            requestTitle: `\u0637\u0644\u0628 \u062E\u062F\u0645\u0629: ${linkedWork.title}`,
            rawAmount: linkedWork.price
          });
        }
        broadcastNotification({
          userIds: linkedWork?.user_id ? [linkedWork.user_id] : [],
          roles: ["owner", "teacher"],
          type: "order_status"
        });
        res.json({ order: normalizeOrderRow(demoOrders[targetIdx]) });
        return;
      }
      const { data: order } = await supabase.from("orders").select("id, work_id").eq("id", id).maybeSingle();
      if (!order) {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const { data: work } = await supabase.from("works").select("user_id, title, price, student_name").eq("id", order.work_id).maybeSingle();
      if (!isAdmin && work?.user_id !== req.user.id) {
        res.status(403).json({ error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628." });
        return;
      }
      const { data: updated, error } = await supabase.from("orders").update({ status }).eq("id", id).select("*").single();
      if (error || !updated) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628." });
        return;
      }
      if ((status === "\u0642\u064A\u062F \u0627\u0644\u062A\u0646\u0641\u064A\u0630" || isDeliveredStatus(status)) && work?.user_id) {
        const [{ data: stUser }, profilesMap] = await Promise.all([
          supabase.from("users").select("id, full_name, major").eq("id", work.user_id).maybeSingle(),
          getStudentProfilesMap()
        ]);
        const stProfile = resolveStudentProfile(
          { id: work.user_id, full_name: stUser?.full_name || work.student_name || "", major: stUser?.major || "" },
          profilesMap
        );
        await createCommissionIfEligible({
          studentId: work.user_id,
          studentName: stProfile.gender === "female" ? stProfile.alias_name : stUser?.full_name || work.student_name || "\u0637\u0627\u0644\u0628",
          studentGender: stProfile.gender,
          sourceType: "order",
          sourceId: updated.id,
          requestTitle: `\u0637\u0644\u0628 \u062E\u062F\u0645\u0629: ${work.title}`,
          rawAmount: work.price
        });
      }
      broadcastNotification({
        userIds: work?.user_id ? [work.user_id] : [],
        roles: ["owner", "teacher"],
        type: "order_status"
      });
      res.json({ order: normalizeOrderRow(updated) });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.post("/api/orders", async (req, res) => {
    try {
      const { work_id, buyer_name, buyer_phone, buyer_address, message } = req.body ?? {};
      const cleanWorkId = typeof work_id === "string" ? work_id.trim() : "";
      const cleanBuyerName = typeof buyer_name === "string" ? buyer_name.trim() : "";
      const cleanBuyerPhone = typeof buyer_phone === "string" ? buyer_phone.trim() : "";
      const cleanBuyerAddress = typeof buyer_address === "string" ? buyer_address.trim() : "";
      const cleanMessage = typeof message === "string" ? message.trim() : "";
      if (!cleanWorkId) {
        res.status(400).json({ error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0639\u0645\u0644 \u0645\u0637\u0644\u0648\u0628." });
        return;
      }
      if (cleanBuyerName.length < 2 || cleanBuyerName.length > 80) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u0632\u0628\u0648\u0646 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." });
        return;
      }
      if (cleanBuyerPhone.length < 7 || cleanBuyerPhone.length > 20) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0648\u0627\u062A\u0633\u0627\u0628 \u0635\u062D\u064A\u062D \u0644\u0644\u062A\u0648\u0627\u0635\u0644." });
        return;
      }
      if (cleanBuyerAddress.length < 3 || cleanBuyerAddress.length > 200) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0639\u0646\u0648\u0627\u0646\u0643 \u0641\u064A \u0635\u0646\u0639\u0627\u0621 \u0628\u0634\u0643\u0644 \u0648\u0627\u0636\u062D." });
        return;
      }
      if (cleanWorkId.startsWith("demo-work-")) {
        const demoWorks = await getDemoWorks();
        const demoWork = demoWorks.find((d) => d.id === cleanWorkId);
        if (!demoWork) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const demoOrders = await getDemoOrders();
        const newDemoOrder = {
          id: `demo-order-${crypto.randomUUID()}`,
          work_id: demoWork.id,
          work_title: demoWork.title,
          buyer_name: cleanBuyerName,
          buyer_phone: cleanBuyerPhone,
          buyer_address: cleanBuyerAddress,
          message: cleanMessage,
          status: "\u062C\u062F\u064A\u062F",
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        demoOrders.unshift(newDemoOrder);
        await saveDemoOrders(demoOrders);
        const safeDemo = sanitizeDemoWork(demoWork);
        let liveName = safeDemo.student_name;
        let livePhone = safeDemo.student_phone;
        if (!safeDemo.user_id.startsWith("demo-student-")) {
          const [{ data: studentRow }, profilesMap2] = await Promise.all([
            supabase.from("users").select("phone, full_name, major").eq("id", safeDemo.user_id).maybeSingle(),
            getStudentProfilesMap()
          ]);
          if (studentRow) {
            const prof = resolveStudentProfile(
              { id: safeDemo.user_id, full_name: studentRow.full_name, major: studentRow.major },
              profilesMap2
            );
            const isFemale2 = prof.gender === "female";
            liveName = isFemale2 ? prof.alias_name : studentRow.full_name;
            livePhone = isFemale2 ? "" : studentRow.phone || safeDemo.student_phone;
          }
        }
        broadcastNotification({
          userIds: demoWork.user_id ? [demoWork.user_id] : [],
          roles: ["owner", "teacher"],
          type: "new_order"
        });
        res.status(201).json({
          order: {
            ...newDemoOrder,
            student_id: demoWork.user_id,
            student_name: liveName,
            student_phone: livePhone,
            has_review: false
          }
        });
        return;
      }
      const { data: work, error: workErr } = await supabase.from("works").select("id, title, user_id, student_name").eq("id", cleanWorkId).maybeSingle();
      if (workErr || !work) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const baseInsert = {
        work_id: work.id,
        work_title: work.title,
        buyer_name: cleanBuyerName,
        buyer_phone: cleanBuyerPhone,
        buyer_address: cleanBuyerAddress,
        message: cleanMessage,
        status: "\u062C\u062F\u064A\u062F"
      };
      let { data: order, error: insertErr } = await supabase.from("orders").insert(baseInsert).select("*").single();
      if (insertErr && (insertErr.code === "42703" || insertErr.message?.includes("buyer_address"))) {
        const retryRes = await supabase.from("orders").insert({
          work_id: work.id,
          work_title: work.title,
          buyer_name: cleanBuyerName,
          buyer_phone: cleanBuyerPhone,
          message: packAddressIntoMessage(cleanBuyerAddress, cleanMessage),
          status: "\u062C\u062F\u064A\u062F"
        }).select("*").single();
        order = retryRes.data;
        insertErr = retryRes.error;
      }
      if (insertErr || !order) {
        res.status(500).json({ error: insertErr?.message || "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0637\u0644\u0628 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
        return;
      }
      const [{ data: studentUser }, profilesMap] = await Promise.all([
        supabase.from("users").select("phone, full_name, major").eq("id", work.user_id).maybeSingle(),
        getStudentProfilesMap()
      ]);
      const profile = resolveStudentProfile(
        { id: work.user_id, full_name: studentUser?.full_name || work.student_name, major: studentUser?.major || "" },
        profilesMap
      );
      const isFemale = profile.gender === "female";
      broadcastNotification({
        userIds: work.user_id ? [work.user_id] : [],
        roles: ["owner", "teacher"],
        type: "new_order"
      });
      res.status(201).json({
        order: {
          ...normalizeOrderRow(order),
          student_id: work.user_id,
          student_name: isFemale ? profile.alias_name : studentUser?.full_name || work.student_name,
          student_phone: isFemale ? "" : studentUser?.phone || "",
          has_review: false
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.get("/api/orders/lookup-delivered", async (req, res) => {
    try {
      const workId = typeof req.query.work_id === "string" ? req.query.work_id.trim() : "";
      const phone = typeof req.query.phone === "string" ? req.query.phone.trim() : "";
      const phoneDigits = normalizePhoneDigits(phone);
      if (!workId || phoneDigits.length < 7) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0627\u0644\u0648\u0627\u062A\u0633\u0627\u0628 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628 \u0644\u0644\u062A\u062D\u0642\u0642." });
        return;
      }
      const [ordersRes, allReviews, demoOrders] = await Promise.all([
        workId.startsWith("demo-work-") ? Promise.resolve({ data: [] }) : supabase.from("orders").select("*").eq("work_id", workId).order("created_at", { ascending: false }),
        getAllReviews(),
        getDemoOrders()
      ]);
      const reviewedIds = new Set(allReviews.map((r) => r.order_id));
      const candidateOrders = workId.startsWith("demo-work-") ? demoOrders.filter((o) => o.work_id === workId) : ordersRes.data ?? [];
      const matched = candidateOrders.find(
        (o) => isDeliveredStatus(o.status) && normalizePhoneDigits(o.buyer_phone) === phoneDigits && !reviewedIds.has(o.id)
      );
      if (!matched) {
        res.status(404).json({
          error: '\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0637\u0644\u0628 \u0628\u062D\u0627\u0644\u0629 "\u062A\u0645 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" \u0644\u0647\u0630\u0627 \u0627\u0644\u0631\u0642\u0645\u060C \u0623\u0648 \u062A\u0645 \u062A\u0642\u064A\u064A\u0645\u0647 \u0645\u0633\u0628\u0642\u0627\u064B.'
        });
        return;
      }
      res.json({ order: normalizeOrderRow(matched) });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.get("/api/orders/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (id.startsWith("demo-order-")) {
        const [demoOrders, demoWorks, allReviews2] = await Promise.all([
          getDemoOrders(),
          getDemoWorks(),
          getAllReviews()
        ]);
        const demoOrder = demoOrders.find((o) => o.id === id);
        if (!demoOrder) {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const rawWork = demoWorks.find((w) => w.id === demoOrder.work_id) || null;
        const demoWork = rawWork ? sanitizeDemoWork(rawWork) : null;
        let liveName = demoWork?.student_name || "";
        let livePhone = demoWork?.student_phone || "";
        if (demoWork && !demoWork.user_id.startsWith("demo-student-")) {
          const [{ data: studentRow }, profilesMap2] = await Promise.all([
            supabase.from("users").select("phone, full_name, major").eq("id", demoWork.user_id).maybeSingle(),
            getStudentProfilesMap()
          ]);
          if (studentRow) {
            const prof = resolveStudentProfile(
              { id: demoWork.user_id, full_name: studentRow.full_name, major: studentRow.major },
              profilesMap2
            );
            const isFemale = prof.gender === "female";
            liveName = isFemale ? prof.alias_name : studentRow.full_name;
            livePhone = isFemale ? "" : studentRow.phone || demoWork.student_phone;
          }
        }
        const existingReview2 = allReviews2.find((r) => r.order_id === demoOrder.id) || null;
        res.json({
          order: {
            ...demoOrder,
            student_id: demoWork?.user_id || "",
            student_name: liveName,
            student_phone: livePhone,
            has_review: Boolean(existingReview2)
          },
          work: demoWork,
          review: existingReview2
        });
        return;
      }
      const { data: order, error } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
      if (error || !order) {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const [workRes, allReviews, profilesMap] = await Promise.all([
        supabase.from("works").select("id, user_id, student_name, title, price, category").eq("id", order.work_id).maybeSingle(),
        getAllReviews(),
        getStudentProfilesMap()
      ]);
      let studentPhone = "";
      let studentName = workRes.data?.student_name || "";
      let primaryWalletLabel = "";
      let primaryWalletNumber = "";
      const studentId = workRes.data?.user_id || "";
      if (studentId) {
        const { data: studentRow } = await supabase.from("users").select("phone, full_name, major").eq("id", studentId).maybeSingle();
        const profile = resolveStudentProfile(
          { id: studentId, full_name: studentRow?.full_name || studentName, major: studentRow?.major || "" },
          profilesMap
        );
        const isFemale = profile.gender === "female";
        studentPhone = isFemale ? "" : studentRow?.phone || "";
        studentName = isFemale ? profile.alias_name : studentRow?.full_name || studentName;
        const walletPublic = getPrimaryWalletPublicInfo(profile);
        primaryWalletLabel = walletPublic.primary_wallet_label;
        primaryWalletNumber = walletPublic.primary_wallet_number;
      }
      const existingReview = allReviews.find((r) => r.order_id === order.id) || null;
      res.json({
        order: {
          ...normalizeOrderRow(order),
          student_id: studentId,
          student_name: studentName,
          student_phone: studentPhone,
          primary_wallet_label: primaryWalletLabel,
          primary_wallet_number: primaryWalletNumber,
          has_review: Boolean(existingReview)
        },
        work: workRes.data || null,
        review: existingReview
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.post("/api/reviews", async (req, res) => {
    try {
      const { order_id, work_id, rating, comment } = req.body ?? {};
      const cleanOrderId = typeof order_id === "string" ? order_id.trim() : "";
      const cleanWorkId = typeof work_id === "string" ? work_id.trim() : "";
      const numericRating = Math.round(Number(rating));
      const cleanComment = typeof comment === "string" ? comment.trim() : "";
      if (!cleanOrderId || !cleanWorkId) {
        res.status(400).json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629." });
        return;
      }
      if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u062A\u0642\u064A\u064A\u0645 \u0645\u0646 1 \u0625\u0644\u0649 5 \u0646\u062C\u0648\u0645." });
        return;
      }
      if (cleanComment.length > 1e3) {
        res.status(400).json({ error: "\u0627\u0644\u062A\u0639\u0644\u064A\u0642 \u0637\u0648\u064A\u0644 \u062C\u062F\u0627\u064B." });
        return;
      }
      let targetOrder = null;
      let studentId = "";
      if (cleanOrderId.startsWith("demo-order-")) {
        const [demoOrders, demoWorks] = await Promise.all([getDemoOrders(), getDemoWorks()]);
        targetOrder = demoOrders.find((o) => o.id === cleanOrderId && o.work_id === cleanWorkId) || null;
        studentId = demoWorks.find((w) => w.id === cleanWorkId)?.user_id || "";
      } else {
        const { data: order, error: orderErr } = await supabase.from("orders").select("*").eq("id", cleanOrderId).maybeSingle();
        if (!orderErr && order && order.work_id === cleanWorkId) {
          targetOrder = order;
          const { data: work } = await supabase.from("works").select("user_id").eq("id", cleanWorkId).maybeSingle();
          studentId = work?.user_id || "";
        }
      }
      if (!targetOrder) {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0644\u0647\u0630\u0627 \u0627\u0644\u0639\u0645\u0644." });
        return;
      }
      if (!isDeliveredStatus(targetOrder.status)) {
        res.status(400).json({ error: '\u064A\u0645\u0643\u0646 \u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0641\u0642\u0637 \u0628\u0639\u062F \u0623\u0646 \u062A\u0635\u0628\u062D \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 "\u062A\u0645 \u0627\u0644\u062A\u0633\u0644\u064A\u0645".' });
        return;
      }
      const existingReviews = await getAllReviews();
      if (existingReviews.some((r) => r.order_id === cleanOrderId)) {
        res.status(409).json({ error: "\u062A\u0645 \u062A\u0642\u064A\u064A\u0645 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u0645\u0633\u0628\u0642\u0627\u064B." });
        return;
      }
      const created = await createReviewRecord({
        work_id: cleanWorkId,
        order_id: cleanOrderId,
        student_id: studentId,
        reviewer_name: targetOrder.buyer_name,
        rating: numericRating,
        comment: cleanComment
      });
      if (!created) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u060C \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649." });
        return;
      }
      res.status(201).json({ review: created });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062A\u0642\u064A\u064A\u0645." });
    }
  });
  app.get("/api/talents", async (req, res) => {
    try {
      const specialty = typeof req.query.specialty === "string" ? req.query.specialty.trim() : "";
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const [studentsRes, worksRes, ordersRes, allReviews, avatarMap, profilesMap, workCategoriesMap] = await Promise.all([
        supabase.from("users").select("id, username, full_name, major, phone, is_banned, created_at").eq("role", "student").eq("is_banned", false),
        supabase.from("works").select("id, user_id, title, price, category, image_url, created_at").order("created_at", { ascending: false }),
        supabase.from("orders").select("work_id, status"),
        getAllReviews(),
        getAvatarMap(),
        getStudentProfilesMap(),
        getWorkCategoriesMap()
      ]);
      if (studentsRes.error && !isMissingTableError(studentsRes.error)) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0642\u0627\u0626\u0645\u0629 \u0645\u0648\u0627\u0647\u0628 GTI." });
        return;
      }
      const filteredStudentsData = (studentsRes.data ?? []).filter((s) => isRealStudentAccount(s));
      const realWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category
      }));
      const worksByStudent = /* @__PURE__ */ new Map();
      const workOwner = /* @__PURE__ */ new Map();
      for (const w of realWorks) {
        workOwner.set(w.id, w.user_id);
        const arr = worksByStudent.get(w.user_id) || [];
        arr.push(w);
        worksByStudent.set(w.user_id, arr);
      }
      const completedByStudent = /* @__PURE__ */ new Map();
      for (const ord of ordersRes.data ?? []) {
        if (isDeliveredStatus(ord.status)) {
          const ownerId = workOwner.get(ord.work_id);
          if (ownerId) {
            completedByStudent.set(ownerId, (completedByStudent.get(ownerId) || 0) + 1);
          }
        }
      }
      const reviewStatsByStudent = /* @__PURE__ */ new Map();
      for (const rev of allReviews) {
        const ownerId = rev.student_id || workOwner.get(rev.work_id);
        if (!ownerId) continue;
        const cur = reviewStatsByStudent.get(ownerId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewStatsByStudent.set(ownerId, cur);
      }
      let allTalents = filteredStudentsData.map((st) => {
        const profile = resolveStudentProfile(st, profilesMap);
        const isFemale = profile.gender === "female";
        const stWorks = worksByStudent.get(st.id) || [];
        const rev = reviewStatsByStudent.get(st.id);
        const reviewsCount = rev ? rev.count : 0;
        const totalSum = rev ? rev.sum : 0;
        const avgRating = reviewsCount > 0 ? Number((totalSum / reviewsCount).toFixed(1)) : 0;
        const completedCount = completedByStudent.get(st.id) || 0;
        return {
          id: st.id,
          display_name: isFemale ? profile.alias_name : st.full_name,
          gender: profile.gender,
          specialty: profile.specialty,
          major: st.major,
          skills: profile.skills,
          bio: profile.bio,
          phone: isFemale ? "" : st.phone || "",
          avatar_url: isFemale ? "" : avatarMap[st.id] || "",
          avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: stWorks.length,
          completed_orders_count: completedCount,
          preview_works: stWorks.slice(0, 3).map((w) => ({
            id: w.id,
            title: w.title,
            image_url: w.image_url,
            price: w.price,
            category: w.category
          })),
          is_demo: false
        };
      });
      if (specialty) {
        allTalents = allTalents.filter((t) => doesTalentMatchCategoryFilter(t, specialty));
      }
      if (search) {
        const lower = search.toLowerCase();
        allTalents = allTalents.filter(
          (t) => t.display_name.toLowerCase().includes(lower) || t.specialty.toLowerCase().includes(lower) || t.major.toLowerCase().includes(lower) || t.skills.some((sk) => sk.toLowerCase().includes(lower))
        );
      }
      allTalents.sort(
        (a, b) => b.avg_rating - a.avg_rating || b.completed_orders_count - a.completed_orders_count || b.works_count - a.works_count
      );
      res.json({ talents: allTalents });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0642\u0627\u0626\u0645\u0629 \u0645\u0648\u0627\u0647\u0628 GTI." });
    }
  });
  app.get("/api/students/top", async (_req, res) => {
    try {
      const [studentsRes, worksRes, ordersRes, allReviews, avatarMap, profilesMap] = await Promise.all([
        supabase.from("users").select("id, username, full_name, major, phone, is_banned").eq("role", "student").eq("is_banned", false),
        supabase.from("works").select("id, user_id"),
        supabase.from("orders").select("work_id, status"),
        getAllReviews(),
        getAvatarMap(),
        getStudentProfilesMap()
      ]);
      const realStudents = (studentsRes.data ?? []).filter((s) => isRealStudentAccount(s));
      const worksByStudent = /* @__PURE__ */ new Map();
      const workOwner = /* @__PURE__ */ new Map();
      for (const w of worksRes.data ?? []) {
        workOwner.set(w.id, w.user_id);
        const list = worksByStudent.get(w.user_id) || [];
        list.push(w.id);
        worksByStudent.set(w.user_id, list);
      }
      const completedByStudent = /* @__PURE__ */ new Map();
      for (const ord of ordersRes.data ?? []) {
        if (isDeliveredStatus(ord.status)) {
          const ownerId = workOwner.get(ord.work_id);
          if (ownerId) {
            completedByStudent.set(ownerId, (completedByStudent.get(ownerId) || 0) + 1);
          }
        }
      }
      const reviewStatsByStudent = /* @__PURE__ */ new Map();
      for (const rev of allReviews) {
        const ownerId = rev.student_id || workOwner.get(rev.work_id);
        if (!ownerId) continue;
        const cur = reviewStatsByStudent.get(ownerId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewStatsByStudent.set(ownerId, cur);
      }
      const ranked = realStudents.map((st) => {
        const profile = resolveStudentProfile(st, profilesMap);
        const isFemale = profile.gender === "female";
        const r = reviewStatsByStudent.get(st.id);
        const reviewsCount = r ? r.count : 0;
        const totalSum = r ? r.sum : 0;
        const avgRating = reviewsCount > 0 ? Number((totalSum / reviewsCount).toFixed(1)) : 0;
        const worksCount = (worksByStudent.get(st.id) || []).length;
        const completedCount = completedByStudent.get(st.id) || 0;
        return {
          id: st.id,
          full_name: isFemale ? profile.alias_name : st.full_name,
          major: st.major,
          phone: isFemale ? "" : st.phone || "",
          avatar_url: isFemale ? "" : avatarMap[st.id] || "",
          gender: profile.gender,
          specialty: profile.specialty,
          avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: worksCount,
          completed_orders_count: completedCount
        };
      }).sort(
        (a, b) => b.avg_rating - a.avg_rating || b.reviews_count - a.reviews_count || b.completed_orders_count - a.completed_orders_count || b.works_count - a.works_count
      ).slice(0, 6);
      res.json({ students: ranked });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0645\u064A\u0632\u064A\u0646." });
    }
  });
  app.get("/api/students/:id", async (req, res) => {
    try {
      const rawId = req.params.id;
      if (rawId.startsWith("demo-student-")) {
        res.status(404).json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const [studentRes, worksRes, allReviews, avatarMap, profilesMap, workCategoriesMap] = await Promise.all([
        supabase.from("users").select("id, username, full_name, phone, major, role, is_banned, created_at").eq("id", rawId).eq("role", "student").maybeSingle(),
        supabase.from("works").select("*").eq("user_id", rawId).order("created_at", { ascending: false }),
        getAllReviews(),
        getAvatarMap(),
        getStudentProfilesMap(),
        getWorkCategoriesMap()
      ]);
      const student = studentRes.data;
      if (studentRes.error || !student || student.is_banned || !isRealStudentAccount(student)) {
        res.status(404).json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const profile = resolveStudentProfile(student, profilesMap);
      const isFemale = profile.gender === "female";
      const studentWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category
      }));
      const realWorkIds = studentWorks.map((w) => w.id);
      const { data: ordersData } = realWorkIds.length > 0 ? await supabase.from("orders").select("id, work_id, status").in("work_id", realWorkIds) : { data: [] };
      const completedByWork = /* @__PURE__ */ new Map();
      let totalCompletedOrders = 0;
      for (const ord of ordersData ?? []) {
        if (isDeliveredStatus(ord.status)) {
          totalCompletedOrders += 1;
          completedByWork.set(ord.work_id, (completedByWork.get(ord.work_id) || 0) + 1);
        }
      }
      const reviewsByWork = /* @__PURE__ */ new Map();
      let studentReviewSum = 0;
      let studentReviewCount = 0;
      for (const rev of allReviews) {
        if (rev.student_id === student.id || realWorkIds.includes(rev.work_id)) {
          studentReviewSum += Number(rev.rating) || 0;
          studentReviewCount += 1;
          const cur = reviewsByWork.get(rev.work_id) || { sum: 0, count: 0 };
          cur.sum += Number(rev.rating) || 0;
          cur.count += 1;
          reviewsByWork.set(rev.work_id, cur);
        }
      }
      const enrichedWorks = studentWorks.map((w) => {
        const rev = reviewsByWork.get(w.id);
        return {
          ...w,
          student_name: isFemale ? profile.alias_name : student.full_name,
          student_phone: isFemale ? "" : student.phone || "",
          student_major: student.major || w.category,
          student_avatar: isFemale ? "" : avatarMap[student.id] || "",
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: rev && rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0,
          reviews_count: rev ? rev.count : 0,
          completed_orders_count: completedByWork.get(w.id) || 0,
          is_demo: false
        };
      });
      const walletPublic = getPrimaryWalletPublicInfo(profile);
      res.json({
        student: {
          id: student.id,
          full_name: isFemale ? profile.alias_name : student.full_name,
          major: student.major,
          phone: isFemale ? "" : student.phone || "",
          avatar_url: isFemale ? "" : avatarMap[student.id] || "",
          gender: profile.gender,
          specialty: profile.specialty,
          avatar_style: profile.avatar_style,
          skills: profile.skills,
          bio: profile.bio,
          primary_wallet_type: walletPublic.primary_wallet_type,
          primary_wallet_label: walletPublic.primary_wallet_label,
          primary_wallet_number: walletPublic.primary_wallet_number,
          created_at: student.created_at,
          avg_rating: studentReviewCount > 0 ? Number((studentReviewSum / studentReviewCount).toFixed(1)) : 0,
          reviews_count: studentReviewCount,
          works_count: enrichedWorks.length,
          orders_count: (ordersData ?? []).length,
          completed_orders_count: totalCompletedOrders
        },
        works: enrichedWorks
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0628\u0631\u0648\u0641\u0627\u064A\u0644 \u0627\u0644\u0637\u0627\u0644\u0628." });
    }
  });
  app.post("/api/female-requests", async (req, res) => {
    try {
      await ensureLegacyStudentsLinked();
      const { student_id, company_name, work_type, budget, company_phone, request_kind } = req.body ?? {};
      const isServiceMode = request_kind === "service";
      const rawStudentId = typeof student_id === "string" ? student_id.trim() : "";
      const legacyMap = await getLegacyStudentMap();
      const cleanStudentId = rawStudentId.startsWith("demo-student-") && legacyMap[rawStudentId] ? legacyMap[rawStudentId] : rawStudentId;
      const cleanCompanyName = typeof company_name === "string" ? company_name.trim() : "";
      const cleanWorkType = typeof work_type === "string" ? work_type.trim() : "";
      const cleanBudget = typeof budget === "string" ? budget.trim() : "";
      const cleanCompanyPhone = typeof company_phone === "string" ? company_phone.trim() : "";
      if (!cleanStudentId) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0648\u0647\u0648\u0628\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629." });
        return;
      }
      if (cleanCompanyName.length < 2 || cleanCompanyName.length > 100) {
        res.status(400).json({
          error: isServiceMode ? "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645\u0643 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." : "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u0634\u0631\u0643\u0629 \u0623\u0648 \u0627\u0644\u062C\u0647\u0629 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D."
        });
        return;
      }
      if (cleanWorkType.length < 3 || cleanWorkType.length > 500) {
        res.status(400).json({
          error: isServiceMode ? "\u064A\u0631\u062C\u0649 \u062A\u0648\u0636\u064A\u062D \u0645\u0627\u0630\u0627 \u062A\u0631\u064A\u062F\u061F" : "\u064A\u0631\u062C\u0649 \u062A\u0648\u0636\u064A\u062D \u0646\u0648\u0639 \u0627\u0644\u0648\u0638\u064A\u0641\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629."
        });
        return;
      }
      if (cleanBudget.length < 1 || cleanBudget.length > 80) {
        res.status(400).json({
          error: isServiceMode ? "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u064A\u0632\u0627\u0646\u064A\u0629." : "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0631\u0627\u062A\u0628 \u0627\u0644\u0645\u0642\u062A\u0631\u062D."
        });
        return;
      }
      if (cleanCompanyPhone.length < 7 || cleanCompanyPhone.length > 25) {
        res.status(400).json({
          error: isServiceMode ? "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645\u0643 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." : "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u062A\u0648\u0627\u0635\u0644 \u0627\u0644\u0634\u0631\u0643\u0629 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D."
        });
        return;
      }
      let studentAlias = "\u0637\u0627\u0644\u0628\u0629. G";
      let studentRealName = "\u0637\u0627\u0644\u0628\u0629 GTI";
      let studentSpecialty = "\u0645\u0635\u0645\u0645";
      if (cleanStudentId.startsWith("demo-student-")) {
        const demoWorks = await getDemoWorks();
        const foundDemo = demoWorks.find((d) => d.user_id === cleanStudentId);
        if (!foundDemo) {
          res.status(404).json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const safeDemo = sanitizeDemoWork(foundDemo);
        studentAlias = safeDemo.student_name;
        studentRealName = safeDemo.student_name;
        studentSpecialty = safeDemo.student_specialty;
      } else {
        const [{ data: studentRow }, profilesMap] = await Promise.all([
          supabase.from("users").select("id, full_name, major, role, is_banned").eq("id", cleanStudentId).eq("role", "student").maybeSingle(),
          getStudentProfilesMap()
        ]);
        if (!studentRow || studentRow.is_banned) {
          res.status(404).json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u063A\u064A\u0631 \u0646\u0634\u0637." });
          return;
        }
        const profile = resolveStudentProfile(studentRow, profilesMap);
        studentAlias = profile.alias_name;
        studentRealName = studentRow.full_name;
        studentSpecialty = profile.specialty;
      }
      const kindLabel = isServiceMode ? "[\u0637\u0644\u0628 \u062E\u062F\u0645\u0629 \u0648\u0627\u062D\u062F\u0629]" : "[\u062A\u0648\u0638\u064A\u0641 \u062F\u0627\u0626\u0645]";
      const newReq = {
        id: `freq-${crypto.randomUUID()}`,
        student_id: cleanStudentId,
        student_alias: studentAlias,
        student_real_name: studentRealName,
        student_specialty: studentSpecialty,
        company_name: cleanCompanyName,
        work_type: `${kindLabel} ${cleanWorkType}`,
        budget: cleanBudget,
        company_phone: cleanCompanyPhone,
        status: "pending_teacher",
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const existing = await getFemaleRequests();
      existing.unshift(newReq);
      await saveFemaleRequests(existing);
      broadcastNotification({ roles: ["teacher", "owner"], type: "female_request_new" });
      const whatsappLines = isServiceMode ? [
        "\u0637\u0644\u0628 \u062E\u062F\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0644\u0637\u0627\u0644\u0628\u0629 \u0639\u0628\u0631 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 - GTI-Market",
        `\u0627\u0644\u0645\u0648\u0647\u0648\u0628\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629: ${studentAlias} (${studentSpecialty})`,
        `\u0627\u0633\u0645 \u0627\u0644\u0639\u0645\u064A\u0644: ${cleanCompanyName}`,
        `\u0627\u0644\u0645\u0637\u0644\u0648\u0628: ${cleanWorkType}`,
        `\u0627\u0644\u0645\u064A\u0632\u0627\u0646\u064A\u0629: ${cleanBudget}`,
        `\u0631\u0642\u0645 \u0627\u0644\u0639\u0645\u064A\u0644: ${cleanCompanyPhone}`
      ] : [
        "\u0637\u0644\u0628 \u062A\u0648\u0638\u064A\u0641 \u0637\u0627\u0644\u0628\u0629 \u0639\u0628\u0631 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 - GTI-Market",
        `\u0627\u0644\u0645\u0648\u0647\u0648\u0628\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629: ${studentAlias} (${studentSpecialty})`,
        `\u0627\u0633\u0645 \u0627\u0644\u0634\u0631\u0643\u0629: ${cleanCompanyName}`,
        `\u0646\u0648\u0639 \u0627\u0644\u0648\u0638\u064A\u0641\u0629: ${cleanWorkType}`,
        `\u0627\u0644\u0631\u0627\u062A\u0628: ${cleanBudget}`,
        `\u0631\u0642\u0645 \u0627\u0644\u0634\u0631\u0643\u0629: ${cleanCompanyPhone}`
      ];
      const adminWhatsappUrl = `https://wa.me/${ADMIN_WHATSAPP_DIGITS}?text=${encodeURIComponent(whatsappLines.join("\n"))}`;
      const { student_real_name: _hiddenRealName, ...publicReq } = newReq;
      res.status(201).json({ request: publicReq, adminWhatsappUrl });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628 \u0639\u0628\u0631 \u0627\u0644\u0625\u062F\u0627\u0631\u0629." });
    }
  });
  app.get("/api/admin/female-requests", requireAuth, requireAdmin, async (req, res) => {
    try {
      const [list, teacherProfilesMap, studentsRes, profilesMap] = await Promise.all([
        getFemaleRequests(),
        getTeacherProfilesMap(),
        supabase.from("users").select("id, full_name, major").eq("role", "student"),
        getStudentProfilesMap()
      ]);
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      const studentMap = new Map((studentsRes.data ?? []).map((s) => [s.id, s]));
      const filtered = deptScope ? list.filter((r) => {
        const st = studentMap.get(r.student_id);
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
      }) : list;
      const sorted = [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const pendingCount = sorted.filter((r) => r.status === "pending_teacher").length;
      res.json({ requests: sorted, pendingCount });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0628\u0646\u0627\u062A." });
    }
  });
  app.patch("/api/admin/female-requests/:id/decision", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === "string" ? req.body.decision.trim() : "";
      if (decision !== "approve" && decision !== "reject") {
        res.status(400).json({ error: "\u0642\u0631\u0627\u0631 \u0627\u0644\u0625\u0634\u0631\u0627\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getFemaleRequests(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const { data: st } = await supabase.from("users").select("id, full_name, major").eq("id", list[idx].student_id).maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, list[idx].student_specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u0625\u062F\u0627\u0631\u0629 \u0637\u0644\u0628\u0627\u062A \u0637\u0627\u0644\u0628\u0627\u062A \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      list[idx] = {
        ...list[idx],
        status: decision === "approve" ? "teacher_approved" : "teacher_rejected",
        teacher_reviewed_by: req.user.full_name,
        teacher_reviewed_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      await saveFemaleRequests(list);
      broadcastNotification({
        userIds: decision === "approve" && list[idx].student_id ? [list[idx].student_id] : [],
        roles: ["teacher", "owner"],
        type: decision === "approve" ? "female_request_approved" : "female_request_rejected"
      });
      res.json({ request: list[idx] });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0642\u0631\u0627\u0631 \u0627\u0644\u0625\u0634\u0631\u0627\u0641." });
    }
  });
  app.get("/api/my-female-requests", requireAuth, async (req, res) => {
    try {
      const list = await getFemaleRequests();
      const mine = list.filter(
        (r) => r.student_id === req.user.id && (r.status === "teacher_approved" || r.status === "student_accepted" || r.status === "student_declined")
      ).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((r) => ({
        ...r,
        // Direct company phone contact only unlocked AFTER student accepts as well
        company_phone: r.status === "student_accepted" ? r.company_phone : ""
      }));
      res.json({ requests: mine });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062A\u0648\u0638\u064A\u0641 \u0627\u0644\u0645\u0648\u0627\u0641\u0642 \u0639\u0644\u064A\u0647\u0627." });
    }
  });
  app.patch("/api/my-female-requests/:id/respond", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === "string" ? req.body.decision.trim() : "";
      if (decision !== "accept" && decision !== "decline") {
        res.status(400).json({ error: "\u0627\u0644\u0631\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const list = await getFemaleRequests();
      const idx = list.findIndex((r) => r.id === id && r.student_id === req.user.id);
      if (idx === -1) {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (list[idx].status !== "teacher_approved") {
        res.status(400).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u0631\u062F \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u0625\u0644\u0627 \u0628\u0639\u062F \u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0648\u0642\u0628\u0644 \u062D\u0633\u0645\u0647." });
        return;
      }
      list[idx] = {
        ...list[idx],
        status: decision === "accept" ? "student_accepted" : "student_declined",
        student_responded_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      await saveFemaleRequests(list);
      let commission = null;
      if (decision === "accept") {
        commission = await createCommissionIfEligible({
          studentId: req.user.id,
          studentName: req.user.full_name || list[idx].student_alias,
          studentGender: "female",
          sourceType: "female_request",
          sourceId: list[idx].id,
          requestTitle: `${list[idx].company_name} \u2014 ${list[idx].work_type}`,
          rawAmount: list[idx].budget
        });
      }
      broadcastNotification({
        userIds: [req.user.id],
        roles: ["teacher", "owner"],
        type: "female_request_student_responded"
      });
      res.json({
        request: {
          ...list[idx],
          company_phone: list[idx].status === "student_accepted" ? list[idx].company_phone : ""
        },
        commission
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0631\u062F\u0643 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.post("/api/hire-requests", async (req, res) => {
    try {
      await ensureLegacyStudentsLinked();
      const { student_id, company_name, work_type, budget, company_phone, request_kind } = req.body ?? {};
      const isServiceMode = request_kind === "service";
      const rawStudentId = typeof student_id === "string" ? student_id.trim() : "";
      const legacyMap = await getLegacyStudentMap();
      const cleanStudentId = rawStudentId.startsWith("demo-student-") && legacyMap[rawStudentId] ? legacyMap[rawStudentId] : rawStudentId;
      const cleanCompanyName = typeof company_name === "string" ? company_name.trim() : "";
      const cleanWorkType = typeof work_type === "string" ? work_type.trim() : "";
      const cleanBudget = typeof budget === "string" ? budget.trim() : "";
      const cleanCompanyPhone = typeof company_phone === "string" ? company_phone.trim() : "";
      if (!cleanStudentId || cleanCompanyName.length < 2 || cleanWorkType.length < 3 || cleanCompanyPhone.length < 7) {
        res.status(400).json({
          error: isServiceMode ? "\u064A\u0631\u062C\u0649 \u0625\u0643\u0645\u0627\u0644 \u0643\u0627\u0641\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0637\u0644\u0628 \u0627\u0644\u062E\u062F\u0645\u0629." : "\u064A\u0631\u062C\u0649 \u0625\u0643\u0645\u0627\u0644 \u0643\u0627\u0641\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641."
        });
        return;
      }
      let studentName = "\u0637\u0627\u0644\u0628 GTI";
      let studentPhone = "";
      let studentSpecialty = "\u0645\u0628\u0631\u0645\u062C";
      if (cleanStudentId.startsWith("demo-student-")) {
        const demoWorks = await getDemoWorks();
        const found = demoWorks.find((d) => d.user_id === cleanStudentId);
        if (!found || found.student_gender === "female") {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        studentName = found.student_name;
        studentPhone = found.student_phone;
        studentSpecialty = found.student_specialty;
      } else {
        const [{ data: st }, profilesMap] = await Promise.all([
          supabase.from("users").select("id, full_name, phone, major, role, is_banned").eq("id", cleanStudentId).maybeSingle(),
          getStudentProfilesMap()
        ]);
        if (!st || st.role !== "student" || st.is_banned) {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const profile = resolveStudentProfile(st, profilesMap);
        if (profile.gender === "female") {
          res.status(403).json({ error: "\u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0637\u0627\u0644\u0628\u0627\u062A \u064A\u062A\u0645 \u0639\u0628\u0631 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u0642\u0637." });
          return;
        }
        studentName = st.full_name;
        studentPhone = st.phone || "";
        studentSpecialty = profile.specialty;
      }
      const kindLabel = isServiceMode ? "[\u0637\u0644\u0628 \u062E\u062F\u0645\u0629 \u0648\u0627\u062D\u062F\u0629]" : "[\u062A\u0648\u0638\u064A\u0641 \u062F\u0627\u0626\u0645]";
      const item = {
        id: `hire-${crypto.randomUUID()}`,
        student_id: cleanStudentId,
        student_name: studentName,
        student_phone: studentPhone,
        student_specialty: studentSpecialty,
        company_name: cleanCompanyName,
        work_type: `${kindLabel} ${cleanWorkType}`,
        budget: cleanBudget || "\u062D\u0633\u0628 \u0627\u0644\u0627\u062A\u0641\u0627\u0642",
        company_phone: cleanCompanyPhone,
        status: "\u062C\u062F\u064A\u062F",
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const current = await getMaleHireRequests();
      current.unshift(item);
      await saveMaleHireRequests(current);
      broadcastNotification({
        userIds: cleanStudentId ? [cleanStudentId] : [],
        roles: ["owner", "teacher"],
        type: "male_hire_new"
      });
      res.status(201).json({
        request: {
          ...item,
          student_phone: ""
        }
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641." });
    }
  });
  app.get("/api/hire-requests/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const list = await getMaleHireRequests();
      const found = list.find((r) => r.id === id);
      if (!found) {
        res.status(404).json({ error: "\u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const isAccepted = found.status === "\u0645\u0642\u0628\u0648\u0644";
      let livePhone = found.student_phone;
      let walletPublic = {
        primary_wallet_type: "",
        primary_wallet_label: "",
        primary_wallet_number: ""
      };
      if (isAccepted && found.student_id && !found.student_id.startsWith("demo-student-")) {
        const [{ data: st }, profilesMap] = await Promise.all([
          supabase.from("users").select("phone, full_name, major").eq("id", found.student_id).maybeSingle(),
          getStudentProfilesMap()
        ]);
        if (st?.phone) livePhone = st.phone;
        if (st) {
          const prof = resolveStudentProfile({ id: found.student_id, full_name: st.full_name, major: st.major }, profilesMap);
          walletPublic = getPrimaryWalletPublicInfo(prof);
        }
      }
      res.json({
        request: {
          id: found.id,
          student_id: found.student_id,
          student_name: found.student_name,
          student_specialty: found.student_specialty,
          company_name: found.company_name,
          work_type: found.work_type,
          budget: found.budget,
          status: found.status,
          student_phone: isAccepted ? livePhone : "",
          primary_wallet_type: isAccepted ? walletPublic.primary_wallet_type : "",
          primary_wallet_label: isAccepted ? walletPublic.primary_wallet_label : "",
          primary_wallet_number: isAccepted ? walletPublic.primary_wallet_number : "",
          created_at: found.created_at
        }
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.get("/api/my-hire-requests", requireAuth, async (req, res) => {
    try {
      const list = await getMaleHireRequests();
      const mine = list.filter((r) => r.student_id === req.user.id).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((r) => ({
        ...r,
        company_phone: r.status === "\u0645\u0642\u0628\u0648\u0644" ? r.company_phone : ""
      }));
      res.json({ requests: mine });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062A\u0648\u0638\u064A\u0641." });
    }
  });
  app.patch("/api/my-hire-requests/:id/respond", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === "string" ? req.body.decision.trim() : "";
      if (decision !== "accept" && decision !== "decline") {
        res.status(400).json({ error: "\u0627\u0644\u0631\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const list = await getMaleHireRequests();
      const idx = list.findIndex((r) => r.id === id && r.student_id === req.user.id);
      if (idx === -1) {
        res.status(404).json({ error: "\u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (list[idx].status !== "\u062C\u062F\u064A\u062F") {
        res.status(400).json({ error: "\u062A\u0645 \u0627\u0644\u0631\u062F \u0639\u0644\u0649 \u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641 \u0647\u0630\u0627 \u0645\u0633\u0628\u0642\u0627\u064B." });
        return;
      }
      list[idx] = {
        ...list[idx],
        student_phone: req.user.phone || list[idx].student_phone,
        status: decision === "accept" ? "\u0645\u0642\u0628\u0648\u0644" : "\u0645\u0639\u062A\u0630\u0631"
      };
      await saveMaleHireRequests(list);
      let commission = null;
      if (decision === "accept") {
        commission = await createCommissionIfEligible({
          studentId: req.user.id,
          studentName: req.user.full_name || list[idx].student_name,
          studentGender: "male",
          sourceType: "hire_request",
          sourceId: list[idx].id,
          requestTitle: `${list[idx].company_name} \u2014 ${list[idx].work_type}`,
          rawAmount: list[idx].budget
        });
      }
      broadcastNotification({
        userIds: [req.user.id],
        roles: ["owner", "teacher"],
        type: "male_hire_responded"
      });
      res.json({
        request: {
          ...list[idx],
          company_phone: list[idx].status === "\u0645\u0642\u0628\u0648\u0644" ? list[idx].company_phone : ""
        },
        commission
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0631\u062F\u0643 \u0639\u0644\u0649 \u0637\u0644\u0628 \u0627\u0644\u062A\u0648\u0638\u064A\u0641." });
    }
  });
  async function buildUserNotifications(user) {
    await enforceCommissionDeadlines();
    const [femaleRequests, maleHireRequests, readsMap, commissions] = await Promise.all([
      getFemaleRequests(),
      getMaleHireRequests(),
      getNotificationReadsMap(),
      getCommissions()
    ]);
    const readSet = new Set(readsMap[user.id] || []);
    const items = [];
    if (user.role === "teacher" || user.role === "owner") {
      const [
        ordersRes,
        demoOrders2,
        demoWorks2,
        realWorksRes,
        studentsRes,
        profilesMap,
        teacherProfilesMap,
        workCategoriesMap,
        recentUsersRes
      ] = await Promise.all([
        supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(30),
        getDemoOrders(),
        getDemoWorks(),
        supabase.from("works").select("id, user_id, category"),
        supabase.from("users").select("id, full_name, major").eq("role", "student"),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        getWorkCategoriesMap(),
        supabase.from("users").select("id, full_name, major, role, created_at").in("role", ["student", "teacher"]).order("created_at", { ascending: false }).limit(12)
      ]);
      const leadTeacher = isLeadTeacher(user, teacherProfilesMap);
      const deptScope = getTeacherDepartmentScope(user, teacherProfilesMap);
      const studentMap = new Map((studentsRes.data || []).map((s) => [s.id, s]));
      const workMap = new Map([
        ...(realWorksRes.data || []).map((w) => [
          w.id,
          { id: w.id, user_id: w.user_id, category: workCategoriesMap[w.id] || w.category }
        ]),
        ...demoWorks2.map((d) => [d.id, { id: d.id, user_id: d.user_id, category: d.category }])
      ]);
      const scopedFemaleRequests = deptScope ? femaleRequests.filter((r) => {
        const st = studentMap.get(r.student_id);
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
      }) : femaleRequests;
      for (const r of scopedFemaleRequests) {
        if (r.status === "pending_teacher") {
          const id = `freq-pending-${r.id}`;
          items.push({
            id,
            category: "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F",
            title: `\u0637\u0644\u0628 \u0625\u0634\u0631\u0627\u0641 \u0637\u0627\u0644\u0628\u0629: ${r.student_alias}`,
            description: `\u0645\u0646 \u0634\u0631\u0643\u0629 ${r.company_name} \xB7 ${r.work_type}`,
            created_at: r.created_at,
            targetPath: "/admin?tab=female_requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "student_accepted") {
          const id = `freq-accepted-${r.id}`;
          items.push({
            id,
            category: "\u0642\u0628\u0648\u0644",
            title: `\u0648\u0627\u0641\u0642\u062A \u0627\u0644\u0637\u0627\u0644\u0628\u0629 ${r.student_alias} \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628`,
            description: `\u0634\u0631\u0643\u0629 ${r.company_name} \xB7 ${r.work_type}`,
            created_at: r.student_responded_at || r.created_at,
            targetPath: "/admin?tab=female_requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "student_declined") {
          const id = `freq-declined-${r.id}`;
          items.push({
            id,
            category: "\u0631\u0641\u0636",
            title: `\u0627\u0639\u062A\u0630\u0631\u062A \u0627\u0644\u0637\u0627\u0644\u0628\u0629 ${r.student_alias} \u0639\u0646 \u0627\u0644\u0637\u0644\u0628`,
            description: `\u0634\u0631\u0643\u0629 ${r.company_name} \xB7 ${r.work_type}`,
            created_at: r.student_responded_at || r.created_at,
            targetPath: "/admin?tab=female_requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "teacher_rejected") {
          const id = `freq-trejected-${r.id}`;
          items.push({
            id,
            category: "\u0631\u0641\u0636",
            title: `\u062A\u0645 \u0631\u0641\u0636 \u0637\u0644\u0628 \u0637\u0627\u0644\u0628\u0629 (${r.student_alias})`,
            description: `\u0634\u0631\u0643\u0629 ${r.company_name}`,
            created_at: r.teacher_reviewed_at || r.created_at,
            targetPath: "/admin?tab=female_requests",
            isUnread: !readSet.has(id)
          });
        }
      }
      const rawOrders = [...ordersRes.data || [], ...demoOrders2];
      const scopedOrders = deptScope ? rawOrders.filter((row) => {
        const w = workMap.get(row.work_id);
        const st = w ? studentMap.get(w.user_id) : void 0;
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        return doesDepartmentMatch(deptScope, [w?.category, st?.major, prof?.specialty]);
      }) : rawOrders;
      for (const o of scopedOrders.map(normalizeOrderRow).slice(0, 20)) {
        const category = o.status === "\u062C\u062F\u064A\u062F" ? "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F" : isDeliveredStatus(o.status) ? "\u0642\u0628\u0648\u0644" : o.status === "\u0645\u0644\u063A\u064A" ? "\u0631\u0641\u0636" : "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629";
        const id = `order-admin-${o.id}-${o.status}`;
        items.push({
          id,
          category,
          title: o.status === "\u062C\u062F\u064A\u062F" ? `\u0637\u0644\u0628 \u062E\u062F\u0645\u0629 \u062C\u062F\u064A\u062F: ${o.work_title}` : `\u062A\u062D\u062F\u064A\u062B \u0637\u0644\u0628 (${o.status}): ${o.work_title}`,
          description: `\u0627\u0644\u0632\u0628\u0648\u0646: ${o.buyer_name} \xB7 ${o.buyer_address || "\u0635\u0646\u0639\u0627\u0621"}`,
          created_at: o.created_at,
          targetPath: "/admin?tab=orders",
          isUnread: !readSet.has(id)
        });
      }
      const scopedHireRequests = deptScope ? maleHireRequests.filter((r) => {
        const st = studentMap.get(r.student_id);
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
      }) : maleHireRequests;
      for (const r of scopedHireRequests.slice(0, 20)) {
        const category = r.status === "\u062C\u062F\u064A\u062F" ? "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F" : r.status === "\u0645\u0642\u0628\u0648\u0644" ? "\u0642\u0628\u0648\u0644" : "\u0631\u0641\u0636";
        const id = `hire-owner-${r.id}-${r.status}`;
        items.push({
          id,
          category,
          title: r.status === "\u062C\u062F\u064A\u062F" ? `\u0637\u0644\u0628 \u062A\u0648\u0638\u064A\u0641 \u0637\u0627\u0644\u0628: ${r.student_name}` : r.status === "\u0645\u0642\u0628\u0648\u0644" ? `\u0642\u0628\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 ${r.student_name} \u0637\u0644\u0628 ${r.company_name}` : `\u0627\u0639\u062A\u0630\u0631 \u0627\u0644\u0637\u0627\u0644\u0628 ${r.student_name} \u0639\u0646 \u0637\u0644\u0628 ${r.company_name}`,
          description: `${r.company_name} \xB7 ${r.work_type}`,
          created_at: r.created_at,
          targetPath: "/admin?tab=orders",
          isUnread: !readSet.has(id)
        });
      }
      if (user.role === "owner" || leadTeacher) {
        for (const u of recentUsersRes.data || []) {
          if (u.id === user.id) continue;
          const id = `reg-user-${u.id}`;
          items.push({
            id,
            category: "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
            title: `\u062A\u0633\u062C\u064A\u0644 ${u.role === "teacher" ? "\u0623\u0633\u062A\u0627\u0630/\u0629 \u062C\u062F\u064A\u062F" : "\u0637\u0627\u0644\u0628/\u0629 \u062C\u062F\u064A\u062F"}: ${u.full_name}`,
            description: `\u0627\u0644\u0642\u0633\u0645: ${u.major || "GTI"}`,
            created_at: u.created_at,
            targetPath: u.role === "teacher" ? "/admin?tab=teachers" : "/admin?tab=students",
            isUnread: !readSet.has(id)
          });
        }
      }
      const scopedCommissions = deptScope ? commissions.filter((c) => {
        const st = studentMap.get(c.student_id);
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty]);
      }) : commissions;
      for (const c of scopedCommissions.slice(0, 25)) {
        if (c.status === "receipt_uploaded") {
          const id = `comm-owner-receipt-${c.id}`;
          items.push({
            id,
            category: "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F",
            title: `\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u062A\u062D\u0648\u064A\u0644 \u0646\u0633\u0628\u0629 10% \u0645\u0646 ${c.student_name}`,
            description: `\u0627\u0644\u0645\u0628\u0644\u063A: ${c.commission_amount} \u0631\u064A\u0627\u0644 \xB7 \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639`,
            created_at: c.receipt_uploaded_at || c.created_at,
            targetPath: "/admin?tab=commissions",
            isUnread: !readSet.has(id)
          });
        } else if (c.second_warning_at && c.status === "pending") {
          const id = `comm-owner-overdue-${c.id}`;
          items.push({
            id,
            category: "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
            title: `\u062A\u0623\u062E\u0631 \u0633\u062F\u0627\u062F \u0646\u0633\u0628\u0629 10% (24 \u0633\u0627\u0639\u0629): ${c.student_name}`,
            description: `\u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0624\u0642\u062A\u0627\u064B \u0644\u062D\u064A\u0646 \u0633\u062F\u0627\u062F ${c.commission_amount} \u0631\u064A\u0627\u0644`,
            created_at: c.second_warning_at,
            targetPath: "/admin?tab=commissions",
            isUnread: !readSet.has(id)
          });
        }
      }
      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const limited2 = items.slice(0, 40);
      const pendingFemaleRequestsCount = scopedFemaleRequests.filter((r) => r.status === "pending_teacher").length;
      const unreadCount2 = limited2.filter((i) => i.isUnread).length;
      return {
        pendingFemaleRequestsCount,
        approvedFemaleRequestsCount: 0,
        pendingMaleHireRequestsCount: 0,
        unreadCount: unreadCount2,
        items: limited2
      };
    }
    const [worksRes, demoWorks, demoOrders] = await Promise.all([
      supabase.from("works").select("id").eq("user_id", user.id),
      getDemoWorks(),
      getDemoOrders()
    ]);
    const realWorkIds = (worksRes.data || []).map((w) => w.id);
    const demoWorkIds = demoWorks.filter((d) => d.user_id === user.id).map((d) => d.id);
    const realOrdersRes = realWorkIds.length > 0 ? await supabase.from("orders").select("*").in("work_id", realWorkIds).order("created_at", { ascending: false }).limit(25) : { data: [], error: null };
    const studentOrders = [
      ...realOrdersRes.data || [],
      ...demoOrders.filter((o) => demoWorkIds.includes(o.work_id))
    ].map(normalizeOrderRow);
    for (const o of studentOrders) {
      const category = o.status === "\u062C\u062F\u064A\u062F" ? "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F" : isDeliveredStatus(o.status) ? "\u0642\u0628\u0648\u0644" : o.status === "\u0645\u0644\u063A\u064A" ? "\u0631\u0641\u0636" : "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629";
      const id = `order-student-${o.id}-${o.status}`;
      items.push({
        id,
        category,
        title: o.status === "\u062C\u062F\u064A\u062F" ? `\u0637\u0644\u0628 \u062E\u062F\u0645\u0629 \u062C\u062F\u064A\u062F: ${o.work_title}` : `\u062D\u0627\u0644\u0629 \u0637\u0644\u0628 (${o.status}): ${o.work_title}`,
        description: `\u0627\u0644\u0632\u0628\u0648\u0646: ${o.buyer_name} \xB7 ${o.buyer_address || "\u0635\u0646\u0639\u0627\u0621"}`,
        created_at: o.created_at,
        targetPath: "/my-account?tab=requests",
        isUnread: !readSet.has(id)
      });
    }
    if (user.gender === "female") {
      for (const r of femaleRequests) {
        if (r.student_id !== user.id) continue;
        if (r.status === "teacher_approved") {
          const id = `freq-approved-${r.id}`;
          items.push({
            id,
            category: "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
            title: "\u0648\u0635\u0644 \u0644\u0643 \u0637\u0644\u0628 \u062C\u062F\u064A\u062F \u0645\u0646 \u0634\u0631\u0643\u0629",
            description: `\u0628\u0645\u0648\u0627\u0641\u0642\u0629 ${r.teacher_reviewed_by || "\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629"} \xB7 ${r.company_name} \u2014 ${r.work_type}`,
            created_at: r.teacher_reviewed_at || r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "student_accepted") {
          const id = `freq-self-accept-${r.id}`;
          items.push({
            id,
            category: "\u0642\u0628\u0648\u0644",
            title: `\u062A\u0645 \u0642\u0628\u0648\u0644 \u0637\u0644\u0628 ${r.company_name}`,
            description: r.work_type,
            created_at: r.student_responded_at || r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "student_declined") {
          const id = `freq-self-decline-${r.id}`;
          items.push({
            id,
            category: "\u0631\u0641\u0636",
            title: `\u062A\u0645 \u0627\u0644\u0627\u0639\u062A\u0630\u0627\u0631 \u0639\u0646 \u0637\u0644\u0628 ${r.company_name}`,
            description: r.work_type,
            created_at: r.student_responded_at || r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        }
      }
    } else {
      for (const r of maleHireRequests) {
        if (r.student_id !== user.id) continue;
        if (r.status === "\u062C\u062F\u064A\u062F") {
          const id = `hire-new-${r.id}`;
          items.push({
            id,
            category: "\u0637\u0644\u0628 \u062C\u062F\u064A\u062F",
            title: `\u0637\u0644\u0628 \u062A\u0648\u0638\u064A\u0641 \u062C\u062F\u064A\u062F \u0645\u0646 ${r.company_name}`,
            description: `${r.work_type} \xB7 \u0627\u0644\u0645\u064A\u0632\u0627\u0646\u064A\u0629: ${r.budget}`,
            created_at: r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "\u0645\u0642\u0628\u0648\u0644") {
          const id = `hire-accept-${r.id}`;
          items.push({
            id,
            category: "\u0642\u0628\u0648\u0644",
            title: `\u062A\u0645 \u0642\u0628\u0648\u0644 \u0637\u0644\u0628 ${r.company_name}`,
            description: r.work_type,
            created_at: r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        } else if (r.status === "\u0645\u0639\u062A\u0630\u0631") {
          const id = `hire-decline-${r.id}`;
          items.push({
            id,
            category: "\u0631\u0641\u0636",
            title: `\u0627\u0639\u062A\u0630\u0627\u0631 \u0639\u0646 \u0637\u0644\u0628 ${r.company_name}`,
            description: r.work_type,
            created_at: r.created_at,
            targetPath: "/my-account?tab=requests",
            isUnread: !readSet.has(id)
          });
        }
      }
    }
    for (const c of commissions) {
      if (c.student_id !== user.id) continue;
      if (c.status === "pending" || c.status === "receipt_uploaded") {
        const dueId = `comm-due-${c.id}`;
        items.push({
          id: dueId,
          category: "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
          title: `\u0646\u0633\u0628\u0629 \u0645\u0648\u0642\u0639 ${PLATFORM_COMMISSION_RATE}% \u0645\u0633\u062A\u062D\u0642\u0629 (${c.commission_amount} \u0631\u064A\u0627\u0644)`,
          description: formatCommissionNoticeTextServer(c.order_price, c.commission_amount),
          created_at: c.created_at,
          targetPath: "/my-account?tab=requests",
          isUnread: !readSet.has(dueId)
        });
      }
      if (c.second_warning_at && c.status === "pending") {
        const warn2Id = `comm-warn2-${c.id}`;
        items.push({
          id: warn2Id,
          category: "\u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
          title: "\u062A\u0646\u0628\u064A\u0647 \u062B\u0627\u0646\u064A: \u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 24 \u0633\u0627\u0639\u0629 \u0648\u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628\u0643 \u0645\u0624\u0642\u062A\u0627\u064B",
          description: `\u062D\u0648\u0644 \u0646\u0633\u0628\u0629 \u0627\u0644\u0645\u0648\u0642\u0639 (${c.commission_amount} \u0631\u064A\u0627\u0644) \u0627\u0644\u0622\u0646 \u0639\u0628\u0631 \u0645\u062D\u0641\u0638\u0629 \u062C\u064A\u0628 \u0625\u0644\u0649 \u0631\u0642\u0645 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 ${PLATFORM_COMMISSION_JAIB_NUMBER} \u062B\u0645 \u0627\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0637\u0644\u0628 \u0644\u0625\u0639\u0627\u062F\u0629 \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u062D\u0633\u0627\u0628.`,
          created_at: c.second_warning_at,
          targetPath: "/my-account?tab=requests",
          isUnread: !readSet.has(warn2Id)
        });
      }
      if (c.status === "confirmed") {
        const confId = `comm-paid-${c.id}`;
        items.push({
          id: confId,
          category: "\u0642\u0628\u0648\u0644",
          title: `\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u0627\u0633\u062A\u0644\u0627\u0645 \u0646\u0633\u0628\u0629 \u0627\u0644\u0645\u0648\u0642\u0639 (${c.commission_amount} \u0631\u064A\u0627\u0644)`,
          description: "\u0634\u0643\u0631\u0627\u064B \u0644\u0627\u0644\u062A\u0632\u0627\u0645\u0643! \u062D\u0633\u0627\u0628\u0643 \u0645\u0641\u0639\u0651\u0644 \u0648\u0646\u0634\u0637.",
          created_at: c.confirmed_at || c.created_at,
          targetPath: "/my-account?tab=requests",
          isUnread: !readSet.has(confId)
        });
      }
    }
    items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const limited = items.slice(0, 40);
    const approvedFemaleRequestsCount = femaleRequests.filter(
      (r) => r.student_id === user.id && r.status === "teacher_approved"
    ).length;
    const pendingMaleHireRequestsCount = maleHireRequests.filter(
      (r) => r.student_id === user.id && r.status === "\u062C\u062F\u064A\u062F"
    ).length;
    const unreadCount = limited.filter((i) => i.isUnread).length;
    return {
      pendingFemaleRequestsCount: 0,
      approvedFemaleRequestsCount,
      pendingMaleHireRequestsCount,
      unreadCount,
      items: limited
    };
  }
  app.get("/api/notifications/stream", requireAuth, (req, res) => {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    if (process.env.VERCEL) {
      res.write(`data: ${JSON.stringify({ type: "connected", mode: "poll", ts: Date.now() })}

`);
      res.end();
      return;
    }
    res.setHeader("Connection", "keep-alive");
    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }
    const subscriber = {
      userId: req.user.id,
      role: req.user.role,
      res
    };
    notificationSubscribers.add(subscriber);
    res.write(`data: ${JSON.stringify({ type: "connected", mode: "sse", ts: Date.now() })}

`);
    const heartbeat = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(heartbeat);
        notificationSubscribers.delete(subscriber);
      }
    }, 2e4);
    req.on("close", () => {
      clearInterval(heartbeat);
      notificationSubscribers.delete(subscriber);
    });
  });
  app.get("/api/my-notifications", requireAuth, async (req, res) => {
    try {
      const payload = await buildUserNotifications(req.user);
      res.json(payload);
    } catch {
      res.json({
        pendingFemaleRequestsCount: 0,
        approvedFemaleRequestsCount: 0,
        pendingMaleHireRequestsCount: 0,
        unreadCount: 0,
        items: []
      });
    }
  });
  app.post("/api/my-notifications/read", requireAuth, async (req, res) => {
    try {
      const notificationId = typeof req.body?.notificationId === "string" ? req.body.notificationId.trim() : "";
      const markAll = Boolean(req.body?.all);
      if (markAll) {
        const current = await buildUserNotifications(req.user);
        await markUserNotificationsRead(
          req.user.id,
          current.items.map((i) => i.id)
        );
      } else if (notificationId) {
        await markUserNotificationsRead(req.user.id, [notificationId]);
      }
      const updated = await buildUserNotifications(req.user);
      res.json(updated);
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A." });
    }
  });
  app.get("/api/admin/overview", requireAuth, requireAdmin, async (req, res) => {
    try {
      await enforceCommissionDeadlines();
      const [
        studentsRes,
        teachersRes,
        worksRes,
        ordersRes,
        allReviews,
        workCategoriesMap,
        profilesMap,
        teacherProfilesMap,
        femaleRequests,
        maleHireRequests
      ] = await Promise.all([
        supabase.from("users").select("id, username, full_name, phone, major, role, is_banned, created_at").eq("role", "student").order("created_at", { ascending: false }),
        supabase.from("users").select("id, username, full_name, phone, major, role, is_banned, created_at").eq("role", "teacher").order("created_at", { ascending: false }),
        supabase.from("works").select("*").order("created_at", { ascending: false }),
        supabase.from("orders").select("*").order("created_at", { ascending: false }),
        getAllReviews(),
        getWorkCategoriesMap(),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        getFemaleRequests(),
        getMaleHireRequests()
      ]);
      if (studentsRes.error || teachersRes.error || worksRes.error || ordersRes.error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645 \u0645\u0646 Supabase." });
        return;
      }
      const leadTeacher = isLeadTeacher(req.user, teacherProfilesMap);
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      const allStudents = (studentsRes.data ?? []).filter((st) => isRealStudentAccount(st)).map((st) => {
        const prof = resolveStudentProfile(st, profilesMap);
        return {
          ...st,
          gender: prof.gender,
          specialty: prof.specialty,
          alias_name: prof.alias_name
        };
      });
      const allTeachers = (teachersRes.data ?? []).map((t) => ({
        ...t,
        teacher_specialty: teacherProfilesMap[t.id]?.specialty || t.major,
        is_lead_teacher: isLeadTeacher(t, teacherProfilesMap)
      }));
      const realStudentIds = new Set(allStudents.map((s) => s.id));
      const allWorks = (worksRes.data ?? []).filter((w) => !w.user_id || realStudentIds.has(w.user_id) || !String(w.user_id).startsWith("demo-student-")).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
        is_demo: false
      }));
      const rawOrders = ordersRes.data ?? [];
      const studentMap = new Map(allStudents.map((s) => [s.id, s]));
      const workMap = new Map(allWorks.map((w) => [w.id, w]));
      const reviewedIds = new Set(allReviews.map((r) => r.order_id));
      const scopedStudents = deptScope ? allStudents.filter((s) => doesDepartmentMatch(deptScope, [s.major, s.specialty])) : allStudents;
      const scopedWorks = deptScope ? allWorks.filter((w) => {
        const owner = studentMap.get(w.user_id);
        return doesDepartmentMatch(deptScope, [w.category, owner?.major, owner?.specialty]);
      }) : allWorks;
      const scopedOrdersRaw = deptScope ? rawOrders.filter((row) => {
        const w = workMap.get(row.work_id);
        const owner = w ? studentMap.get(w.user_id) : void 0;
        return doesDepartmentMatch(deptScope, [w?.category, owner?.major, owner?.specialty]);
      }) : rawOrders;
      let completedRevenue = 0;
      let pendingRevenue = 0;
      const scopedOrders = scopedOrdersRaw.map((row) => {
        const work = workMap.get(row.work_id);
        const owner = work ? studentMap.get(work.user_id) : void 0;
        const price = Number(work?.price) || 0;
        if (isDeliveredStatus(row.status)) {
          completedRevenue += price;
        } else if (row.status === "\u062C\u062F\u064A\u062F" || row.status === "\u0642\u064A\u062F \u0627\u0644\u062A\u0646\u0641\u064A\u0630") {
          pendingRevenue += price;
        }
        return {
          ...normalizeOrderRow(row),
          student_id: work?.user_id || "",
          student_name: owner?.full_name || work?.student_name || "",
          student_phone: owner?.phone || (work && "student_phone" in work ? String(work.student_phone || "") : ""),
          has_review: reviewedIds.has(row.id)
        };
      }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const scopedHireRequests = (deptScope ? maleHireRequests.filter((h) => {
        const st = studentMap.get(h.student_id);
        return doesDepartmentMatch(deptScope, [st?.major, st?.specialty, h.student_specialty]);
      }) : maleHireRequests).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const scopedFemaleRequests = deptScope ? femaleRequests.filter((f) => {
        const st = studentMap.get(f.student_id);
        return doesDepartmentMatch(deptScope, [st?.major, st?.specialty, f.student_specialty]);
      }) : femaleRequests;
      const scopedReviews = allReviews.filter((rev) => {
        if (!deptScope) return true;
        const w = workMap.get(rev.work_id);
        const owner = w ? studentMap.get(w.user_id) : void 0;
        return doesDepartmentMatch(deptScope, [w?.category, owner?.major, owner?.specialty]);
      }).map((rev) => {
        const w = workMap.get(rev.work_id);
        return {
          ...rev,
          work_title: w?.title || "\u0639\u0645\u0644 \u0645\u0646\u0634\u0648\u0631",
          student_name: w?.student_name || ""
        };
      });
      const todayKey = getYemenDateKey();
      const studentsTodayCount = scopedStudents.filter((s) => getYemenDateKey(s.created_at) === todayKey).length;
      const newRequestsCount = scopedOrders.filter((o) => o.status === "\u062C\u062F\u064A\u062F").length + scopedHireRequests.filter((h) => h.status === "\u062C\u062F\u064A\u062F").length + scopedFemaleRequests.filter((f) => f.status === "pending_teacher").length;
      const completedRequestsCount = scopedOrders.filter((o) => isDeliveredStatus(o.status)).length + scopedHireRequests.filter((h) => h.status === "\u0645\u0642\u0628\u0648\u0644").length + scopedFemaleRequests.filter((f) => f.status === "student_accepted").length;
      const cancelledRequestsCount = scopedOrders.filter((o) => o.status === "\u0645\u0644\u063A\u064A").length + scopedHireRequests.filter((h) => h.status === "\u0645\u0639\u062A\u0630\u0631").length + scopedFemaleRequests.filter((f) => f.status === "teacher_rejected" || f.status === "student_declined").length;
      res.json({
        stats: {
          studentsCount: scopedStudents.length,
          teachersCount: allTeachers.length,
          worksCount: scopedWorks.length,
          ordersCount: scopedOrders.length,
          reviewsCount: scopedReviews.length,
          completedRevenue,
          pendingRevenue,
          studentsTodayCount,
          newRequestsCount,
          completedRequestsCount,
          cancelledRequestsCount
        },
        isLeadTeacher: leadTeacher,
        departmentScope: deptScope,
        students: scopedStudents,
        teachers: req.user?.role === "owner" || leadTeacher ? allTeachers : [],
        works: scopedWorks,
        orders: scopedOrders,
        hireRequests: scopedHireRequests,
        reviews: scopedReviews
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u0645\u064A\u0644 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645." });
    }
  });
  app.delete("/api/admin/demo-works", requireAuth, requireAdmin, async (req, res) => {
    try {
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (getTeacherDepartmentScope(req.user, teacherProfilesMap)) {
        res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u0642\u0637." });
        return;
      }
      const current = await getDemoWorks();
      const deletedCount = current.length;
      await saveDemoWorks([]);
      res.json({ ok: true, deletedCount });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u062A\u062C\u0631\u064A\u0628\u064A\u0629." });
    }
  });
  app.patch("/api/admin/works/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description, price, category } = req.body ?? {};
      const cleanTitle = typeof title === "string" ? title.trim() : "";
      const cleanDesc = typeof description === "string" ? description.trim() : "";
      const numericPrice = Number(price);
      const cleanCategory = typeof category === "string" ? normalizeCategoryName(category) : "";
      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0628\u064A\u0646 3 \u0648 120 \u062D\u0631\u0641\u0627\u064B." });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3e3) {
        res.status(400).json({ error: "\u0648\u0635\u0641 \u0627\u0644\u0639\u0645\u0644 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u064A\u0642\u0644 \u0639\u0646 10 \u0623\u062D\u0631\u0641." });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0633\u0639\u0631 \u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0631\u064A\u0627\u0644 \u0627\u0644\u064A\u0645\u0646\u064A." });
        return;
      }
      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (id.startsWith("demo-work-")) {
        const current = await getDemoWorks();
        const idx = current.findIndex((w) => w.id === id);
        if (idx === -1) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        if (deptScope && !doesDepartmentMatch(deptScope, [current[idx].category, current[idx].student_major])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u0639\u0645\u0644 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
        current[idx] = {
          ...current[idx],
          title: cleanTitle,
          description: cleanDesc,
          price: numericPrice,
          ...cleanCategory ? { category: cleanCategory } : {}
        };
        await saveDemoWorks(current);
        res.json({ work: current[idx] });
        return;
      }
      const [existingWorkRes, workCategoriesMap, profilesMap] = await Promise.all([
        supabase.from("works").select("id, user_id, category").eq("id", id).maybeSingle(),
        getWorkCategoriesMap(),
        getStudentProfilesMap()
      ]);
      if (!existingWorkRes.data) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (deptScope) {
        const { data: st } = await supabase.from("users").select("id, full_name, major").eq("id", existingWorkRes.data.user_id).maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        const effectiveCat = workCategoriesMap[id] || existingWorkRes.data.category;
        if (!doesDepartmentMatch(deptScope, [effectiveCat, st?.major, prof?.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u0639\u0645\u0644 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const updatePayload = {
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice
      };
      if (cleanCategory) {
        updatePayload.category = cleanCategory;
      }
      const { data: updated, error } = await updateWorkRecord(id, updatePayload);
      if (error || !updated) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u062A\u0639\u0630\u0631 \u062A\u0639\u062F\u064A\u0644\u0647." });
        return;
      }
      res.json({
        work: {
          ...updated,
          category: cleanCategory || workCategoriesMap[id] || updated.category,
          is_demo: false
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0645\u0644." });
    }
  });
  app.delete("/api/admin/reviews/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const allReviews = await getAllReviews();
        const targetRev = allReviews.find((r) => r.id === id);
        if (!targetRev) {
          res.status(404).json({ error: "\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const [demoWorks, workCategoriesMap, profilesMap] = await Promise.all([
          getDemoWorks(),
          getWorkCategoriesMap(),
          getStudentProfilesMap()
        ]);
        const demoWork = demoWorks.find((d) => d.id === targetRev.work_id);
        let workCat = demoWork?.category || "";
        let ownerMajor = demoWork?.student_major || "";
        let ownerSpecialty = "";
        if (!demoWork) {
          const { data: realW } = await supabase.from("works").select("user_id, category").eq("id", targetRev.work_id).maybeSingle();
          workCat = realW && (workCategoriesMap[targetRev.work_id] || realW.category) || "";
          if (realW?.user_id) {
            const { data: st } = await supabase.from("users").select("id, full_name, major").eq("id", realW.user_id).maybeSingle();
            ownerMajor = st?.major || "";
            ownerSpecialty = st ? resolveStudentProfile(st, profilesMap).specialty : "";
          }
        }
        if (!doesDepartmentMatch(deptScope, [workCat, ownerMajor, ownerSpecialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062D\u0630\u0641 \u062A\u0642\u064A\u064A\u0645 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const ok = await deleteReviewRecord(id);
      if (!ok) {
        res.status(404).json({ error: "\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u062A\u0639\u0630\u0631 \u062D\u0630\u0641\u0647." });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u062A\u0642\u064A\u064A\u0645." });
    }
  });
  app.delete("/api/admin/works/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (id.startsWith("demo-work-")) {
        const current = await getDemoWorks();
        const targetDemo = current.find((w) => w.id === id);
        if (!targetDemo) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        if (deptScope && !doesDepartmentMatch(deptScope, [targetDemo.category, targetDemo.student_major])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062D\u0630\u0641 \u0639\u0645\u0644 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
        const next = current.filter((w) => w.id !== id);
        await saveDemoWorks(next);
        res.json({ ok: true });
        return;
      }
      if (deptScope) {
        const [workRes, workCategoriesMap, profilesMap] = await Promise.all([
          supabase.from("works").select("id, user_id, category").eq("id", id).maybeSingle(),
          getWorkCategoriesMap(),
          getStudentProfilesMap()
        ]);
        if (!workRes.data) {
          res.status(404).json({ error: "\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const { data: st } = await supabase.from("users").select("id, full_name, major").eq("id", workRes.data.user_id).maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [workCategoriesMap[id] || workRes.data.category, st?.major, prof?.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062D\u0630\u0641 \u0639\u0645\u0644 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const { error } = await supabase.from("works").delete().eq("id", id);
      if (error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0645\u0646\u0634\u0648\u0631." });
        return;
      }
      await removeWorkCategoryExact(id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0645\u0646\u0634\u0648\u0631." });
    }
  });
  app.patch("/api/admin/students/:id/ban", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const isBanned = Boolean(req.body?.is_banned);
      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      if (!target || target.role !== "student") {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const { data: updated, error } = await supabase.from("users").update({ is_banned: isBanned }).eq("id", id).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
      if (error || !updated) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u062D\u0638\u0631." });
        return;
      }
      if (!isBanned) {
        const resolved = resolveStudentProfile(updated, profilesMap);
        if (resolved.commission_paused) {
          await saveStudentProfileExtra(id, { ...resolved, commission_paused: false });
        }
      }
      res.json({ student: updated });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628." });
    }
  });
  app.delete("/api/admin/students/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      if (!target || target.role !== "student") {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062D\u0630\u0641 \u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      await supabase.from("works").delete().eq("user_id", id);
      const { error } = await supabase.from("users").delete().eq("id", id);
      if (error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628." });
        return;
      }
      if (profilesMap[id]) {
        delete profilesMap[id];
        memoryProfilesMap = profilesMap;
        await writeStorageJson(STUDENT_PROFILES_META_PATH, profilesMap);
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628." });
    }
  });
  app.patch("/api/admin/students/:id/password", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u062A\u0642\u0644 \u0639\u0646 6 \u0623\u062D\u0631\u0641." });
        return;
      }
      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      if (!target || target.role !== "student") {
        res.status(404).json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const { error } = await supabase.from("users").update({ password: hashPassword(rawPassword) }).eq("id", id);
      if (error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631." });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631." });
    }
  });
  app.patch("/api/admin/orders/:id/status", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const status = typeof req.body?.status === "string" ? req.body.status.trim() : "";
      if (!ORDER_STATUSES.includes(status)) {
        res.status(400).json({ error: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
        return;
      }
      const [teacherProfilesMap, workCategoriesMap, profilesMap] = await Promise.all([
        getTeacherProfilesMap(),
        getWorkCategoriesMap(),
        getStudentProfilesMap()
      ]);
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (id.startsWith("demo-order-")) {
        const demoOrders = await getDemoOrders();
        const targetIdx = demoOrders.findIndex((o) => o.id === id);
        if (targetIdx === -1) {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const demoWorks = await getDemoWorks();
        const linkedWork2 = demoWorks.find((w) => w.id === demoOrders[targetIdx].work_id);
        if (deptScope && !doesDepartmentMatch(deptScope, [linkedWork2?.category, linkedWork2?.student_major])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u0637\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
        demoOrders[targetIdx] = { ...demoOrders[targetIdx], status };
        await saveDemoOrders(demoOrders);
        broadcastNotification({
          userIds: linkedWork2?.user_id ? [linkedWork2.user_id] : [],
          roles: ["owner", "teacher"],
          type: "order_status"
        });
        res.json({ order: demoOrders[targetIdx] });
        return;
      }
      if (deptScope) {
        const { data: orderRow } = await supabase.from("orders").select("id, work_id").eq("id", id).maybeSingle();
        if (!orderRow) {
          res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
          return;
        }
        const { data: workRow } = await supabase.from("works").select("user_id, category").eq("id", orderRow.work_id).maybeSingle();
        const { data: stRow } = workRow?.user_id ? await supabase.from("users").select("id, full_name, major").eq("id", workRow.user_id).maybeSingle() : { data: null };
        const prof = stRow ? resolveStudentProfile(stRow, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [workRow ? workCategoriesMap[orderRow.work_id] || workRow.category : "", stRow?.major, prof?.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u062F\u064A\u0644 \u0637\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const { data: updated, error } = await supabase.from("orders").update({ status }).eq("id", id).select("*").single();
      if (error || !updated) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628." });
        return;
      }
      const { data: linkedWork } = await supabase.from("works").select("user_id").eq("id", updated.work_id).maybeSingle();
      broadcastNotification({
        userIds: linkedWork?.user_id ? [linkedWork.user_id] : [],
        roles: ["owner", "teacher"],
        type: "order_status"
      });
      res.json({ order: normalizeOrderRow(updated) });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628." });
    }
  });
  app.post("/api/admin/teachers", requireAuth, requireAdmin, async (req, res) => {
    try {
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (req.user.role !== "owner" && !isLeadTeacher(req.user, teacherProfilesMap)) {
        res.status(403).json({ error: "\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0633\u0627\u062A\u0630\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u0642\u0637." });
        return;
      }
      const { full_name, major, specialty, phone, password } = req.body ?? {};
      const cleanName = typeof full_name === "string" ? full_name.trim() : "";
      const cleanMajor = typeof major === "string" ? normalizeCategoryName(major) : "";
      const cleanSpecialty = typeof specialty === "string" ? specialty.trim().slice(0, 80) : "";
      const cleanPhone = typeof phone === "string" ? phone.trim().slice(0, 25) : "";
      const rawPassword = typeof password === "string" ? password : "";
      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0633\u0645 \u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." });
        return;
      }
      if (!cleanMajor) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0630\u064A \u064A\u062F\u0631\u0633\u0647 \u0627\u0644\u0623\u0633\u062A\u0627\u0630 \u0644\u0631\u0628\u0637 \u0635\u0644\u0627\u062D\u064A\u0627\u062A\u0647 \u0628\u0647." });
        return;
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u0644\u0627 \u062A\u0642\u0644 \u0639\u0646 6 \u0623\u062D\u0631\u0641." });
        return;
      }
      const baseUsername = cleanName.replace(/\s+/g, "") || "teacher";
      const autoUsername = `${baseUsername}${crypto.randomInt(1e3, 999999)}`;
      const passwordHash = hashPassword(rawPassword);
      const { data: created, error } = await supabase.from("users").insert({
        username: autoUsername,
        full_name: cleanName,
        phone: cleanPhone,
        major: cleanMajor,
        password: passwordHash,
        role: "teacher",
        is_banned: false
      }).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
      if (error || !created) {
        res.status(500).json({ error: error?.message || "\u062A\u0639\u0630\u0631 \u0625\u0636\u0627\u0641\u0629 \u062D\u0633\u0627\u0628 \u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629." });
        return;
      }
      const effectiveSpecialty = cleanSpecialty || cleanMajor;
      await saveTeacherProfileExtra(created.id, {
        specialty: effectiveSpecialty,
        is_department_teacher: true
      });
      broadcastNotification({ roles: ["owner", "teacher"], type: "user_registered" });
      res.status(201).json({
        teacher: {
          ...created,
          teacher_specialty: effectiveSpecialty,
          is_lead_teacher: false
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629." });
    }
  });
  app.patch("/api/admin/teachers/:id/ban", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const isBanned = Boolean(req.body?.is_banned);
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (req.user.role !== "owner" && !isLeadTeacher(req.user, teacherProfilesMap)) {
        res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u0642\u0637." });
        return;
      }
      const { data: target } = await supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle();
      if (!target || target.role !== "teacher") {
        res.status(404).json({ error: "\u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (req.user.role !== "owner" && (target.id === req.user.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0639\u062F\u064A\u0644 \u062D\u0627\u0644\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629." });
        return;
      }
      const { data: updated, error } = await supabase.from("users").update({ is_banned: isBanned }).eq("id", id).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
      if (error || !updated) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
        return;
      }
      res.json({
        teacher: {
          ...updated,
          teacher_specialty: teacherProfilesMap[updated.id]?.specialty || updated.major,
          is_lead_teacher: isLeadTeacher(updated, teacherProfilesMap)
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
    }
  });
  app.patch("/api/admin/teachers/:id/major", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const cleanMajor = typeof req.body?.major === "string" ? normalizeCategoryName(req.body.major) : "";
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (req.user.role !== "owner" && !isLeadTeacher(req.user, teacherProfilesMap)) {
        res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u0642\u0637." });
        return;
      }
      if (!cleanMajor) {
        res.status(400).json({ error: "\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const { data: target } = await supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle();
      if (!target || target.role !== "teacher") {
        res.status(404).json({ error: "\u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (req.user.role !== "owner" && (target.id === req.user.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0639\u062F\u064A\u0644 \u0642\u0633\u0645 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629." });
        return;
      }
      const { data: updated, error } = await supabase.from("users").update({ major: cleanMajor }).eq("id", id).select("id, username, full_name, phone, major, role, is_banned, created_at").single();
      if (error || !updated) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0642\u0633\u0645 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
        return;
      }
      const existingMeta = teacherProfilesMap[id];
      await saveTeacherProfileExtra(id, {
        specialty: existingMeta?.specialty || cleanMajor,
        is_department_teacher: true
      });
      res.json({
        teacher: {
          ...updated,
          teacher_specialty: existingMeta?.specialty || cleanMajor,
          is_lead_teacher: false
        }
      });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062D\u062F\u064A\u062B \u0642\u0633\u0645 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
    }
  });
  app.delete("/api/admin/teachers/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (req.user.role !== "owner" && !isLeadTeacher(req.user, teacherProfilesMap)) {
        res.status(403).json({ error: "\u0647\u0630\u0647 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u0645\u0627\u0644\u0643 \u0648\u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u0642\u0637." });
        return;
      }
      const { data: target } = await supabase.from("users").select("id, full_name, major, role").eq("id", id).maybeSingle();
      if (!target || target.role !== "teacher") {
        res.status(404).json({ error: "\u0627\u0644\u0623\u0633\u062A\u0627\u0630 / \u0627\u0644\u0623\u0633\u062A\u0627\u0630\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (req.user.role !== "owner" && (target.id === req.user.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062D\u0630\u0641 \u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u0634\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629." });
        return;
      }
      const { error } = await supabase.from("users").delete().eq("id", id);
      if (error) {
        res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
        return;
      }
      if (teacherProfilesMap[id]) {
        delete teacherProfilesMap[id];
        memoryTeacherProfilesMap = teacherProfilesMap;
        await writeStorageJson(TEACHER_PROFILES_META_PATH, teacherProfilesMap);
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0623\u0633\u062A\u0627\u0630." });
    }
  });
  app.get("/api/my-commissions", requireAuth, async (req, res) => {
    try {
      await enforceCommissionDeadlines();
      const list = await getCommissions();
      const mine = (Array.isArray(list) ? list : []).filter((c) => c.student_id === req.user.id).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json({ commissions: mine });
    } catch {
      res.json({ commissions: [] });
    }
  });
  app.post("/api/my-commissions/:id/receipt", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const receiptUrl = typeof req.body?.receipt_url === "string" ? req.body.receipt_url.trim() : "";
      if (!receiptUrl || !isSafeHttpUrl(receiptUrl)) {
        res.status(400).json({ error: "\u0631\u0627\u0628\u0637 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const list = await getCommissions();
      const idx = list.findIndex((c) => c.id === id && c.student_id === req.user.id);
      if (idx === -1) {
        res.status(404).json({ error: "\u0633\u062C\u0644 \u0627\u0644\u0646\u0633\u0628\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      if (list[idx].status === "confirmed") {
        res.status(400).json({ error: "\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u062F\u0641\u0639 \u0647\u0630\u0647 \u0627\u0644\u0646\u0633\u0628\u0629 \u0645\u0633\u0628\u0642\u0627\u064B." });
        return;
      }
      list[idx] = {
        ...list[idx],
        receipt_url: receiptUrl,
        receipt_uploaded_at: (/* @__PURE__ */ new Date()).toISOString(),
        status: "receipt_uploaded"
      };
      await saveCommissions(list);
      broadcastNotification({
        userIds: [req.user.id],
        roles: ["owner", "teacher"],
        type: "commission_receipt_uploaded"
      });
      res.json({ commission: list[idx] });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0635\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644." });
    }
  });
  app.get("/api/admin/commissions", requireAuth, requireAdmin, async (req, res) => {
    try {
      await enforceCommissionDeadlines();
      const [list, profilesMap, teacherProfilesMap, studentsRes] = await Promise.all([
        getCommissions(),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        supabase.from("users").select("id, full_name, major, is_banned").eq("role", "student")
      ]);
      const studentMap = new Map((studentsRes.data || []).map((s) => [s.id, s]));
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      const scopedList = deptScope ? list.filter((c) => {
        const st = studentMap.get(c.student_id);
        const prof = st ? resolveStudentProfile(st, profilesMap) : profilesMap[c.student_id];
        return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty]);
      }) : list;
      const enriched = scopedList.map((c) => {
        const st = studentMap.get(c.student_id);
        const prof = profilesMap[c.student_id];
        const isPaused = Boolean(st?.is_banned) || Boolean(prof?.commission_paused);
        return {
          ...c,
          student_name: st?.full_name || c.student_name,
          student_is_paused: isPaused
        };
      }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json({ commissions: enriched });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0633\u062C\u0644 \u0646\u0633\u0628 \u0627\u0644\u0645\u0648\u0642\u0639." });
    }
  });
  app.patch("/api/admin/commissions/:id/confirm", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getCommissions(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) {
        res.status(404).json({ error: "\u0633\u062C\u0644 \u0627\u0644\u0646\u0633\u0628\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const studentId = list[idx].student_id;
      const { data: stCheck } = await supabase.from("users").select("id, full_name, major, is_banned").eq("id", studentId).maybeSingle();
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope) {
        const prof = stCheck ? resolveStudentProfile(stCheck, profilesMap) : profilesMap[studentId];
        if (!doesDepartmentMatch(deptScope, [stCheck?.major, prof?.specialty])) {
          res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0623\u0643\u064A\u062F \u0646\u0633\u0628\u0629 \u0637\u0627\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
          return;
        }
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      list[idx] = {
        ...list[idx],
        status: "confirmed",
        confirmed_at: nowIso,
        confirmed_by: req.user.full_name
      };
      await saveCommissions(list);
      const nowMs = Date.now();
      const hasOtherOverdue = list.some(
        (c) => c.id !== id && c.student_id === studentId && c.status === "pending" && Number.isFinite(new Date(c.due_at).getTime()) && nowMs >= new Date(c.due_at).getTime()
      );
      if (!hasOtherOverdue && stCheck) {
        const prof = resolveStudentProfile(stCheck, profilesMap);
        if (prof.commission_paused || stCheck.is_banned) {
          await supabase.from("users").update({ is_banned: false }).eq("id", studentId);
          await saveStudentProfileExtra(studentId, { ...prof, commission_paused: false });
        }
      }
      broadcastNotification({
        userIds: [studentId],
        roles: ["owner", "teacher"],
        type: "commission_confirmed"
      });
      res.json({ commission: { ...list[idx], student_is_paused: hasOtherOverdue } });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639." });
    }
  });
  app.patch("/api/admin/commissions/:id/suspend", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getCommissions(),
        getTeacherProfilesMap(),
        getStudentProfilesMap()
      ]);
      const target = list.find((c) => c.id === id);
      if (!target) {
        res.status(404).json({ error: "\u0633\u062C\u0644 \u0627\u0644\u0646\u0633\u0628\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const { data: stRow } = await supabase.from("users").select("id, full_name, major, is_banned").eq("id", target.student_id).maybeSingle();
      if (!stRow) {
        res.status(404).json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const prof = resolveStudentProfile(stRow, profilesMap);
      const deptScope = getTeacherDepartmentScope(req.user, teacherProfilesMap);
      if (deptScope && !doesDepartmentMatch(deptScope, [stRow.major, prof.specialty])) {
        res.status(403).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628 \u062E\u0627\u0631\u062C \u0642\u0633\u0645\u0643." });
        return;
      }
      const currentlyPaused = Boolean(stRow.is_banned) || Boolean(prof.commission_paused);
      const nextPaused = typeof req.body?.paused === "boolean" ? req.body.paused : !currentlyPaused;
      await supabase.from("users").update({ is_banned: nextPaused }).eq("id", target.student_id);
      await saveStudentProfileExtra(target.student_id, { ...prof, commission_paused: nextPaused });
      broadcastNotification({
        userIds: [target.student_id],
        roles: ["owner", "teacher"],
        type: "commission_account_pause"
      });
      res.json({ ok: true, paused: nextPaused, student_id: target.student_id });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0625\u064A\u0642\u0627\u0641 \u0627\u0644\u062D\u0633\u0627\u0628." });
    }
  });
  app.get("/api/admin/export-sql", requireAuth, requireOwner, async (_req, res) => {
    try {
      const sqlStr = (val) => {
        if (val === null || val === void 0) return "null";
        const clean = String(val).replace(/\0/g, "");
        return `'${clean.replace(/'/g, "''")}'`;
      };
      const sqlBool = (val) => val ? "true" : "false";
      const sqlNum = (val) => {
        const n = Number(val);
        return Number.isFinite(n) ? String(n) : "0";
      };
      const [usersRes, worksRes, ordersRes, allReviews, workCategoriesMap, avatarMap] = await Promise.all([
        supabase.from("users").select("*").order("created_at", { ascending: true }),
        supabase.from("works").select("*").order("created_at", { ascending: true }),
        supabase.from("orders").select("*").order("created_at", { ascending: true }),
        getAllReviews(),
        getWorkCategoriesMap(),
        getAvatarMap()
      ]);
      const usersList = (usersRes.data ?? []).filter(
        (u) => u.role !== "student" || isRealStudentAccount(u)
      );
      const userIdSet = new Set(usersList.map((u) => String(u.id)));
      const worksList = (worksRes.data ?? []).filter((w) => userIdSet.has(String(w.user_id))).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category
      }));
      const workIdSet = new Set(worksList.map((w) => String(w.id)));
      const ordersList = (ordersRes.data ?? []).filter((o) => workIdSet.has(String(o.work_id))).map((o) => normalizeOrderRow(o));
      const orderIdSet = new Set(ordersList.map((o) => String(o.id)));
      const reviewsList = allReviews.filter(
        (r) => workIdSet.has(String(r.work_id)) && orderIdSet.has(String(r.order_id)) && userIdSet.has(String(r.student_id))
      );
      const generatedAt = (/* @__PURE__ */ new Date()).toISOString();
      const lines = [
        "-- ============================================================================",
        "-- GTI-Market Full Database Schema + Live Data Export for supabase.com",
        `-- Supabase Project URL: ${SUPABASE_URL}`,
        `-- Generated At: ${generatedAt}`,
        `-- Counts => users: ${usersList.length}, works: ${worksList.length}, orders: ${ordersList.length}, reviews: ${reviewsList.length}`,
        "-- \u0627\u0646\u0633\u062E \u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u0643\u0627\u0645\u0644\u0627\u064B \u0648\u0627\u0644\u0635\u0642\u0647 \u0641\u064A SQL Editor \u062F\u0627\u062E\u0644 \u0645\u0648\u0642\u0639 supabase.com \u062B\u0645 \u0627\u0636\u063A\u0637 Run",
        "-- ============================================================================",
        "",
        getSetupSql().trim(),
        "",
        "-- ============================================================================",
        "-- 2) \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646 (users: \u0627\u0644\u0637\u0644\u0627\u0628 \u0648\u0627\u0644\u0623\u0633\u0627\u062A\u0630\u0629 \u0648\u0627\u0644\u0645\u0627\u0644\u0643)",
        "-- ============================================================================"
      ];
      for (const u of usersList) {
        const lastName = typeof u.last_name === "string" ? u.last_name : "";
        const avatarUrl = typeof u.avatar_url === "string" && u.avatar_url ? u.avatar_url : avatarMap[u.id] || "";
        lines.push(
          `insert into public.users (id, username, full_name, last_name, phone, major, avatar_url, password, role, is_banned, created_at) values (${sqlStr(u.id)}, ${sqlStr(u.username)}, ${sqlStr(u.full_name)}, ${sqlStr(lastName)}, ${sqlStr(u.phone || "")}, ${sqlStr(u.major || "")}, ${sqlStr(avatarUrl)}, ${sqlStr(u.password)}, ${sqlStr(u.role)}, ${sqlBool(u.is_banned)}, ${sqlStr(u.created_at || generatedAt)}) on conflict (id) do update set username = excluded.username, full_name = excluded.full_name, last_name = excluded.last_name, phone = excluded.phone, major = excluded.major, avatar_url = excluded.avatar_url, password = excluded.password, role = excluded.role, is_banned = excluded.is_banned;`
        );
      }
      lines.push(
        "",
        "-- ============================================================================",
        "-- 3) \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0648\u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0629 (works)",
        "-- ============================================================================"
      );
      for (const w of worksList) {
        lines.push(
          `insert into public.works (id, user_id, student_name, title, description, price, category, image_url, file_url, created_at) values (${sqlStr(w.id)}, ${sqlStr(w.user_id)}, ${sqlStr(w.student_name)}, ${sqlStr(w.title)}, ${sqlStr(w.description)}, ${sqlNum(w.price)}, ${sqlStr(w.category)}, ${sqlStr(w.image_url || "")}, ${sqlStr(w.file_url || "")}, ${sqlStr(w.created_at || generatedAt)}) on conflict (id) do update set user_id = excluded.user_id, student_name = excluded.student_name, title = excluded.title, description = excluded.description, price = excluded.price, category = excluded.category, image_url = excluded.image_url, file_url = excluded.file_url;`
        );
      }
      lines.push(
        "",
        "-- ============================================================================",
        "-- 4) \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0644\u0628\u0627\u062A (orders)",
        "-- ============================================================================"
      );
      for (const o of ordersList) {
        lines.push(
          `insert into public.orders (id, work_id, work_title, buyer_name, buyer_phone, buyer_address, message, status, created_at) values (${sqlStr(o.id)}, ${sqlStr(o.work_id)}, ${sqlStr(o.work_title)}, ${sqlStr(o.buyer_name)}, ${sqlStr(o.buyer_phone)}, ${sqlStr(o.buyer_address || "")}, ${sqlStr(o.message || "")}, ${sqlStr(o.status || "\u062C\u062F\u064A\u062F")}, ${sqlStr(o.created_at || generatedAt)}) on conflict (id) do update set work_id = excluded.work_id, work_title = excluded.work_title, buyer_name = excluded.buyer_name, buyer_phone = excluded.buyer_phone, buyer_address = excluded.buyer_address, message = excluded.message, status = excluded.status;`
        );
      }
      lines.push(
        "",
        "-- ============================================================================",
        "-- 5) \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A (reviews)",
        "-- ============================================================================"
      );
      for (const r of reviewsList) {
        lines.push(
          `insert into public.reviews (id, work_id, order_id, student_id, reviewer_name, rating, comment, created_at) values (${sqlStr(r.id)}, ${sqlStr(r.work_id)}, ${sqlStr(r.order_id)}, ${sqlStr(r.student_id)}, ${sqlStr(r.reviewer_name)}, ${sqlNum(r.rating)}, ${sqlStr(r.comment || "")}, ${sqlStr(r.created_at || generatedAt)}) on conflict (id) do update set rating = excluded.rating, comment = excluded.comment;`
        );
      }
      lines.push("");
      res.json({
        sql: lines.join("\n"),
        supabaseUrl: SUPABASE_URL,
        stats: {
          usersCount: usersList.length,
          worksCount: worksList.length,
          ordersCount: ordersList.length,
          reviewsCount: reviewsList.length
        },
        generatedAt
      });
    } catch {
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0645\u0644\u0641 SQL \u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639." });
    }
  });
  app.get("/api", (_req, res) => {
    res.json({ ok: true, service: "GTI-Market API" });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "\u0645\u0633\u0627\u0631 API \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
  });
  return app;
}
async function startServer() {
  const app = await createApp();
  if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(
      /* @vite-ignore */
      vitePkg
    );
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  const deadlineTimer = setInterval(() => {
    enforceCommissionDeadlines().catch(() => {
    });
  }, 60 * 1e3);
  if (typeof deadlineTimer.unref === "function") {
    deadlineTimer.unref();
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GTI-Market server running on port ${PORT}`);
  });
}
var isDirectEntry = typeof process.argv[1] === "string" && typeof import.meta?.url === "string" && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (!process.env.VERCEL && isDirectEntry) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

// vercel-handler.ts
var appPromise = null;
function restoreOriginalApiUrl(rawUrl) {
  const url = rawUrl || "/api";
  try {
    const parsed = new URL(url, "http://localhost");
    const vercelPath = parsed.searchParams.get("__vercel_path");
    if (vercelPath !== null) {
      parsed.searchParams.delete("__vercel_path");
      const cleanPath = vercelPath.replace(/^\/+/, "");
      const qs = parsed.searchParams.toString();
      return `/api${cleanPath ? `/${cleanPath}` : ""}${qs ? `?${qs}` : ""}`;
    }
    if (parsed.pathname === "/api/index" || parsed.pathname === "/api/index.ts" || parsed.pathname === "/api/index.mjs") {
      const qs = parsed.searchParams.toString();
      return `/api${qs ? `?${qs}` : ""}`;
    }
    return url;
  } catch {
    return url;
  }
}
async function handler(req, res) {
  req.url = restoreOriginalApiUrl(req.url);
  let app;
  try {
    if (!appPromise) {
      appPromise = createApp().catch((err) => {
        appPromise = null;
        throw err;
      });
    }
    app = await appPromise;
  } catch (err) {
    console.error("Vercel API initialization error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "\u062A\u0639\u0630\u0631 \u062A\u0634\u063A\u064A\u0644 \u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0646\u0635\u0629\u060C \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u062C\u062F\u062F\u0627\u064B." }));
    }
    return;
  }
  await new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      res.removeListener("finish", done);
      res.removeListener("close", done);
      resolve();
    };
    res.once("finish", done);
    res.once("close", done);
    try {
      app(
        req,
        res,
        (err) => {
          if (!res.headersSent) {
            if (err) {
              console.error("Vercel API request error:", err);
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json; charset=utf-8");
              res.end(JSON.stringify({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639 \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645." }));
            } else {
              res.statusCode = 404;
              res.setHeader("Content-Type", "application/json; charset=utf-8");
              res.end(JSON.stringify({ error: "\u0645\u0633\u0627\u0631 API \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." }));
            }
          }
          done();
        }
      );
    } catch (err) {
      console.error("Vercel API dispatch error:", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639 \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645." }));
      }
      done();
    }
  });
}
export {
  handler as default,
  restoreOriginalApiUrl
};
