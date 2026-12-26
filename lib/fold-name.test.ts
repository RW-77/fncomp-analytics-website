import assert from "node:assert/strict"
import { it } from "node:test"

import { foldName } from "./fold-name"

it("matches a name written with look-alike letters", () => {
  assert.equal(foldName("Krаez"), "kraez") // Cyrillic а
  assert.equal(foldName("Dоlzeur"), "dolzeur") // Cyrillic о
  assert.equal(foldName("havok pixie bää!"), "havok pixie baa!")
})

it("leaves other alphabets alone", () => {
  assert.equal(foldName("frxzify ヤ"), "frxzify ヤ")
})
