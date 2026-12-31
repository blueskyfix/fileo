// Lancer : node scripts/test-new-year-card.mjs (Node 22.18+ lit le TypeScript directement)
import assert from "node:assert/strict";
import { cardFromHash, cardToHash, greetingYear } from "../src/features/new-year/lib/card.ts";
import { splitName, wrapText } from "../src/features/new-year/lib/draw-card.ts";

const standard = "Message par défaut";
const card = { to: "Zoé & Paul", from: "Émile #1", message: "Santé + joie = 100% 🎉" };
assert.deepEqual(cardFromHash(cardToHash(card, standard), standard), card);
assert.equal(cardToHash({ to: "Amina ", from: "Horatio", message: standard }, standard), "#to=Amina&from=Horatio");
assert.deepEqual(cardFromHash("#to=Zoé", standard), { to: "Zoé", from: "", message: standard });
assert.equal(cardFromHash("#to=A&message=", standard).message, "");
assert.equal(cardFromHash("", standard), null);
assert.equal(cardFromHash("#main-content", standard), null);
assert.equal(cardFromHash(`#to=${"a".repeat(500)}`, standard).to.length, 40);

assert.equal(greetingYear(new Date(2026, 11, 31)), 2027);
assert.equal(greetingYear(new Date(2027, 0, 1)), 2027);

const fits = (line) => line.length <= 5;
assert.deepEqual(wrapText("un deux trois", fits), ["un", "deux", "trois"]);
assert.deepEqual(wrapText("abcdefgh ij", fits), ["abcde", "fgh", "ij"]);
assert.deepEqual(wrapText("", fits), []);
assert.deepEqual(splitName("Sephora"), ["Sephora"]);
assert.deepEqual(splitName("Jean-Baptiste"), ["Jean-", "Baptiste"]);
assert.deepEqual(splitName("La famille Nguend"), ["La famille", "Nguend"]);
assert.deepEqual(splitName("Christopherson"), ["Christopherson"]);
console.log("OK");
