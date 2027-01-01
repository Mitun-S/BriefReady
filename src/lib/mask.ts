// The same rules run again on the server. tests/mask_cases.json checks both.
const EMAIL = /[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu;
const PHONE =
  /(?<![\p{L}\p{N}_₹$€£])(?<!\d[.,])(?<!rs )(?<!rs\. )(?![0-5]\d{4}\s?-\s?\d{5}(?!\d))\+?\(?\d(?:[\s().-]{0,2}\d){9,13}(?![\p{L}\p{N}_]|,\d)/giu;

export function mask(text: string): string {
  return text.replace(EMAIL, "[email hidden]").replace(PHONE, "[phone hidden]");
}

export function countHidden(text: string): number {
  return (mask(text).match(/\[(?:email|phone) hidden\]/g) ?? []).length;
}
