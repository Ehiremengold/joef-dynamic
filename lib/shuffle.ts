import { plainText } from "./richText";

/**
 * Each pupil's own order of a test's questions and options, so classmates
 * can't share "number 12 is B". Worked out from the test and the pupil
 * (orderSeed), so a pupil gets the same order every time they open their
 * sitting (a refresh doesn't reshuffle) and their answer review afterwards
 * shows it again; the answers are still recorded against the test's own
 * question and option numbers, so marking doesn't change at all.
 *
 * Shuffling stays off where it would change the meaning:
 *  - options that point at other options ("All of the above", "Both A and
 *    C") keep that question's options in their order;
 *  - questions that point at a passage, a poem or other questions ("Read the
 *    passage… questions 1 to 5") keep the whole test in its order.
 */

/** For one sitting: the test's question numbers in the order shown, and each question's options likewise. */
export type SittingOrder = { questions: number[]; options: number[][] };

type Shuffleable = {
  questions: { text: string; options: string[] }[];
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
};

/**
 * Options whose meaning depends on the others being where they are: "All of
 * the above", "None of these", "Both A and C", "Option B", "Either", "Neither".
 */
const REFERS_TO_OPTIONS =
  /\b(all|none|any|both|neither|either)\s+of\s+(the\s+)?(above|below|these|them|those|the\s+options|the\s+answers|the\s+following)\b|^\s*(both|either|neither)\b|\b[a-e]\s*(,|and|&|or)\s*[a-e]\b|\boptions?\s+[a-e]\b/i;

/** Shared material a group of questions leans on. */
const MATERIAL = "passage|extract|excerpt|poem|stanza|story|comprehension|text|diagram|table|figure|graph|chart|map|picture|information|letter|speech|dialogue";

/**
 * Question text that leans on shared material ("Read the passage", "the
 * diagram below", "According to the poem") or on other questions' numbers.
 * "The passage of a bill" or "a rite of passage" doesn't count.
 */
const REFERS_TO_OTHERS = new RegExp(
  [
    `\\b(read|study|look at|use|according to|in|from|refer to)\\s+the\\s+(${MATERIAL})\\b(?!\\s+of\\b)`,
    `\\bthe\\s+(${MATERIAL})\\s+(above|below)\\b`,
    `\\b(above|below|following)\\s+(${MATERIAL})\\b`,
    `\\bquestions?\\s+\\d+`,
    `\\b(previous|next|last)\\s+question\\b`,
    `\\bquestion\\s+above\\b`,
  ].join("|"),
  "i"
);

export const optionsReferToEachOther = (options: string[]): boolean =>
  options.some((o) => REFERS_TO_OPTIONS.test(plainText(o)));

export const questionsReferToEachOther = (questions: { text: string }[]): boolean =>
  questions.some((q) => REFERS_TO_OTHERS.test(plainText(q.text)));

/** A repeatable stream of numbers in [0, 1) from a text seed (xmur3 into mulberry32). */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0..n-1, shuffled (Fisher-Yates), or in order when `on` is false. */
function order(n: number, on: boolean, next: () => number): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  if (!on) return list;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** What a pupil's order is worked out from: the test and the pupil (candidates likewise). */
export const orderSeed = (examId: string, takerId: string): string => `${examId}:${takerId}`;

/** The order a pupil is shown the test in (see the top of this file); `seed` is orderSeed's. */
export function sittingOrder(exam: Shuffleable, seed: string): SittingOrder {
  const next = seeded(seed);
  const questions = order(
    exam.questions.length,
    exam.shuffleQuestions && !questionsReferToEachOther(exam.questions),
    next
  );
  const options = exam.questions.map((q) => order(q.options.length, exam.shuffleOptions && !optionsReferToEachOther(q.options), next));
  return { questions, options };
}
