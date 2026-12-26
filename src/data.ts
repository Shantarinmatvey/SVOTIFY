export type Track = { id: string; title: string };
export const url = (id: string) => "https://www.youtube.com/watch?v=" + id;
export function normalize(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
}
export const unsafe = (s: string) =>
  /(?:^| )(?:убей(?:те)?|убивай(?:те)?|расстреляй(?:те)?|уничтожь(?:те)?|бей(?:те)?|сожги(?:те)?|призываю убивать|kill|shoot|murder)(?: |$)/u.test(
    normalize(s),
  );
export function score(text: string, q: string) {
  const alias = (s: string) =>
    normalize(s.replace(/\.(?=\p{L})/gu, ""))
      .replace(/(?:svo|cbo|свo|cво)/g, "сво")
      .replace(/remix/g, "ремикс")
      .replace(/cover/g, "кавер");
  const t = alias(text),
    words = alias(q).split(" ");
  if (!words.every((w) => t.includes(w))) return -1;
  return (
    (t.includes(words.join(" ")) ? 10 : 0) +
    words.filter((w) => t.split(" ").includes(w)).length
  );
}

export const thumbnail = (id: string) =>
  "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
