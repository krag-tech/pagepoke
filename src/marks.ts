// Marks what can be clicked and changed. Only while editing on your computer, never on the published site.
export const DEV = import.meta.env.DEV;
const mark = (name: string) => (where: string) => (DEV ? { [`data-${name}`]: where } : {});
export const [ed, item, photo, part] = [mark('edit'), mark('item'), mark('photo'), mark('part')];
/** A link whose target is chosen from a list. */
export const goes = (where: string, to: string) => (DEV ? { 'data-goes': where, 'data-to': to } : {});
