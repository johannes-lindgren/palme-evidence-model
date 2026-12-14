/**
 * An equation written in words: two short symbols with an operator between them ("pF / (pF + W)", "x = n").
 * Descriptions are words only; the maths is drawn from the calculation. Used by the checks over texts and views.
 */
export const EQUATION = /(?:^|[\s(])[A-Za-zα-ω]{1,3}\s*[/=×÷·*]\s*\(?\s*[A-Za-zα-ω]{1,3}(?=[\s).,:;]|$)/
