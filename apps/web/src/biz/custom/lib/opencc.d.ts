// opencc-js ships types for its entry points but not for the per-locale and
// per-dictionary modules exposed through its "./*" export.
declare module 'opencc-js/from/cn' {
  import type { DictGroup } from 'opencc-js/core';
  const groups: readonly DictGroup[];
  export default groups;
}
declare module 'opencc-js/to/tw' {
  import type { DictGroup } from 'opencc-js/core';
  const groups: readonly DictGroup[];
  export default groups;
}
declare module 'opencc-js/dict/TWPhrases' {
  /** "source replacement|source replacement" pairs. */
  const dict: string;
  export default dict;
}
