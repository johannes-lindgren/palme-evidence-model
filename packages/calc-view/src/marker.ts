/**
 * The one colour that says "look here": a marker's yellow, fading out. A value that just changed is marked with it,
 * and so is the box a link went to.
 */
export const marker = (alpha: number): string => `rgba(255, 213, 79, ${alpha})`
