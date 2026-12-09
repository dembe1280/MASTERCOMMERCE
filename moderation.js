/* Community safety checks. These catch the obvious problems before a post is saved.
   No word list is perfect, so learners can also report posts and moderators can remove them.
   You can add or remove words in BLOCKED below. */

const BLOCKED = new Set([
  "fuck", "fucker", "fucking", "fuk", "motherfucker", "shit", "bullshit", "bitch", "bastard", "asshole",
  "dick", "dickhead", "cock", "pussy", "cunt", "whore", "slut", "prick", "wanker", "twat", "piss",
  "nigger", "nigga", "kaffir", "kaffer", "coolie", "faggot", "fag", "retard", "retarded",
  "kak", "naai", "poes", "fokof", "isifebe", "porn", "porno", "nude", "nudes", "sex", "sexy", "rape", "rapist",
]);

const RESERVED_NAMES = ["admin", "moderator", "mastercommerce", "staff", "support", "official", "owner", "team"];

const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

function squash(word) {
  return word.replace(/(.)\1+/g, "$1"); // "fuuuck" -> "fuck"
}

const BLOCKED_SQUASHED = new Set(Array.from(BLOCKED, squash));

function tokens(text) {
  let t = String(text).toLowerCase();
  // "f u c k" or "f.u.c.k" -> "fuck"
  t = t.replace(/\b(?:[a-z][\s._*-]){2,}[a-z]\b/g, (m) => m.replace(/[\s._*-]/g, ""));
  t = t.replace(/[013457@$!]/g, (c) => LEET[c] || c);
  return t.split(/[^a-z]+/).filter(Boolean).map(squash);
}

export function hasBadLanguage(text) {
  return tokens(text).some((w) => BLOCKED_SQUASHED.has(w));
}

const PHONE = /(?:\+27|0027|\b0)[\s().-]*[1-9]\d[\s().-]*\d{3}[\s().-]*\d{4}\b/;
const ID_NUMBER = /\b\d{13}\b/;
const EMAIL = /[a-z0-9._%+-]+\s?(?:@|\(at\)|\[at\])\s?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;
const LINK = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|co\.za|net|org|io|me|ly|gl|xyz|info|site)\b/i;
const CONTACT = /\b(?:dm|inbox|pm)\s+me\b|\badd\s+me\b|\b(?:whats\s?app|telegram|snap(?:chat)?|insta(?:gram)?|tiktok|facebook)\s*(?:me|number|no\.?|id|handle|:|@)/i;

/* Returns { ok: true } or { ok: false, reason } where reason is safe to show to the learner. */
export function checkText(text) {
  const t = String(text || "");
  if (hasBadLanguage(t)) return { ok: false, reason: "Please keep it respectful. That language is not allowed here." };
  if (EMAIL.test(t) || PHONE.test(t) || ID_NUMBER.test(t) || LINK.test(t) || CONTACT.test(t)) {
    return { ok: false, reason: "For your safety, please do not share phone numbers, ID numbers, emails, links or ways to contact you outside Mastercommerce." };
  }
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length > 25 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.8) {
    return { ok: false, reason: "Please do not write everything in capital letters." };
  }
  if (/(.)\1{9,}/.test(t)) return { ok: false, reason: "Please remove the repeated characters." };
  return { ok: true };
}

export function checkDisplayName(name, { staff = false } = {}) {
  const n = String(name || "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9]$/.test(n)) {
    return { ok: false, reason: "Use 3 to 20 letters or numbers. Spaces, dots, dashes and underscores are fine in the middle." };
  }
  if (hasBadLanguage(n) || EMAIL.test(n) || PHONE.test(n) || LINK.test(n)) {
    return { ok: false, reason: "Please choose a different name." };
  }
  if (!staff && RESERVED_NAMES.some((r) => n.toLowerCase().replace(/[^a-z]/g, "").includes(r))) {
    return { ok: false, reason: "That name is reserved. Please choose a different one." };
  }
  return { ok: true };
}

/* tidy text before saving: remove hidden control characters, limit blank lines */
export function clean(text) {
  return String(text || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
