/** Loads the OpenCC dictionaries on demand and runs the conversion chain. */
import { ConverterFactory } from 'opencc-js/core';
import fromCn from 'opencc-js/from/cn';
import toTw from 'opencc-js/to/tw';
import twPhrases from 'opencc-js/dict/TWPhrases';
import { PhraseTable, replacePhrases, shopTerms, type Replacement } from '@sid-tools/biz/utility';

const toTraditional = ConverterFactory(fromCn);
const toTaiwanVariants = ConverterFactory(toTw);
const phrases = new PhraseTable().load(twPhrases);
const phrasesWithShop = new PhraseTable().load(twPhrases).load(shopTerms);

export interface ConvertOptions {
  /** Replace mainland vocabulary with Taiwanese usage. */
  vocabulary: boolean;
  shopTerms: boolean;
  /** Write 臺 as 台. */
  plainTai: boolean;
  skip: ReadonlySet<string>;
}

export function convert(
  text: string,
  options: ConvertOptions,
): { text: string; replacements: Replacement[] } {
  let out = toTraditional(text);
  let replacements: Replacement[] = [];
  if (options.vocabulary) {
    const result = replacePhrases(out, options.shopTerms ? phrasesWithShop : phrases, options.skip);
    out = result.text;
    replacements = result.replacements;
  }
  out = toTaiwanVariants(out);
  if (options.plainTai) out = out.replace(/臺/g, '台');
  return { text: out, replacements };
}
