// Player names use letters from other alphabets that look like Latin ones:
// "Krаez" has a Cyrillic а. Folding both a name and what was typed lets a
// search find it.
const LOOKALIKES: Record<string, string> = {
  // Cyrillic
  а: "a",
  в: "b",
  е: "e",
  і: "i",
  к: "k",
  м: "m",
  н: "h",
  о: "o",
  р: "p",
  с: "c",
  т: "t",
  у: "y",
  х: "x",
  // Greek
  α: "a",
  β: "b",
  η: "n",
  ι: "i",
  κ: "k",
  ν: "v",
  ο: "o",
  ρ: "p",
  τ: "t",
  // Latin letters with no plain form of their own
  đ: "d",
  ı: "i",
  ł: "l",
  ø: "o",
  ǃ: "!",
}

export function foldName(name: string): string {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  return [...plain].map((letter) => LOOKALIKES[letter] ?? letter).join("")
}
