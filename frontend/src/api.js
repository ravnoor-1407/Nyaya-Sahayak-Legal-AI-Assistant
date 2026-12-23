// Session persists across tab refreshes (sessionStorage), clears when tab closes
let inMemoryToken = "";
try {
  inMemoryToken = sessionStorage.getItem("ns-token") || "";
  localStorage.removeItem("ns-token");
  localStorage.removeItem("ns-user");
} catch (_) {}

const API_BASE = (import.meta.env && import.meta.env.VITE_API_URL) ? import.meta.env.VITE_API_URL.replace(/\/$/, "") : "";

export function getToken() {
  return inMemoryToken;
}

export function setToken(token) {
  inMemoryToken = token || "";
  try {
    if (inMemoryToken) {
      sessionStorage.setItem("ns-token", inMemoryToken);
    } else {
      sessionStorage.removeItem("ns-token");
    }
  } catch (_) {}
}

function headers(extra, skipAuth) {
  const h = { ...(extra || {}) };
  const t = getToken();
  if (t && !skipAuth) h.Authorization = "Bearer " + t;
  return h;
}

export async function getJSON(path) {
  const r = await fetch(API_BASE + path, { headers: headers() });
  if (!r.ok) {
    const err = new Error("HTTP " + r.status);
    err.status = r.status;
    throw err;
  }
  return r.json();
}

export async function chat(question, lang, history = [], follow_up = null) {
  // Questions from the Home page live preview are not saved to an account.
  const preview =
    typeof window !== "undefined" && window.location.pathname === "/";
  const payload = { question, lang, history };
  if (follow_up) payload.follow_up = follow_up;
  const r = await fetch(API_BASE + "/api/chat", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }, preview),
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

export function sendFeedback(up) {
  return fetch(API_BASE + "/api/feedback", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ up }),
  }).catch(() => {});
}

async function post(path, body) {
  const r = await fetch(API_BASE + path, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await r.json();
  } catch (e) {
    /* ignore */
  }
  if (!r.ok) {
    const err = new Error("HTTP " + r.status);
    err.status = r.status;
    err.code = typeof data.detail === "string" ? data.detail : "error";
    throw err;
  }
  return data;
}

export const apiRegister = (name, email, password) =>
  post("/api/auth/register", { name, email, password });
export const apiLogin = (email, password, name) =>
  post("/api/auth/login", { email, password, name });
export const apiMe = () => getJSON("/api/auth/me");
export const apiLogout = () =>
  fetch(API_BASE + "/api/auth/logout", { method: "POST", headers: headers() }).catch(() => {});

// Real-time Email Verification & Google Auth
export const apiSendEmailOtp = (email, name) =>
  post("/api/auth/email-otp/send", { email, name });
export const apiVerifyEmailOtp = (email, code, name) =>
  post("/api/auth/email-otp/verify", { email, code, name });
export const apiGoogleAuth = (credential, email, name, access_token = null) =>
  post("/api/auth/google", { credential, access_token, email, name });

// Legal Drafting Studio and Document Analysis
export const draftDocument = (doc_type, inputs, lang = "en") =>
  post("/api/draft", { doc_type, inputs, lang });

export const analyzeDocument = (text, lang = "en") =>
  post("/api/analyze-doc", { text, lang });

export const analyzeDocumentFile = async (file, lang = "en") => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("lang", lang);

  const res = await fetch(API_BASE + "/api/analyze-doc-file", {
    method: "POST",
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || err.error || "File analysis failed");
  }
  return res.json();
};

export const submitContact = async (inquiry) => {
  try {
    return await post("/api/contact", inquiry);
  } catch (err) {
    // Do not pretend a failed inquiry was delivered to the server — clearly mark as offline draft
    const draftRef = "LOCAL-" + Math.random().toString(36).substring(2, 6).toUpperCase();
    try {
      const list = JSON.parse(localStorage.getItem("ns_contact_inquiries") || "[]");
      list.unshift({ ticket_id: draftRef, ...inquiry, ts: Date.now(), delivered: false });
      localStorage.setItem("ns_contact_inquiries", JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
    return {
      ok: false,
      ticket_id: draftRef,
      message: "Could not reach the server. Your inquiry was saved only on this device — please send via Gmail/email below.",
      timestamp: Date.now() / 1000,
      offline: true,
    };
  }
};
