export const NOTES = Array.from({ length: 88 }, (_, i) => 21 + i);
export const sharp = (note: number) => [1, 3, 6, 8, 10].includes(note % 12);
export const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);
export function keyboard(start: number, end: number) {
  let whites = 0;
  return NOTES.filter(n => n >= start && n <= end).map(note => {
    const black = sharp(note);
    const position = black ? whites : whites++ + .5;
    return { note, black, position };
  });
}
