import { languageConcepts } from './concepts';
import { hasPainException } from './pain-scope';

export type ReportContext = 'current' | 'historical_or_resolved' | 'other_person' | 'hypothetical' | 'suspected_condition' | 'non_asserted';
// People routinely omit apostrophes in phone typing ("dont", "havent").
// Treat that narrow orthographic normalization as the same polarity marker while
// preserving the original source text, offsets and evidence confirmation step.
export const uncertaintyCue = /\b(?:not\s+(?:really\s+|quite\s+|totally\s+|completely\s+|100%\s+)?(?:sure|certain)|unsure|uncertain|unclear(?:\s+(?:if|whether))?|unknown|maybe|(?<!like\s+i\s+|as\s+if\s+i\s+)might|may (?:have|be)|perhaps|possible|possibly|could (?:it |this )?be|don['’]?t know|do not know|don not know|dont know|do nt know|dunno|no (?:idea|clue)|not a clue|think i(?![^.!?;]{0,40}\b(?:positive\s+(?:home\s+)?pregnancy\s+test|missed\s+cycle)\b)|i think(?![^.!?;]{0,40}\b(?:positive\s+(?:home\s+)?pregnancy\s+test|missed\s+cycle)\b)|not convinced|feels? (?:a bit|kind of|sort of) like|(?:kind|sort) of feels?|wonder(?:ing)? (?:if|whether)|whether this (?:counts|is)|doubt(?:ing)?(?:\s+(?:if|whether|or))?|(?:hard|difficult) to (?:tell|say|determine|confirm|ascertain|verify)(?:\s+with\s+certainty)?|can(?:not|['’]?t) (?:tell|decide|confirm)|my guess)\b/i;
export const negationCue = /\b(?:no|not(?!\s+(?:(?:really|quite|totally|completely|100%)\s+)?(?:sure|certain|know\s+(?:if|whether))\b)|neither|nor|none|nope|nah|never|nothing|negative(?:\s+for)?|zero(?!\s+(?:air|oxygen|breath(?:ing)?|appetite(?:\s+left)?|hunger(?:\s+left)?|strength(?:\s+left)?|sensation|farts?|poops?|gas|flatus|stools?|bowel\s+movements?|scents?|smells?|odors?|olfaction|energy(?:\s+left)?|fresh\s+(?:veggies|vegetables|fruits?|greens)|(?:veggies|vegetables|fruits?)\b)\b)|without|deny|denied|denies|denying|absent|free of|don['’]?t|haven['’]?t|hasn['’]?t|didn['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t|dont|havent|hasnt|didnt|doesnt|isnt|arent|wasnt|werent|ledu|ledhu|kaadu|kaadhu)\b|(?<=^|[^\p{L}\p{N}])(?:లేదు|కాదు)(?=$|[^\p{L}\p{N}])/iu;
export const correctionCue = /\b(?:actually|correction|i meant|instead|scratch that|take that back|wait\s+no|wait|my mistake|sorry)\b/i;
export const doubleNegAffirm = (text: string) => {
  const clean = text.replaceAll('’', "'");
  return /\b(?:cannot|can't|couldn't|could not|never)\s+say\s+(?:that\s+)?(?:(?:i|we)\s+(?:have|had)|there\s+(?:is|are|was))\s+no\b/i.test(clean)
    || /\b(?:(?:i|we)\s+)?(?:certainly\s+|definitely\s+|honestly\s+)?(?:cannot|can't|couldn't|could not)\s+(?:say|claim|pretend)\s+(?:that\s+)?(?:i\s+am\s+|i'm\s+|we\s+are\s+)?free\s+of\b/i.test(clean)
    || /\b(?:(?:i|we)\s+)?(?:cannot|can't)\s+(?:honestly\s+)?say\s+(?:it(?:'s|\s+is)\s+)?(?:gone|over|resolved)\b/i.test(clean)
    || /\b(?:cannot|can't|do not|don't|did not|didn't|never)\s+(?:say|claim|deny)\b[^.!?;]{0,20}\b(?:(?:i|we)\s+(?:do not|don't|did not|didn't)\s+have|having)\b/i.test(clean)
    || /\b(?:do not|don't|cannot|can't|never)\s+deny\s+(?:having\s+|that\s+i\s+have\s+|any\s+)?\b/i.test(clean)
    || /\b(?:i\s+(?:definitely|certainly|clearly|still|obviously)?\s*(?:am|feel)|i'm|we\s+(?:definitely|certainly|clearly|still|obviously)?\s*are)\s+(?:definitely\s+|certainly\s+|clearly\s+|still\s+|obviously\s+)?not\s+(?:free\s+of|without)\b/i.test(clean)
    || /\b(?:definitely|certainly|clearly|still|obviously)\s+(?:(?:am|are|is)\s+)?not\s+(?:free\s+of|without)\b/i.test(clean)
    || /\b(?:far\s+from|by\s+no\s+means|hardly)\s+(?:being\s+)?(?:free\s+of|without|resolved|gone|cured)\b/i.test(clean)
    || /\b(?:not|never)\s+(?:at\s+all\s+|truly\s+|really\s+)?(?:free\s+of|without)\b/i.test(clean)
    || /\b(?:cannot|can't|couldn't|could not)\s+(?:honestly\s+|truly\s+|really\s+)?(?:say|claim|pretend|assert)\b[^.!?;]{0,55}\b(?:free\s+of|resolved|gone|over|stopped|subsided|abated|lessened|improved|cleared|disappeared)\b/i.test(clean)
    || /\brefuses?\s+to\s+(?:go\s+away|subside|stop|fade|clear|resolve|ease)\b/i.test(clean);
};
export const stripMannerWithout = (text: string) =>
  text
    .replace(/\bnot\s+(?:been\s+)?able\s+to\s+(?:pass\s+(?:stools?|gas|wind)|open\s+(?:my\s+)?mouth|control\s+(?:the\s+)?direction\s+of\s+(?:my\s+)?eyes|keep\s+(?:my\s+)?eyes?\s+pointed)\b/gi, ' unable_pred ')
    .replace(/\b(?:no|zero|(?:total|complete)\s+inability\s+to\s+pass|(?:absent|no)\s+passage\s+of)\s+(?:feces|fecal\s+stools?|stools?|bowel\s+movements?|poops?)\s+and\s+(?:(?:zero|no)\s+)?(?:gas|flatus|wind|farts?)\b/gi, ' unable_pass_stools_gas ')
    .replace(/\bneither\s+(?:fecal\s+)?(?:gas|flatus|stools?|bowel\s+movements?)\s+nor\s+(?:intestinal\s+)?(?:gas|flatus|stools?|bowel\s+movements?)\s+(?:have\s+)?passed\b/gi, ' unable_pass_stools_gas ')
    .replace(/\bneither\s+air\s+nor\s+words\s+(?:came|coming|got|getting|could\s+come)\s+out\b/gi, ' airway_laryngospasm ')
    .replace(/\b(?:sleep(?:ing)?|rest)(?:\s+(?:long|all|enough|full)\s+hours)?\s+(?:never|doesn['’]?t|does\s+not)\s+(?:refreshes?|leaves?)\s+(?:me\s+)?(?:rested|refreshed)?\b/gi, ' unrefreshing sleep ')
    .replace(/\bwithout\s+(?:any\s+)?swallowed\s+object\b/gi, ' ')
    .replace(/\bwithout\s+(?:major\s+)?diet(?:ary)?\s+changes?\b/gi, ' ')
    .replace(/\bwithout\s+(?:gaze|eye)\s+control\b/gi, ' ')
    .replace(/\bdespite\s+not\s+crying\b|\b(?:even\s+though|though|although|while)\s+(?:i(?:\s+am|'m)|im)\s+not\s+(?:sad|crying|depressed|upset)\b/gi, ' ')
    .replace(/\b(?:do\s+not|don['’]?t|dont|doesn['’]?t|doesnt)\s+(?:feel\s+like\s+(?:eating|touching\s+(?:any\s+)?food|meals?)|want\s+(?:to\s+eat|any\s+food|a\s+bite))\b/gi, ' poor_appetite_anorexia ')
    .replace(/\b(?:even\s+)?(?:when|while)\s+doing\s+nothing\b/gi, ' at rest ')
    .replace(/\bwithout\s+(?:preceding|prior)\s+(?:exertion|activity|effort|exercise)\b/gi, ' ')
    .replace(/\b(?:absent|lacking)\s+(?:appetite|hunger|olfaction)\b/gi, ' decreased_feature ')
    .replace(/\bwithout\s+(?:trying(?:\s+to\s+diet)?|dieting|eating\s+less|effort|(?:physical\s+)?(?:exertion|activity)|exercise|straining|walking|moving|exercising|(?:(?:prior|known|major)\s+)?(?:injury|trauma|warning)|changing\s+my\s+diet|stopping|interruption|pausing|taking\s+a\s+break|nosebleed|epistaxis|current\s+tobacco\s+use|vomiting(?:\s+yet)?|(?:any\s+|sufficient\s+|enough\s+)?(?:energy|strength)(?:\s+for\s+[a-z]+)?|(?:affecting|harming|bothering|involving|reaching)\s+(?:me|myself|us))\b/gi, ' ')
    .replace(/\bnot\s+(?:really\s+)?consistent\s+with\s+(?:my\s+)?normal(?:\s+cycle)?\b/gi, ' abnormal ')
    .replace(/\bnot\s+(?:just|solely)\s+(?:when\s+)?(?:walking|exertion|moving|exercising|climbing|eating)\b/gi, ' ')
    .replace(/\b(?:for\s+|with\s+)?no\s+(?:clear|obvious|apparent|known)\s+(?:reason|cause|explanation|trigger)\b/gi, ' ')
    .replace(/\bnever\s+(?:miss(?:ed|es|ing)?|skipp(?:ed|ing)|omitt(?:ed|ing))\b/gi, ' always ')
    .replace(/\bno\s+(?:any\s+)?(?:barrier\s+)?(?:protection|condoms?|contraception)|\bwithout\s+(?:any\s+)?(?:barrier\s+)?(?:protection|condoms?|contraception)\b/gi, ' unprotected ')
    .replace(/\b(?:zero|no)\s+(?:interest(?:\s+(?:in|to)\s+(?:eat|eating|food|dinner|lunch|breakfast|meals?))?|desire(?:\s+(?:for|to)\s+(?:eat|eating|food|dinner|lunch|breakfast))?|appetite(?:\s+left)?|hunger(?:\s+left)?|strength(?:\s+left)?|energy(?:\s+left)?|fresh\s+(?:veggies|vegetables|fruits?|greens)|(?:veggies|vegetables|fruits?)|scents?|smells?|odors?|gas|flatus|stools?|poops?|farts?)\b/gi, ' ');
export const hasNegationCue = (text: string) => negationCue.test(stripMannerWithout(text));
export const negatedResolution = (text:string) => /\b(?:(?:hasn'?t|has not|haven'?t|have not|isn'?t|is not|aren'?t|are not|wasn'?t|was not|weren'?t|were not|didn'?t|did not|can'?t|cannot|hasnt|havent|isnt|arent|wasnt|werent|didnt|cant)\s+(?:still\s+|ever\s+|yet\s+)?|(?:still|just)\s+not\s+(?:yet\s+)?|(?:never|not)\s+(?:completely\s+|truly\s+|really\s+|fully\s+)?)(?:shak(?:e|en)|kick(?:ed)?|get\s+rid\s+of|rid|stopped?(?!\s+(?:passing|producing|urinating|breathing|moving|eating|sleeping)\b)|resolved?|gone(?:\s+away)?|go\s+away|went\s+away|cleared?(?:\s+up)?|over|subsided?|disappeared?|ended?|abated?|improved?|eas(?:e|ed|es|ing)|lessen(?:ed|ing)?|reliev(?:e|ed|ing)|lift(?:ed)?|let\s+up|faded?|vanish(?:ed)?|settled?(?:\s+down)?)\b/i.test(text.replaceAll('’',"'"))
  || /\brefuses?\s+to\s+(?:go\s+away|subside|stop|fade|clear|resolve|ease)\b/i.test(text.replaceAll('’',"'"));
const resolvedCue = /\b(?:resolved|recovered|cleared up|no longer|stopped(?!\s+(?:passing|producing|urinating|breathing|moving|eating|sleeping)\b)|gone now|(?:is|has) gone|went away|(?:is|are|completely|totally|fully) over|not now|anymore|any more|disappeared|subsided|abated|faded(?!\s+(?:pale|pink|red|yellow|light|color|hue|look|rash)\b)|settled down)\b/i;
export const reportsResolution = (text:string) => resolvedCue.test(text) && !negatedResolution(text) && !doubleNegAffirm(text) && !/\bresolves?(?:\s+promptly)?\s+(?:once|when)\s+(?:i\s+)?(?:stop|rest)\b/i.test(text) && !/(?<!\b(?:lost|loss of|double|blurred)\s+)\b(?:smell|scents?|odors?|taste|appetite|hunger|hearing)\b[^.!?;]{0,20}\b(?:disappeared|vanished)\b/i.test(text);
const pastCue = /\b(?:used to|last (?:year|month|week|night|winter|summer|spring|autumn|november|december|january|february|march|april|may|june|july|august|september|october)|as a (?:child|teenager|teen|kid)|in (?:childhood|adolescence)|earlier in (?:adolescence|childhood|youth|college|school|life)|in the past|past\s+episodes?|previously|formerly|long ago|once had|history of|past history of|back in (?:19|20)\d\d|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|several|many|a few)\s+(?:years?|months?|weeks?|winters?|summers?|springs?|autumns?|decades?)\s+(?:ago|back|earlier|before)|(?:\byears?|decades?|months?)\s+(?:ago|back|earlier|before)|years?\s+earlier)\b/i;
const progressionComparisonCue = /\b(?:(?:far|much)?\s*less|more|worse|better|harder|easier)\s+than\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|a\s+few)?\s*(?:weeks?|days?|months?)\s+(?:ago|back)\b/i;
const pastDate = /\b(?:yesterday|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const hasPerfectOrDidNeg = /\b(?:haven'?t|havent|have not|hasn'?t|hasnt|has not|didn'?t|didnt|did not|never(?:\s+(?:had|have|has|experienced|felt|noticed|shown))?)\b/i;
const ongoingRecencySpan = /\b(?:(?:over|for|during|within|throughout|in)\s+(?:the\s+)?(?:last|past)\s+(?:few\s+|several\s+|\d+\s+|one\s+|two\s+|three\s+|four\s+|five\s+|six\s+|seven\s+|eight\s+|nine\s+|ten\s+)?(?:hours?|days?|weeks?|months?)|within\s+(?:the\s+)?last\s+(?:hour|day|week|month)|over\s+recent\s+(?:days?|weeks?|months?))\b/i;
const continuing = /\b(?:since|still|throughout|now|today|currently|this morning|tonight|at the moment|(?:have|has) had|ongoing|keeps?|won['’]?t go away)\b/i;

function initialClauses(sentence: string) {
  const protectedIntraAnd = /\b(?:neither\s+(?:gas|flatus|stools?|bowel\s+movements?|air)\s+nor\s+(?:intestinal\s+)?(?:gas|flatus|stools?|bowel\s+movements?|words)|rigors?\s+and\s+chills|chills\s+and\s+rigors?|ankles?\s+and\s+fingers|fingers\s+and\s+ankles?|jaw\s+pain\s+and\s+restriction\s+opening\s+(?:my\s+)?mouth|(?:inside\s+)?(?:my\s+)?(?:nose|nostrils?|nasal\s+passages?)\s+and\s+(?:(?:at\s+)?(?:the\s+)?(?:back\s+of\s+(?:my\s+)?|posterior\s+))?throat|(?:acute\s+)?intoxication\s+and\s+nausea|(?:abrupt\s+)?mood\s+swings\s+and\s+(?:heightened\s+)?irritability|early\s+satiety\s+and\s+(?:poor|decreased)\s+appetite|no\s+appetite\s+and\s+full\s+after\s+nibbles|nervousness\s+and\s+anxiety|eye\s+and\s+mouth|eyelids\s+and\s+eyeballs|nose\s+and\s+throat|throat\s+and\s+chest|worn\s+out\s+and\s+sore|arm\s+and\s+side\s+of\s+(?:my\s+)?face|exertion\s+and\s+stress|coming\s+and\s+going|puffiness\s+and\s+soft[\s-]tissue\s+edema|raw,\s+scratchy,\s+and\s+painful|mother\s+and\s+sister|mother\s+and\s+sibling|mom\s+and\s+brother|mom\s+and\s+sister|dad\s+and\s+sister|dad\s+and\s+brother|(?:positive|treated)\s+for\s+and\s+(?:cleared|cured)|squeak\s+and\s+wheeze|cheeks\s+and\s+tongue|eyelids\s+and\s+lips)\b/gi;
  const protectedCommaModifier = /,\s+(?=(?:making|preventing|impairing|blocking|restricting|improved|eased|coal[\s-]black|scratchy)\b)/gi;
  let maskedSentence = sentence.replace(protectedIntraAnd, m => m.replace(/\b(?:and|nor)\b/gi, tok => '_'.repeat(tok.length)).replace(/,/g, '_'));
  maskedSentence = maskedSentence.replace(protectedCommaModifier, m => '_' + m.slice(1));
  const teSplit = '(?:(?<=^|[\\s,;])(?:కానీ|మరియు|kaani|kani|mariyu)(?=$|[\\s,;]))';
  const conj = '(?<!-)\\b(?:and\\s+also|and|(?<!\\bnothing\\s+)but|however|(?<!\\beven\\s+|\\bas\\s+)though|although|nor|plus|alongside|along\\s+with|paired\\s+with|coexist(?:s|ed)?\\s+with|coexisting\\s+with|coexist(?:s|ed)?|accompan(?:y|ies|ied\\s+by)|(?:concurrently|simultaneously)\\s+with|together\\s+with|combined\\s+with|as\\s+well\\s+as|in\\s+addition\\s+to|whereas|while(?=\\s+(?:i|my|we|he|she|they|the\\s+room|room|everything|[^.!?;]{1,45}\\b(?:remain|is|are|stay)\\w*\\s+(?:absent|gone|missing|denied|not\\s+present))\\b))\\b(?!-)';
  const colonTag = ':(?!\\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied|not sure|unknown)\\b)';
  const splitter = new RegExp(`${conj}|${teSplit}|,|;|${colonTag}|—|--|((?:(?!${conj}|${teSplit}|${colonTag})(?:[^,;:\\r\\n—]|:(?=\\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied|not sure|unknown)\\b)))+)`, 'giu');
  const rawParts = [...maskedSentence.matchAll(splitter)]
    .filter(part => part[1])
    .map(part => ({ text: sentence.slice(part.index!, part.index! + part[0].length), index: part.index! }));

  const subRegex = /\b(?=(?:without|except|excluding|instead of|rather than|take that back|scratch that|actually\s+scratch\s+that|actually\s+i\s+meant|wait\s+actually|wait\s+no|(?<!\bright\s+)now\s+[a-z]+|only\s+[a-z]+|not\s+(?!now\b)[a-z]+|no\s+(?!now\b)[a-z]+|i\s+(?:only\s+)?have\s+[a-z]+)\b)|(?<=\b(?:yes|no)\b)\s+(?=(?:now\b|[a-z]+)\b)/i;

  const parts = rawParts.flatMap(part => {
    const pieces: { text: string; index: number }[] = [];
    let currentText = part.text, currentIndex = part.index;
    let searchOffset = 1;
    while (currentText) {
      const searchRegion = currentText.length > searchOffset ? currentText.slice(searchOffset) : '';
      const match = subRegex.exec(searchRegion);
      if (!match) {
        pieces.push({ text: currentText, index: currentIndex });
        break;
      }
      const matchIndex = searchOffset + match.index;
      const before = currentText.slice(0, matchIndex);
      const after = currentText.slice(matchIndex);
      const keepExceptionUnified = /^(?:except|excluding)\b/i.test(after)
        && (hasPainException(currentText) || uncertaintyCue.test(after) || /^(?:i (?:have|feel) )?no pain\b/i.test(before.trim()));
      const keepUncertainComparison = /^rather than\b/i.test(after)
        && uncertaintyCue.test(before)
        && languageConcepts.some(c => c.pattern.test(before))
        && languageConcepts.some(c => c.pattern.test(after));
      const keepNegatedResolution = /\b(?:has|have|had|is|are|am|was|were|do|does|did|can|could|will|would|shall|should|may|might|must|still|yet)\s*$/i.test(before)
        || /^not\s+(?:yet\s+|ever\s+|still\s+)?(?:stopped?|resolved?|gone|go\s+away|cleared?|over|subsided?|disappeared?|ended?|abated?|improved?|eas(?:e|ed|es|ing)|lessen(?:ed|ing)?|reliev(?:e|ed|ing)|lift(?:ed)?|let\s+up|faded?|vanish(?:ed)?|settled?)\b/i.test(after);
      const keepMannerUnified = /^without\b/i.test(after) && (
        !stripMannerWithout(after).trim() ||
        doubleNegAffirm(currentText) ||
        /\b(?:not|never|hardly|by\s+no\s+means|far\s+from(?:\s+being)?|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t)\s*$/i.test(before)
      );
      if (keepExceptionUnified || keepUncertainComparison || keepNegatedResolution || keepMannerUnified) {
        searchOffset = matchIndex + 1;
        continue;
      }
      if (before.trim() && (languageConcepts.some(c => c.pattern.test(before)) || (/^without\b/i.test(after) && (before.trim().split(/\s+/).length >= 2 || /\b(?:wheez(?:e|es|ing)|expectoration|dyspnea|rhinorrhea|diaphoresis|myalgia|edema|vertigo|emesis|vomiting|diarrhea|fever|chills|cough)\b/i.test(before))))) {
        pieces.push({ text: before, index: currentIndex });
        currentIndex += matchIndex;
        currentText = after;
        searchOffset = 1;
      } else {
        pieces.push({ text: currentText, index: currentIndex });
        break;
      }
    }
    return pieces;
  });

  return parts.flatMap(part => {
    const denial = /\bno\s+(?!now\b)([a-zA-Z\u0C00-\u0C7F]+(?:\s+[a-zA-Z\u0C00-\u0C7F]+){0,3})\b/i.exec(part.text);
    if (!denial) return [part];
    const prefix = part.text.slice(0, denial.index);
    const denialRemainder = part.text.slice(denial.index);
    if (!prefix.trim() || negationCue.test(prefix) || uncertaintyCue.test(prefix) ||
        !languageConcepts.some(concept => concept.pattern.test(prefix)) ||
        !languageConcepts.some(concept => concept.pattern.test(denialRemainder))) return [part];
    return [{ text: prefix, index: part.index },
      { text: denialRemainder, index: part.index + denial.index }];
  });
}

export function reportClauses(text:string) {
  const result:{quote:string;start:number;end:number;context:ReportContext;correction:boolean;uncertain:boolean;negative:boolean;negationStart:number|null;inheritedUncertainty?:boolean;trailingUncertain?:boolean}[]=[];
  const quotations = [...text.matchAll(/"[^"\r\n]*"|“[^”\r\n]*”|‘[^’\r\n]*’|(?<!\w)'(?:[^'\r\n]|(?<=\w)'(?=\w))*'(?!\w)/g)];
  for (const sentence of text.matchAll(/(?:[^.!?;]|\.(?=\d|,))+/g)) {
    let subject:'target'|'other'='target', negationStart:number|null=null, listNegScope=false;
    let hypothetical = false, sharedUncertainty = false, reportedSpeech = false;
    const educationalSentence = /\b(?:what are(?:\s+the)?\s+(?:[a-z]+\s+){0,3}(?:warning\s+)?(?:symptoms|signs|features)\s+of|what is (?:a |the )?(?:definition|meaning)\s+of|textbook symptoms|can you explain)\b/i.test(sentence[0])
      && !/\b(?:i\s+(?:have|feel|am|got)|my\s+(?:[a-z]+\s+){0,2}(?:hurts?|aches?|is|are|feels?)|right\s+now|currently)\b/i.test(sentence[0]);
    const firstClause = result.length;
    const rawListParts = initialClauses(sentence[0]);
    for(const [partIdx, part] of rawListParts.entries()) {
      const quote=part.text.trim(); if(!quote)continue;
      const start=sentence.index!+part.index+part.text.indexOf(quote), normalized=quote.toLowerCase().replaceAll('’',"'");
      const end = start + quote.length;
      const quoted = quotations.some(match => start < match.index! + match[0].length && end > match.index!);
      const previous = result.at(-1);
      if (!quoted && previous?.context === 'historical_or_resolved' && !previous.negative && !previous.uncertain &&
          !resolvedCue.test(previous.quote) && !hasNegationCue(previous.quote) && !uncertaintyCue.test(previous.quote) &&
          /^\s*and\s*$/i.test(text.slice(previous.end, start)) &&
          /^(?:i\s+)?still\s+have\s+(?:it|them)(?:\s+(?:right\s+now|now|today))?$/i.test(normalized) &&
          languageConcepts.filter(concept => concept.pattern.test(text.slice(sentence.index!, previous.end))).length === 1) {
        previous.context = 'current';
        previous.end = end;
        previous.quote = text.slice(previous.start, end);
        continue;
      }
      const firstPersonExposureOrCare = /\b(?:sex|sexual\s+(?:contact|encounters?|intercourse|exposure)|intercourse|(?:no|without)\s+protection|unprotected\s+(?:encounters?|sex|contacts?))\b[^.!?;]{0,45}\b(?:with\b[^.!?;]{0,35}\bpartners?|two\s+partners?|multiple\s+partners?)\b|\b(?:multiple|different|new|\d+)\s+(?:unprotected\s+)?sexual\s+partners?\b/i.test(normalized)
        || /\b(?:employment|work(?:ing)?|teach(?:ing)?|educator|care\s+for|childcare\s+worker)\b[^.!?;]{0,95}\bdaycare\b/i.test(normalized)
        || /\b(?:child|children|son|daughter|toddler|kid)\s+attends?\b[^.!?;]{0,40}\b(?:daycare|nursery|preschool)\b/i.test(normalized)
        || /\b(?:\d+|four|five|six|seven|eight|nine|ten)\s+(?:or\s+more\s+)?(?:people|relatives|family\s+members|roommates)\b|\blive\s+with\s+(?:\d+|four|five|six|seven|eight|nine|ten)\s+(?:or\s+more\s+)?(?:relatives|family|people|roommates)\b|\b(?:shar(?:e|ing)|live(?:\s+together)?\s+in)\s+(?:one|a|the)?\s*(?:[a-z]+\s+){0,2}(?:house|home|household|apartment)\b[^.!?;]{0,25}\bwith\s+(?:\d+|four|five|six|seven|eight|nine|ten)\s+(?:people|relatives|family\s+members|roommates)\b/i.test(normalized)
        || /\b(?:exposed(?:\s+daily|\s+every\s+\w+)?\s+to|around|near|(?:close\s+)?contact\s+with|passive\s+smok(?:ing|e)\s+from|secondhand\s+(?:cigarette\s+)?smoke\s+from)\b[^.!?;]{0,45}\b(?:roommate|housemate|flatmate|neighbor|neighbour|partner|coworker|colleague|cousin|friend|relative|family(?:\s+members?)?|acquaintance|someone)\b/i.test(normalized)
        || /\b(?:roommate|housemate|partner|spouse|husband|wife|family\s+members?|coworker)\b[^.!?;]{0,45}\b(?:blows?|smok(?:es?|ing)|puffs?)\b[^.!?;]{0,30}\bsmoke\b/i.test(normalized)
        || /\b(?:lactat(?:ion|ed|ing)|breastf(?:eed|eeding|ed)|nurs(?:e|ed|ing))\b[^.!?;]{0,40}\b(?:child|children|baby|babies|infant|son|daughter|toddler|newborn)\b/i.test(normalized)
        || (/\b(?:expecting\s+(?:a\s+|my\s+|our\s+)?(?:(?:first|second|third|\d+\w*)\s+)?(?:baby|child)|pregnancy|gestation\s+week|currently\s+pregnant|carrying\s+(?:a\s+|my\s+)?(?:baby|child))\b/i.test(normalized) && !/\b(?:wife|sister|friend|cousin|she|her|daughter|niece|coworker|neighbor|someone)\b/i.test(normalized))
        || /\b(?:sleep\s+apnea|paus(?:e|ing)\s+breathing|stop(?:ping|s)?\s+breathing)\b[^.!?;]{0,45}\b(?:wak(?:e|es|ing)|disturb(?:s|ing)?|scare[sd]?|alarm(?:s|ed|ing)?)\s+(?:my\s+)?(?:partner|spouse|husband|wife)\b|\bwaking\s+(?:my\s+)?(?:partner|spouse|husband|wife)(?:\s+up)?\b[^.!?;]{0,35}\b(?:i|my)\b/i.test(normalized)
        || /\b(?:partner|husband|wife|boyfriend|girlfriend|spouse)\b[^.!?;]{0,45}\b(?:intercourse|sexual|sex|hiv)\b|\b(?:sexual\s+exposure|intimate|intercourse|sex)\b[^.!?;]{0,65}\bhiv|\bhiv[\s-]*(?:\+|positive)\b[^.!?;]{0,40}\bpartner\b/i.test(normalized)
        || /\b(?:compared\s+(?:with|to)|unlike)\s+(?:the\s+)?(?:[a-z]+\s+)?(?:friends?|peers?|coworkers?|colleagues?|neighbors?|neighbours?|people|population|others?)\b/i.test(normalized);
      const anatomicalTheyAnaphora = previous?.context === 'current'
        && !/[.!?;]/.test(text.slice(previous.end, start))
        && /\b(?:eyes|ears|hands|feet|knees|ankles|legs|arms|lips|cheeks|lungs|sinuses|muscles|joints|fingers|toes|shoulders|wrists|ribs|lymph\s+nodes|tonsils|symptoms)\b/i.test(previous.quote)
        && /^they\s+(?:feel|look|are|seem|keep|remain|itch|water|ache|hurt|burn|throb|tingle|swell|get|improve|ease)\b/i.test(normalized);
      const clinicianDiagnosticTeam = /\b(?:they|doctors?|clinicians?|physicians?|specialists?|neurologists?|gastroenterologists?|cardiologists?)\s+(?:diagnosed|confirmed|found|prescribed|managed|treated|admitted|told\s+me)\b/i.test(normalized)
        && !/\b(?:brothers?|sisters?|siblings?|relatives?|parents?|mothers?|moms?|mums?|fathers?|dads?|grandmothers?|grandfathers?|grandparents?|cousins?|nephews?|nieces?|friends?|sons?|daughters?|child|children|bab(?:y|ies)|infants?|toddlers?|kids?|twins?|wives|wife|husbands?|spouses?|partners?|roommates?|aunts?|uncles?|coworkers?|colleagues?|neighbors?|neighbours?|someone|somebody|he|she)\b/i.test(normalized);
      const boundaryMatch = sentence[0].slice(0, part.index).match(/(\b(?:and\s+also|and|but|however|though|although|nor|plus|alongside|along\s+with|as\s+well\s+as|accompanied\s+by|in\s+addition\s+to|kani|kaani|mariyu)\b|,|—|--|(?:కానీ|మరియు))\s*$/iu)?.[1]?.toLowerCase()?.replace(/\s+/g, ' ');
      const boundary = boundaryMatch === 'kani' || boundaryMatch === 'kaani' || boundaryMatch === 'కానీ' ? 'but'
        : boundaryMatch === 'mariyu' || boundaryMatch === 'మరియు' ? 'and' : boundaryMatch;
      const isContrastBoundary = boundary === 'but' || boundary === 'however' || boundary === 'though' || boundary === 'although';
      const hasOtherPersonEntity = /\b(?:(?:my|a|an|the|our)\s+)?(?:(?:fictional|older|younger|elder|little|best|work|immediate)\s+){0,2}(?:brothers?|sisters?|siblings?|relatives?|parents?|mothers?|moms?|mums?|mamas?|fathers?|dads?|papas?|grandmothers?|grandfathers?|grandparents?|grandmas?|grandpas?|grandsons?|granddaughters?|cousins?|nephews?|nieces?|friends?|sons?|daughters?|child|children|bab(?:y|ies)|infants?|toddlers?|kids?|(?<!\bseeing\s+(?:double\s+)?)twins?(?!\s+(?:images?|shapes?|vision|objects?|copies)\b)|wives|wife|husbands?|spouses?|partners?|fiancee?s?|girlfriends?|boyfriends?|roommates?|housemates?|flatmates?|classmates?|acquaintances?|aunts?|uncles?|colleagues?|coworkers?|neighbours?|neighbors?|someone|somebody|another person|other person|family)(?:'s)?\b|\b(?:he|she|they|his|her|their)\b/.test(normalized);
      if (['plus', 'alongside', 'along with', 'as well as', 'in addition to', 'and also'].includes(boundary ?? '') && !hasOtherPersonEntity && !reportedSpeech) {
        subject = 'target';
      }
      if(!firstPersonExposureOrCare && !anatomicalTheyAnaphora && !clinicianDiagnosticTeam && hasOtherPersonEntity)subject='other';
      const witnessAboutI = /\b(?:notices?|noticed|notes?|noted|observes?|observed|hears?|heard|remarked|mentioned|commented|says?|said|sees?|saw|tells?\s+me|told\s+me)\b[^.!?;]{0,40}\b(?:i|(?<!\bnot\s+)me|im|i'm|my)\b/i.test(normalized)
        || /\b(?:(?:my|our)\s+)?(?:family(?:\s+members?)?|friends?|partner|spouse|wife|husband|mother|father|parents?|relatives?)\s+(?:noticed|observed|noted|mentioned|pointed\s+out|remarked|commented|saw|told\s+me)\b[^.!?;]{0,55}\b(?:episodes?\s+of|muddled|confused|confusion|disoriented|disorientation|mood\s+swings?|irritabilit|irritable|erratic|trouble|difficulty|snoring|pausing)\b/i.test(normalized);
      const leadOtherCarrier = /^(?:my\s+(?:mother|mom|father|dad|sister|brother|sibling|cousin|aunt|uncle|niece|nephew|grandmother|grandfather|friend|wife|husband|spouse|partner|child|son|daughter|roommate|coworker|colleague|neighbor|relative)|a\s+friend|someone|somebody|he|she)\s+(?:is|are|was|were|has|have|had|keeps?|got|developed|experiencing|reporting|dealing\s+with|complaining\s+of|suffering\s+from)\b/i.test(normalized);
      if(/^(?:actually\s+|while\s+|whereas\s+|though\s+|although\s+|yet\s+)?(?:(?:right )?now\s+|only\s+|personally\s+)?i(?:\s+myself)?\b|\bthe fictional (?:person|patient)\b|\b(?:while|whereas|though|although)\s+(?:personally\s+)?my\s+own\b/i.test(normalized) || witnessAboutI || firstPersonExposureOrCare || anatomicalTheyAnaphora || clinicianDiagnosticTeam)subject='target';
      if(!leadOtherCarrier && /\bmy (?:own\s+)?(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|belly|throat|nose|eyes?|feet|foot|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|mouth|tongue|lips?|tooth|teeth|hands?|fingers?|wrists?|elbows?|shoulders?|hips?|knees?|thighs?|calves|calf|shins?|toes?|ribs?|side|pelvis|groin|voice|breathing|heart|scalp|vision|smell|taste|balance|appetite|sleep)\b/.test(normalized))subject='target';
      const reported = /\b(?:someone|somebody|a friend|friend|my \w+|he|she|they) (?:told me|texted me|said|wrote)\b/i.test(quote)
        && !witnessAboutI;
      const freshSubject = /^(?:(?:actually|right now|now|only|personally|while|whereas|though|although|yet)\s+)*(?:i(?:\s+myself)?\b|my (?:own\b|(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|throat|nose|eyes?|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|hands?|knees?|shoulders?|hips?|feet|foot))|the fictional (?:person|patient)\b)/i.test(normalized)
        || firstPersonExposureOrCare;
      if (boundary === 'but' || isContrastBoundary || (boundary === 'and' && freshSubject && !quoted &&
        result.length > firstClause && quotations.some(match => match.index! + match[0].length <= start &&
          match.index! >= result[firstClause].start))) reportedSpeech = false;
      reportedSpeech ||= reported;
      if (reportedSpeech) subject = 'other';
      const colonPair = /:\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied)\b/i.test(normalized);
      const colonAffirm = /:\s*(?:yes|present|positive|true|confirmed)\b/i.test(normalized);
      const independentAssertion = colonAffirm
        || (!hasNegationCue(normalized) && /\b(?:persists?|continues?|remains?|is present|are present|is still|are still|started|began)\b/i.test(normalized))
        || /^only\s+/i.test(normalized)
        || /^just (?:a |the )?/i.test(normalized) && languageConcepts.some(c=>c.pattern.test(normalized));
      const nextPartText = rawListParts[partIdx + 1]?.text.trim().toLowerCase() ?? '';
      if (isContrastBoundary || boundary === ';' || freshSubject || independentAssertion || colonPair || (boundary === ',' && /^(?:though|although|whereas|yet|however)\b/i.test(normalized))) {
        const sentenceLeadNegCarrier = /^(?:never\s+had|negative\s+for|completely\s+free\s+of|i\s+experience\s+zero|there\s+is\s+zero|definitely\s+(?:do|dont|don't)\s+not\s+have)\b/i.test(sentence[0].trim())
          && !/^(?:though|although|whereas|yet|however|but)\b/i.test(normalized)
          && !colonAffirm;
        if (!sentenceLeadNegCarrier || isContrastBoundary || boundary === ';') {
          negationStart = null;
          listNegScope = false;
        }
        if (isContrastBoundary || (boundary === ',' && /^(?:though|although|whereas|yet|however)\b/i.test(normalized))) {
          sharedUncertainty = false;
        }
      }
      const carriesListNeg = listNegScope && (boundary === ',' || boundary === 'and' || boundary === 'nor' || boundary === 'accompanied by' || boundary === 'along with' || boundary === 'plus') && !freshSubject && !independentAssertion && !colonPair && !uncertaintyCue.test(normalized);
      const orNeitherDisjunction = /\bor\s+neither\b/i.test(sentence[0].slice(part.index))
        && languageConcepts.filter(c => c.pattern.test(sentence[0].slice(part.index))).length > 1;
      const ambiguousList: boolean = !colonPair && boundary === ',' && ((negationStart !== null && !carriesListNeg) || sharedUncertainty)
        && !freshSubject && !independentAssertion && !hasNegationCue(normalized) && !uncertaintyCue.test(normalized)
        && !/^(?:yes|definitely|certainly|present)\b|\b(?:yes|present)\b$/i.test(normalized);
      if ((boundary !== 'and' && boundary !== 'nor' && !carriesListNeg) || freshSubject || independentAssertion || colonPair || /^(?:only|without|except|now|not)\b/i.test(normalized)) {
        if (!carriesListNeg) {
          negationStart = null;
          listNegScope = false;
        }
      }
      hypothetical ||= /^(?:what if|if|suppose|imagine|i would)\b/.test(normalized)
        || /\bwould\b.*\bif\b/.test(normalized);
      const future = /\b(?:tomorrow|next (?:day|week|month)|(?:might|may|will) (?:become|develop|get))\b/.test(normalized)
        && !/\b(?:until|since|already|now)\b/.test(normalized);
      const resolved = reportsResolution(normalized);
      const sameDayRecent = /\b(?:today|since|for|still|now|just|recently|momentarily|briefly|at\s+midnight|this morning|this afternoon|this evening|tonight|(?<!(?:years?|months?|weeks?|days?)\s+)earlier|(?:\d+|an|a\s+few|several|one|two|three|four|five|six|ten|fifteen|twenty|thirty|forty|fifty)\s+(?:seconds?|minutes?|mins?|hours?|hrs?)\s+ago|(?:once|twice|(?:two|three|four|five|several)\s+times)(?!\s+(?:a|per)\s+(?:year|month|week))|i have|i am)\b/i.test(normalized)
        || ongoingRecencySpan.test(normalized);
      const continuesCurrent = continuing.test(normalized) || ongoingRecencySpan.test(normalized);
      let trailSameDayContinuation = false;
      if (!pastCue.test(normalized) && !pastDate.test(normalized) && !resolved && /\bhad\b/.test(normalized)) {
        for (let np = partIdx + 1; np < rawListParts.length; np++) {
          const between = sentence[0].slice(rawListParts[np - 1].index + rawListParts[np - 1].text.length, rawListParts[np].index);
          if (/\b(?:but|however|though|although|whereas|yet)\b/i.test(between)) break;
          const nt = rawListParts[np].text.trim().toLowerCase().replaceAll('’', "'");
          if (/^(?:i|my|now|currently|but|however)\b/i.test(nt)) break;
          if (/\b(?:since\s+(?:breakfast|noon|lunch|dinner|this\s+morning|this\s+afternoon|this\s+evening|midnight|last\s+night)|all\s+(?:morning|afternoon|evening|day)|this\s+(?:morning|afternoon|evening)|today)\b/i.test(nt)) {
            trailSameDayContinuation = true;
            break;
          }
        }
      }
      const inheritedHistory = boundary === 'and' && previous?.context === 'historical_or_resolved'
        && !freshSubject && !continuesCurrent && !sameDayRecent;
      const historical=resolved || inheritedHistory || (pastCue.test(normalized) && !continuesCurrent && !progressionComparisonCue.test(normalized))
        || (pastDate.test(normalized) && !continuesCurrent && !hasPerfectOrDidNeg.test(normalized) && !/\brelated\s+to\s+this\s+illness\b/i.test(normalized))
        || /\b(?:coughed|was coughing|vomited|threw up|fainted|passed out|collapsed(?!\s+(?:lung\b|with\s+(?:complete\s+)?blackout\b))|sweated|shivered|ached|swelled|bled)\b/i.test(normalized)&&!sameDayRecent
        || /\b(?:was|were|wasn't|weren't)\b/.test(normalized)&&!continuesCurrent&&!/\b(?:was|were)\s+about\s+to\s+die\b/i.test(normalized)
        || /\bhad\b/.test(normalized)&&!continuesCurrent && !trailSameDayContinuation && !sameDayRecent && !/\b(?:feeling\s+like\s+(?:i\s+(?:am|was)\s+)?dying|sexual\s+(?:contact|encounters?)|(?:a\s+)?(?:brief|short)\s+(?:suffocating|choking)\s+episode)\b/i.test(normalized) && !hasPerfectOrDidNeg.test(normalized);
      const uncertain=uncertaintyCue.test(normalized);
      const inheritedUncertainty: boolean = sharedUncertainty && (boundary === 'and' || boundary === ',' || boundary === 'plus') && !uncertain
        && !/^(?:i|my|the fictional person|definitely|certainly)\b|\b(?:clearly|definitely|certainly)\b/i.test(normalized);
      const typoCorrectionMeta = /\b(?:(?:typed|wrote|written|entered|said|clicked|selected)\s+(?:[a-z']+\s+){0,5}(?:by mistake|incorrectly|by accident|wrong)|autocorrect\s+typed)\b/.test(normalized);
      const hasPhysicalSymptomConcept = languageConcepts.some(c => !['E_34', 'E_98', 'E_105', 'E_107', 'E_144'].includes(c.evidence_id) && c.pattern.test(normalized));
      const suspectedCondition = /\b(?:cancer|tumou?r|pneumonia|heart attack|stroke)\b/.test(normalized)
        && !hasPhysicalSymptomConcept
        && !/\b(?:history of|(?:had|experienced|suffered)\s+(?:a\s+)?(?:[a-z]+\s+){0,4}(?:stroke|heart attack|transient ischemic attack)|prior|previous|earlier|past|medical\s+background|rehabilitation\s+following|suffered\s+(?:a\s+)?(?:[a-z]+\s+){0,3}(?:stroke|heart\s+attack)|years?\s+ago|decades?\s+ago|family history|familial|(?:close\s+)?relatives?\b[^.!?;]{0,25}\b(?:lung\s+)?cancer|recovered from|survived|active\s+(?:[a-z]+\s+){0,3}(?:cancer|malignancy)|actively\s+treating\b[^.!?;]{0,25}\bcancer|cancer\s+(?:doctor|clinic|care|therapy|treatment)|oncologist|chemotherapy|\bchemo\b|radiation|cancer (?:therapy|treatment)|(?:treated|hospitalized|admitted|managed)\s+(?:for|after)|diagnosed with)\b/i.test(normalized);
      const context:ReportContext=quoted || educationalSentence || inheritedUncertainty || ambiguousList || typoCorrectionMeta || (uncertain && orNeitherDisjunction) || (!doubleNegAffirm(normalized) && /\b(?:read about|article|website|definition|the word|tell me about|what is|can you explain|not free of|not without|wouldn't say|rather than)\b/.test(normalized))
        || /\b(?:apart from|except|other than)\b/.test(normalized)&&!hasPainException(normalized)?'non_asserted'
        :hypothetical || future?'hypothetical'
        : subject==='other'?'other_person'
        : suspectedCondition ? 'suspected_condition'
        : historical?'historical_or_resolved':'current';
      if (context === 'historical_or_resolved' && result.length > firstClause &&
          !languageConcepts.some(c => c.pattern.test(normalized)) &&
          (/\b(?:it|they|that|them|those|these|everything|symptoms?)\b/i.test(normalized) ||
            /^(?:(?:though|and|but)\s+)?(?:now\s+)?(?:completely|totally|fully)?\s*(?:cleared|resolved|gone|stopped|subsided|ended|not now)/i.test(normalized))) {
        for (let k = result.length - 1; k >= firstClause; k--) {
          if (!/[.!?;]/.test(text.slice(result[k].end, k === result.length - 1 ? start : result[k + 1].start)) &&
              result[k].context === 'current' && !result[k].negative) {
            result[k].context = 'historical_or_resolved';
          }
          if (/\b(?:but|however|while|whereas)\b/i.test(text.slice(firstClause === k ? result[k].start : result[k - 1].end, result[k].start))) break;
        }
      }
      if (context === 'current' && result.length > firstClause && !languageConcepts.some(c => c.pattern.test(normalized))
          && /^(?:now\s+)?(?:zero|no)\s+(?:issues?|problems?|symptoms?|episodes?)\s+(?:nowadays|these\s+days|currently|right\s+now|now)[.!?]*$/i.test(normalized)) {
        for (let k = result.length - 1; k >= firstClause; k--) {
          if (!/[.!?;]/.test(text.slice(result[k].end, k === result.length - 1 ? start : result[k + 1].start))
              && result[k].context === 'historical_or_resolved' && !result[k].negative) {
            result[k].context = 'current';
            result[k].negative = true;
            result[k].negationStart = result[k].start;
            result[k].end = end;
            result[k].quote = text.slice(result[k].start, end);
          }
          if (/\b(?:but|however|while|whereas)\b/i.test(text.slice(firstClause === k ? result[k].start : result[k - 1].end, result[k].start))) break;
        }
      }
      if (/^(?:that was|that is about) (?:my|another)\b/i.test(normalized)) {
        const previous = result.at(-1);
        const corrected = previous && /^sorry$/i.test(previous.quote) ? result.at(-2) : previous;
        if (corrected?.context === 'current') corrected.context = 'other_person';
      }
      const hasTrailingOrInList = rawListParts.slice(partIdx + 1).some(p => /\bor\b/i.test(p.text));
      const isDoubleNeg = doubleNegAffirm(normalized);
      if (hasNegationCue(normalized) && !negatedResolution(normalized) && !hasPainException(normalized) && !isDoubleNeg) {
        negationStart = start;
        if (/\b(?:nothing(?:\s+else)?(?:\s+like)?|neither|without(?:\s+any)?|no\s+sign\s+of|negative\s+for|completely\s+free\s+of|never\s+had)\b/i.test(stripMannerWithout(normalized))
          || ((/^(?:no|zero)\b/i.test(normalized) || /\b(?:(?:i|we)(?:\s+(?:currently|presently|right\s+now|now))?|(?:currently|presently|right\s+now|now))\s+(?:have|has|feel|got|experience|show)\s+(?:no|zero)\b/i.test(stripMannerWithout(normalized))) && hasTrailingOrInList)) {
          listNegScope = true;
        }
      } else if (isDoubleNeg) {
        negationStart = null;
        listNegScope = false;
      }
      if ((context !== 'current' && context !== 'other_person') || uncertain) { negationStart = null; listNegScope = false; }
      const negative = negationStart !== null;
      if (colonPair) {
        negationStart = null;
        listNegScope = false;
      }
      sharedUncertainty = ((context === 'current' || orNeitherDisjunction) && uncertain) || inheritedUncertainty;
      result.push({quote,start,end,context,negative,uncertain,negationStart,correction:correctionCue.test(sentence[0]),inheritedUncertainty});
    }
  }
  // A short trailing uncertainty marker scopes the preceding symptom(s) in the
  // same sentence (when unhedged by explicit certainty), preserving source quotes.
  for(let i=1;i<result.length;i++){
    const marker=result[i], previous=result[i-1];
    if((previous.context==='current' || (previous.context==='non_asserted' && previous.inheritedUncertainty)) && marker.context==='current' &&
      !/^(?:actually|wait|sorry|my mistake|oops|correction)$/i.test(previous.quote) &&
      !languageConcepts.some(c=>c.pattern.test(marker.quote)) &&
      /^(?:(?:but|and)\s+)?(?:i(?: am|'m)?\s+)?(?:honestly\s+|really\s+|truly\s+)?(?:not sure|unsure|uncertain|cannot tell|can't tell|hard to (?:tell|say))(?:\s+(?:with\s+certainty|for\s+sure|at\s+all))?$/i.test(marker.quote) &&
      (/^[?,\s]*(?:(?:but|and|or)\s*)?$/i.test(text.slice(previous.end,marker.start)) ||
        /\bor\b/i.test(previous.quote)&&/^[;\s]*$/i.test(text.slice(previous.end,marker.start)))){
      for(let k=i-1;k>=0;k--){
        const curr=result[k];
        const gap=text.slice(curr.end,k===i-1?marker.start:result[k+1].start);
        if((curr.context!=='current' && !(curr.context==='non_asserted' && curr.inheritedUncertainty)) || (k<i-1 && /[.!?;]/.test(gap)) || (k===i-1 && /[.!;]/.test(gap)))break;
        if(!/\b(?:definitely|certainly|clearly|actually)\b/i.test(curr.quote)){
          curr.context='current';curr.uncertain=true;curr.negative=false;curr.negationStart=null;curr.trailingUncertain=true;
        }
      }
      if(languageConcepts.some(c=>c.pattern.test(previous.quote))){
        previous.end=marker.end;previous.quote=text.slice(previous.start,marker.end);
      }
      result.splice(i,1);i--;
    }
  }
  return result;
}
export function contextAllowsObservation(text:string, quote:string, pattern?:RegExp) {
  const clauses=reportClauses(text).filter(c=>pattern?pattern.test(c.quote):c.quote.includes(quote)||quote.includes(c.quote));
  return !!clauses.length&&clauses.some(c=>c.context==='current')&&!clauses.some(c=>c.context!=='current' && quote.includes(c.quote));
}
