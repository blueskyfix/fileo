// Lancer : node scripts/test-new-year-card.mjs (Node 22.18+ lit le TypeScript directement)
import assert from "node:assert/strict";
import { cardFromHash, cardToHash, formatCountdown, greetingYear, secondsUntilOpen } from "../src/features/new-year/lib/card.ts";
import { cardPalette, PALETTES, splitName, wrapText } from "../src/features/new-year/lib/draw-card.ts";

const standard = "Message par défaut";
const card = { to: "Zoé & Paul", from: "Émile #1", message: "Santé + joie = 100% 🎉", openYear: 2027 };
assert.deepEqual(cardFromHash(cardToHash(card, standard), standard), card);
assert.equal(cardToHash({ to: "Amina ", from: "Horatio", message: standard, openYear: 0 }, standard), "#to=Amina&from=Horatio");
assert.deepEqual(cardFromHash("#to=Zoé", standard), { to: "Zoé", from: "", message: standard, openYear: 0 });
assert.equal(cardFromHash("#to=A&message=", standard).message, "");
assert.equal(cardFromHash("", standard), null);
assert.equal(cardFromHash("#main-content", standard), null);
assert.equal(cardFromHash(`#to=${"a".repeat(500)}`, standard).to.length, 40);

assert.equal(greetingYear(new Date(2026, 11, 31)), 2027);
assert.equal(greetingYear(new Date(2027, 0, 1)), 2027);

for (const open of ["", "abc", "1", "20271", "-2027"]) {
  assert.equal(cardFromHash(`#to=A&open=${open}`, standard).openYear, 0);
}
assert.equal(secondsUntilOpen(0, new Date(2026, 11, 31)), 0);
assert.equal(secondsUntilOpen(2027, new Date(2026, 11, 31, 23, 59, 59)), 1);
assert.equal(secondsUntilOpen(2027, new Date(2027, 0, 1)), 0);
assert.equal(formatCountdown(5 * 3600 + 42 * 60 + 9), "05:42:09");

const fits = (line) => line.length <= 5;
assert.deepEqual(wrapText("un deux trois", fits), ["un", "deux", "trois"]);
assert.deepEqual(wrapText("abcdefgh ij", fits), ["abcde", "fgh", "ij"]);
assert.deepEqual(wrapText("", fits), []);
assert.deepEqual(splitName("Sephora"), ["Sephora"]);
assert.deepEqual(splitName("Jean-Baptiste"), ["Jean-", "Baptiste"]);
assert.deepEqual(splitName("La famille Nguend"), ["La famille", "Nguend"]);
assert.deepEqual(splitName("Christopherson"), ["Christopherson"]);
const drawn = Array.from({ length: 800 }, (_, index) => cardPalette({ to: `Prénom${index}`, from: "Horatio", message: standard }));
for (const palette of PALETTES) {
  const count = drawn.filter((value) => value === palette).length;
  assert.ok(count > 60 && count < 140, `répartition des couleurs : ${count}`);
}
for (let index = 0; index < 50; index++) {
  const typed = { to: `Prénom${index} `, from: " Horatio", message: `Vœu ${index}\n`, openYear: 2027 };
  assert.equal(cardPalette(typed), cardPalette(cardFromHash(cardToHash(typed, standard), standard)));
}
console.log("OK");
