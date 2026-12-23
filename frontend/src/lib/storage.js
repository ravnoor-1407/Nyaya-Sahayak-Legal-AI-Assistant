// Lightweight client-side persistence helpers for Bookmarks, Saved Drafts, Notice Deadlines, and .ics export

const BOOKMARKS_KEY = "ns_bookmarks";
const DRAFTS_KEY = "ns_saved_drafts";
const DEADLINES_KEY = "ns_deadlines";

function readList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (_) {}
}

// --- Bookmarked Legal Sections ---
export function getBookmarks() {
  return readList(BOOKMARKS_KEY);
}

export function isBookmarked(label) {
  return readList(BOOKMARKS_KEY).some((b) => b.label === label);
}

export function toggleBookmark(item) {
  const list = readList(BOOKMARKS_KEY);
  const exists = list.some((b) => b.label === item.label);
  const next = exists
    ? list.filter((b) => b.label !== item.label)
    : [{ label: item.label, title: item.title || "", text: (item.text || "").slice(0, 600), savedAt: Date.now() }, ...list].slice(0, 50);
  writeList(BOOKMARKS_KEY, next);
  return !exists;
}

export function removeBookmark(label) {
  const next = readList(BOOKMARKS_KEY).filter((b) => b.label !== label);
  writeList(BOOKMARKS_KEY, next);
  return next;
}

// --- Saved Legal Drafts ---
export function getSavedDrafts() {
  return readList(DRAFTS_KEY);
}

export function saveDraftLocal(draftObj) {
  const id = draftObj.id || "draft_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  const entry = {
    id,
    docType: draftObj.docType || "fir",
    title: draftObj.title || "Legal Draft",
    text: (draftObj.text || "").slice(0, 15000),
    savedAt: Date.now(),
  };
  const next = [entry, ...readList(DRAFTS_KEY).filter((d) => d.id !== id)].slice(0, 30);
  writeList(DRAFTS_KEY, next);
  return entry;
}

export function removeSavedDraft(id) {
  const next = readList(DRAFTS_KEY).filter((d) => d.id !== id);
  writeList(DRAFTS_KEY, next);
  return next;
}

// --- Notice Deadlines ---
export function getDeadlines() {
  return readList(DEADLINES_KEY).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
}

export function addDeadline(deadlineObj) {
  const id = "dl_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  const entry = {
    id,
    title: deadlineObj.title || "Legal Notice Deadline",
    dueDate: deadlineObj.dueDate, // YYYY-MM-DD
    notes: (deadlineObj.notes || "").slice(0, 500),
    category: deadlineObj.category || "notice",
    createdAt: Date.now(),
  };
  const next = [entry, ...readList(DEADLINES_KEY)].slice(0, 30);
  writeList(DEADLINES_KEY, next);
  return entry;
}

export function removeDeadline(id) {
  const next = readList(DEADLINES_KEY).filter((d) => d.id !== id);
  writeList(DEADLINES_KEY, next);
  return next;
}

// --- Private Case Timeline & Evidence Locker ---
const CASES_KEY = "ns_cases";

export function getCases() {
  return readList(CASES_KEY).sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}

export function saveCaseLocal(caseObj) {
  const id = caseObj.id || "case_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  const entry = {
    id,
    title: caseObj.title || "Untitled Legal Matter",
    category: caseObj.category || "General",
    oppositeParty: caseObj.oppositeParty || "",
    refNumber: caseObj.refNumber || "",
    events: Array.isArray(caseObj.events) ? caseObj.events : [],
    evidence: Array.isArray(caseObj.evidence) ? caseObj.evidence : [],
    notes: caseObj.notes || "",
    createdAt: caseObj.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  const next = [entry, ...readList(CASES_KEY).filter((c) => c.id !== id)].slice(0, 20);
  writeList(CASES_KEY, next);
  return entry;
}

export function removeCaseLocal(id) {
  const next = readList(CASES_KEY).filter((c) => c.id !== id);
  writeList(CASES_KEY, next);
  return next;
}

// --- 1-Click .ics Calendar Reminder Download ---
function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatIcsDate(dateStr) {
  const d = new Date(dateStr + "T09:00:00");
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

function escIcs(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function downloadIcsReminder({ title, dueDate, description = "" }) {
  const dt = formatIcsDate(dueDate);
  if (!dt) return false;
  const endObj = new Date(dueDate + "T09:00:00");
  endObj.setDate(endObj.getDate() + 1);
  const dtEnd = `${endObj.getFullYear()}${pad2(endObj.getMonth() + 1)}${pad2(endObj.getDate())}`;
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const uid = `nyayasahayak-${Date.now()}@nyayasahayak.app`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NyayaSahayak//Legal Deadline Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;VALUE=DATE:${dt}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escIcs(title)}`,
    `DESCRIPTION:${escIcs(description + "\\nGenerated by NyayaSahayak. Free legal aid helpline: 15100.")}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escIcs("Reminder (1 day left): " + title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "Legal_Deadline";
  a.href = url;
  a.download = `${safeName}_${dueDate}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
