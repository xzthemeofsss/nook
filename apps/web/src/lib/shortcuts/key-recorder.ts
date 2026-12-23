import { isComposing } from "@/lib/is-composing";
import { codeKey, eventKey } from "./key-combo";

const MODIFIER_KEYS = new Set([
  "Shift",
  "Meta",
  "Control",
  "Alt",
  "CapsLock",
  "OS",
  "Fn",
  "Hyper",
  "Super",
]);

const IGNORED_KEYS = new Set(["Escape", "Unidentified", "Dead", "Process"]);

type RecordableKeyEvent = Pick<
  KeyboardEvent,
  | "key"
  | "code"
  | "metaKey"
  | "ctrlKey"
  | "altKey"
  | "shiftKey"
  | "isComposing"
  | "keyCode"
>;

const isAlphanumeric = (key: string) => /^[a-z0-9]$/i.test(key);
const isPrintableAscii = (key: string) => /^[\x21-\x7e]$/.test(key);

export function keyboardEventToCombo(
  event: RecordableKeyEvent,
  isMac: boolean,
): string | null {
  if (isComposing(event as KeyboardEvent)) return null;
  if (MODIFIER_KEYS.has(event.key) || IGNORED_KEYS.has(event.key)) return null;

  const mod = isMac ? event.metaKey : event.ctrlKey;
  const ctrl = isMac ? event.ctrlKey : false;
  const alt = event.altKey;
  let shift = event.shiftKey;

  let key: string;
  if (
    shift &&
    !mod &&
    !ctrl &&
    !alt &&
    event.key.length === 1 &&
    isPrintableAscii(event.key) &&
    !isAlphanumeric(event.key)
  ) {
    // Shifted punctuation like "?" matches without an explicit shift prefix.
    key = event.key.toLowerCase();
    shift = false;
  } else if (shift && (mod || ctrl || alt)) {
    key = codeKey(event.code) ?? eventKey(event);
  } else {
    key = eventKey(event);
  }

  if (!key) return null;

  const parts: string[] = [];
  if (mod) parts.push("mod");
  if (ctrl) parts.push("ctrl");
  if (alt) parts.push("alt");
  if (shift) parts.push("shift");
  parts.push(key);
  return parts.join("+");
}

export function isPlainSequenceCandidate(combo: string): boolean {
  return /^[a-z0-9]$/.test(combo);
}
