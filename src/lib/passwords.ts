import { randomInt } from "crypto";

// Same word list and format as scripts/set-passwords.mjs. Keep them in step.
const WORDS = [
  "lotus", "river", "mango", "temple", "garden", "lamp", "peace", "light", "flower", "tiger",
  "moon", "star", "rain", "cloud", "hill", "lake", "bell", "rose", "jasmine", "neem",
  "banyan", "coconut", "parrot", "peacock", "elephant", "sunrise", "ocean", "valley", "silver", "golden",
  "harvest", "candle", "conch", "kolam", "veena", "flute", "drum", "honey", "ginger", "pepper",
];

// Convenor: word-1234-word. District accounts: three words + 4 digits.
export function makePassword(role: "convenor" | "operator" | "admin"): string {
  const pick = () => WORDS[randomInt(WORDS.length)];
  const digits = String(randomInt(10000)).padStart(4, "0");
  return role === "convenor" ? `${pick()}-${digits}-${pick()}` : `${pick()}-${pick()}-${pick()}-${digits}`;
}
