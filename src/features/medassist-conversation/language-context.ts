import { languageConcepts } from './concepts';
import { hasPainException } from './pain-scope';

export type ReportContext = 'current' | 'historical_or_resolved' | 'other_person' | 'hypothetical' | 'suspected_condition' | 'non_asserted';
// People routinely omit apostrophes in phone typing ("dont", "havent").
// Treat that narrow orthographic normalization as the same polarity marker while
// preserving the original source text, offsets and evidence confirmation step.
export const uncertaintyCue = /\b(?:not sure|unsure|uncertain|unknown|maybe|might|may (?:have|be)|perhaps|possible|possibly|could (?:it |this )?be|don['’]?t know|do not know|don not know|dont know|do nt know|dunno|no (?:idea|clue)|not a clue|think i|i think|not certain|not convinced|not 100% sure|feels? (?:a bit|kind of|sort of) like|(?:kind|sort) of feels?|wonder(?:ing)? (?:if|whether)|whether this (?:counts|is)|doubt(?:ing)? (?:if|whether)|hard to (?:tell|say)|can(?:not|['’]?t) (?:tell|decide)|my guess)\b/i;
export const negationCue = /\b(?:no|not|neither|nor|none|nope|nah|nothing|zero(?!\s+(?:air|oxygen|breath(?:ing)?|appetite(?:\s+left)?|hunger(?:\s+left)?|sensation)\b)|without|deny|denied|denies|absent|free of|don['’]?t|haven['’]?t|hasn['’]?t|didn['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t|dont|havent|hasnt|didnt|doesnt|isnt|arent|wasnt|werent|ledu|ledhu|kaadu|kaadhu)\b|(?<=^|[^\p{L}\p{N}])(?:లేదు|కాదు)(?=$|[^\p{L}\p{N}])/iu;
export const correctionCue = /\b(?:actually|correction|i meant|instead|scratch that|take that back|wait\s+no|wait|my mistake|sorry)\b/i;
export const doubleNegAffirm = (text: string) => {
  const clean = text.replaceAll('’', "'");
  return /\b(?:cannot|can't|couldn't|could not|never)\s+say\s+(?:that\s+)?(?:(?:i|we)\s+(?:have|had)|there\s+(?:is|are|was))\s+no\b/i.test(clean)
    || /\b(?:cannot|can't|do not|don't|did not|didn't|never)\s+(?:say|claim|deny)\b[^.!?;]{0,20}\b(?:(?:i|we)\s+(?:do not|don't|did not|didn't)\s+have|having)\b/i.test(clean)
    || /\b(?:do not|don't|cannot|can't|never)\s+deny\s+(?:having\s+|that\s+i\s+have\s+|any\s+)?\b/i.test(clean)
    || /\b(?:i\s+(?:definitely|certainly|clearly|still|obviously)?\s*(?:am|feel)|i'm|we\s+(?:definitely|certainly|clearly|still|obviously)?\s*are)\s+(?:definitely\s+|certainly\s+|clearly\s+|still\s+|obviously\s+)?not\s+(?:free\s+of|without)\b/i.test(clean)
    || /\b(?:definitely|certainly|clearly|still|obviously)\s+(?:(?:am|are|is)\s+)?not\s+(?:free\s+of|without)\b/i.test(clean);
};
export const stripMannerWithout = (text: string) =>
  text
    .replace(/\bnot\s+(?:been\s+)?able\s+to\s+(?:pass\s+(?:stools?|gas|wind)|open\s+(?:my\s+)?mouth|control\s+(?:the\s+)?direction\s+of\s+(?:my\s+)?eyes|keep\s+(?:my\s+)?eyes?\s+pointed)\b/gi, ' unable_pred ')
    .replace(/\bwithout\s+(?:trying(?:\s+to\s+diet)?|dieting|effort|exercising|changing\s+my\s+diet|stopping|interruption|pausing|taking\s+a\s+break|(?:affecting|harming|bothering|involving|reaching)\s+(?:me|myself|us))\b/gi, ' ')
    .replace(/\b(?:zero|no)\s+(?:interest(?:\s+(?:in|to)\s+(?:eat|eating|food|dinner|lunch|breakfast|meals?))?|desire(?:\s+(?:for|to)\s+(?:eat|eating|food|dinner|lunch|breakfast))?|appetite(?:\s+left)?|hunger(?:\s+left)?)\b/gi, ' ');
export const hasNegationCue = (text: string) => negationCue.test(stripMannerWithout(text));
export const negatedResolution = (text:string) => /\b(?:hasn't|has not|haven't|have not|isn't|is not|aren't|are not|wasn't|was not|weren't|were not|didn't|did not)\s+(?:still\s+|ever\s+|yet\s+)?(?:stopped?|resolved?|gone(?:\s+away)?|go\s+away|cleared?(?:\s+up)?|over|subsided?|disappeared?|ended?|abated?|improved?|eas(?:e|ed|es|ing)|lessen(?:ed|ing)?|reliev(?:e|ed|ing)|lift(?:ed)?|let\s+up|faded?|vanish(?:ed)?|settled?(?:\s+down)?)\b/i.test(text.replaceAll('’',"'"));
const resolvedCue = /\b(?:resolved|recovered|cleared up|no longer|stopped|gone now|(?:is|has) gone|went away|(?:is|are) over|not now|anymore|any more|disappeared|subsided|abated|faded|settled down)\b/i;
export const reportsResolution = (text:string) => resolvedCue.test(text) && !negatedResolution(text);
const pastCue = /\b(?:used to|last (?:year|month|week|night|winter|summer|spring|autumn|november|december|january|february|march|april|may|june|july|august|september|october)|as a (?:child|teenager|teen)|in childhood|in the past|previously|formerly|long ago|once had|history of|past history of|back in (?:19|20)\d\d|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|several|many|a few)\s+(?:years?|months?|weeks?|winters?|summers?|springs?|autumns?|decades?)\s+(?:ago|back|earlier))\b/i;
const pastDate = /\b(?:yesterday|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const hasPerfectOrDidNeg = /\b(?:haven'?t|have not|hasn'?t|has not|didn'?t|did not)\b/i;
const ongoingRecencySpan = /\b(?:(?:over|for|during|within|throughout|in)\s+(?:the\s+)?(?:last|past)\s+(?:few\s+|several\s+|\d+\s+|one\s+|two\s+|three\s+|four\s+|five\s+|six\s+|seven\s+|eight\s+|nine\s+|ten\s+)?(?:hours?|days?|weeks?|months?)|within\s+(?:the\s+)?last\s+(?:hour|day|week|month)|over\s+recent\s+(?:days?|weeks?|months?))\b/i;
const continuing = /\b(?:since|still|throughout|now|today|currently|this morning|tonight|at the moment|(?:have|has) had|ongoing|keeps?|won['’]?t go away)\b/i;

function initialClauses(sentence: string) {
  const teSplit = '(?:(?<=^|[\\s,;])(?:కానీ|మరియు|kaani|kani|mariyu)(?=$|[\\s,;]))';
  const conj = '(?<!-)\\b(?:and|but|plus)\\b(?!-)';
  const colonTag = ':(?!\\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied|not sure|unknown)\\b)';
  const splitter = new RegExp(`${conj}|${teSplit}|,|;|${colonTag}|—|--|((?:(?!${conj}|${teSplit}|${colonTag})(?:[^,;:\\r\\n—]|:(?=\\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied|not sure|unknown)\\b)))+)`, 'giu');
  const rawParts = [...sentence.matchAll(splitter)]
    .filter(part => part[1])
    .map(part => ({ text: part[0], index: part.index! }));

  const subRegex = /\b(?=(?:without|except|excluding|instead of|rather than|take that back|scratch that|actually\s+scratch\s+that|actually\s+i\s+meant|wait\s+actually|wait\s+no|now\s+[a-z]+|only\s+[a-z]+|not\s+(?!now\b)[a-z]+|no\s+(?!now\b)[a-z]+|i\s+(?:only\s+)?have\s+[a-z]+)\b)|(?<=\b(?:yes|no)\b)\s+(?=(?:now\b|[a-z]+)\b)/i;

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
      if (keepExceptionUnified || keepUncertainComparison || keepNegatedResolution) {
        searchOffset = matchIndex + 1;
        continue;
      }
      if (before.trim() && languageConcepts.some(c => c.pattern.test(before))) {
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
  for (const sentence of text.matchAll(/(?:[^.!?;]|\.(?=\d))+/g)) {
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
      const firstPersonExposureOrCare = /\b(?:sex|sexual\s+(?:contact|encounters?|intercourse)|intercourse)\b[^.!?;]{0,45}\bwith\b[^.!?;]{0,35}\bpartners?\b/i.test(normalized)
        || /\b(?:work(?:ing)?|teach(?:ing)?|care\s+for|childcare\s+worker)\b[^.!?;]{0,55}\bdaycare\b/i.test(normalized)
        || /\b(?:\d+|four|five|six|seven|eight|nine|ten)\s+(?:people|relatives|family\s+members|roommates)\b[^.!?;]{0,25}\b(?:share|live(?:\s+together)?\s+in)[^.!?;]{0,25}\b(?:household|house|home|apartment)\b|\b(?:shar(?:e|ing)|live(?:\s+together)?\s+in)\s+(?:one|a|the)?\s*(?:[a-z]+\s+){0,2}(?:house|home|household|apartment)\b[^.!?;]{0,25}\bwith\s+(?:\d+|four|five|six|seven|eight|nine|ten)\s+(?:people|relatives|family\s+members|roommates)\b/i.test(normalized)
        || /\b(?:exposed(?:\s+daily|\s+every\s+\w+)?\s+to|around|near|contact\s+with|passive\s+smok(?:ing|e)\s+from|secondhand\s+smoke\s+from)\b[^.!?;]{0,35}\b(?:roommate|housemate|flatmate|neighbor|neighbour|partner|coworker|colleague|cousin|friend|relative|acquaintance|someone)\b/i.test(normalized)
        || /\b(?:breastf(?:eed|eeding|ed)|nurs(?:e|ed|ing))\b[^.!?;]{0,25}\b(?:child|children|baby|babies|infant|son|daughter|toddler|newborn)\b/i.test(normalized)
        || (/\b(?:expecting\s+(?:a\s+|my\s+|our\s+)?(?:(?:first|second|third|\d+\w*)\s+)?(?:baby|child)|pregnancy|gestation\s+week)\b/i.test(normalized) && !/\b(?:wife|sister|friend|cousin|she|her|daughter|niece|coworker|neighbor|someone)\b/i.test(normalized))
        || /\bsleep\s+apnea\b[^.!?;]{0,35}\b(?:wak(?:e|es|ing)|disturb(?:s|ing)?|scare[sd]?|alarm(?:s|ed|ing)?)\s+(?:my\s+)?(?:partner|spouse|husband|wife)\b/i.test(normalized)
        || /\b(?:compared\s+(?:with|to)|unlike)\s+(?:the\s+)?(?:[a-z]+\s+)?(?:friends?|peers?|coworkers?|colleagues?|neighbors?|neighbours?|people|population|others?)\b/i.test(normalized);
      const anatomicalTheyAnaphora = previous?.context === 'current'
        && !/[.!?;]/.test(text.slice(previous.end, start))
        && /\b(?:eyes|ears|hands|feet|knees|ankles|legs|arms|lips|cheeks|lungs|sinuses|muscles|joints|fingers|toes|shoulders|wrists|ribs|lymph\s+nodes|tonsils|symptoms)\b/i.test(previous.quote)
        && /^they\s+(?:feel|look|are|seem|keep|remain|itch|water|ache|hurt|burn|throb|tingle|swell|get|improve|ease)\b/i.test(normalized);
      const clinicianDiagnosticTeam = /\b(?:they|doctors?|clinicians?|physicians?|specialists?|neurologists?|gastroenterologists?|cardiologists?)\s+(?:diagnosed|confirmed|found|prescribed|managed|treated|admitted|told\s+me)\b/i.test(normalized)
        && !/\b(?:brothers?|sisters?|siblings?|relatives?|parents?|mothers?|moms?|mums?|fathers?|dads?|grandmothers?|grandfathers?|grandparents?|cousins?|nephews?|nieces?|friends?|sons?|daughters?|child|children|bab(?:y|ies)|infants?|toddlers?|kids?|twins?|wives|wife|husbands?|spouses?|partners?|roommates?|aunts?|uncles?|coworkers?|colleagues?|neighbors?|neighbours?|someone|somebody|he|she)\b/i.test(normalized);
      if(!firstPersonExposureOrCare && !anatomicalTheyAnaphora && !clinicianDiagnosticTeam && /\b(?:(?:my|a|an|the|our)\s+)?(?:(?:fictional|older|younger|elder|little|best|work|immediate)\s+){0,2}(?:brothers?|sisters?|siblings?|relatives?|parents?|mothers?|moms?|mums?|mamas?|fathers?|dads?|papas?|grandmothers?|grandfathers?|grandparents?|grandmas?|grandpas?|grandsons?|granddaughters?|cousins?|nephews?|nieces?|friends?|sons?|daughters?|child|children|bab(?:y|ies)|infants?|toddlers?|kids?|twins?|wives|wife|husbands?|spouses?|partners?|fiancee?s?|girlfriends?|boyfriends?|roommates?|housemates?|flatmates?|classmates?|acquaintances?|aunts?|uncles?|colleagues?|coworkers?|neighbours?|neighbors?|someone|somebody|another person|other person|family)(?:'s)?\b|\b(?:he|she|they|his|her|their)\b/.test(normalized))subject='other';
      const witnessAboutI = /\b(?:notices?|noticed|notes?|noted|remarked|mentioned|commented|says?|said|sees?|saw|tells?\s+me|told\s+me)\b[^.!?;]{0,35}\b(?:i|my)\b/i.test(normalized);
      if(/^(?:actually\s+|while\s+|whereas\s+|though\s+|although\s+|yet\s+)?(?:(?:right )?now\s+|only\s+|personally\s+)?i(?:\s+myself)?\b|\bthe fictional (?:person|patient)\b|\b(?:while|whereas|though|although)\s+(?:personally\s+)?my\s+own\b/i.test(normalized) || witnessAboutI || firstPersonExposureOrCare || anatomicalTheyAnaphora || clinicianDiagnosticTeam)subject='target';
      if(/\bmy (?:own\s+)?(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|belly|throat|nose|eyes?|feet|foot|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|mouth|tongue|lips?|tooth|teeth|hands?|fingers?|wrists?|elbows?|shoulders?|hips?|knees?|thighs?|calves|calf|shins?|toes?|ribs?|side|pelvis|groin|voice|breathing|heart|scalp|vision|smell|taste|balance|appetite|sleep)\b/.test(normalized))subject='target';
      const reported = /\b(?:someone|somebody|a friend|friend|my \w+|he|she|they) (?:told me|texted me|said|wrote)\b/i.test(quote)
        && !witnessAboutI;
      const boundaryMatch = sentence[0].slice(0, part.index).match(/(\b(?:and|but|plus|kani|kaani|mariyu)\b|,|—|--|(?:కానీ|మరియు))\s*$/iu)?.[1]?.toLowerCase();
      const boundary = boundaryMatch === 'kani' || boundaryMatch === 'kaani' || boundaryMatch === 'కానీ' ? 'but'
        : boundaryMatch === 'mariyu' || boundaryMatch === 'మరియు' ? 'and' : boundaryMatch;
      const freshSubject = /^(?:(?:actually|right now|now|only|personally|while|whereas|though|although|yet)\s+)*(?:i(?:\s+myself)?\b|my (?:own\b|(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|throat|nose|eyes?|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|hands?|knees?|shoulders?|hips?|feet|foot))|the fictional (?:person|patient)\b)/i.test(normalized)
        || firstPersonExposureOrCare;
      if (boundary === 'but' || (boundary === 'and' && freshSubject && !quoted &&
        result.length > firstClause && quotations.some(match => match.index! + match[0].length <= start &&
          match.index! >= result[firstClause].start))) reportedSpeech = false;
      reportedSpeech ||= reported;
      if (reportedSpeech) subject = 'other';
      const colonPair = /:\s*(?:yes|no|present|absent|none|positive|negative|true|false|confirmed|denied)\b/i.test(normalized);
      const colonAffirm = /:\s*(?:yes|present|positive|true|confirmed)\b/i.test(normalized);
      const independentAssertion = colonAffirm
        || /\b(?:persists?|continues?|remains?|is present|are present|is still|are still|started|began)\b/i.test(normalized)
        || /^only\s+/i.test(normalized)
        || /^just (?:a |the )?/i.test(normalized) && languageConcepts.some(c=>c.pattern.test(normalized));
      const nextPartText = rawListParts[partIdx + 1]?.text.trim().toLowerCase() ?? '';
      if (boundary === 'but' || boundary === ';' || freshSubject || independentAssertion || colonPair || (boundary === ',' && /^(?:though|although|whereas|yet|however)\b/i.test(normalized))) {
        negationStart = null;
        listNegScope = false;
        if (boundary === ',' && /^(?:though|although|whereas|yet|however)\b/i.test(normalized)) {
          sharedUncertainty = false;
        }
      }
      const carriesListNeg = listNegScope && (boundary === ',' || boundary === 'and') && !freshSubject && !independentAssertion && !colonPair && !uncertaintyCue.test(normalized);
      const orNeitherDisjunction = /\bor\s+neither\b/i.test(sentence[0].slice(part.index))
        && languageConcepts.filter(c => c.pattern.test(sentence[0].slice(part.index))).length > 1;
      const ambiguousList: boolean = !colonPair && boundary === ',' && ((negationStart !== null && !carriesListNeg) || sharedUncertainty)
        && !freshSubject && !independentAssertion && !hasNegationCue(normalized) && !uncertaintyCue.test(normalized)
        && !/^(?:yes|definitely|certainly|present)\b|\b(?:yes|present)\b$/i.test(normalized);
      if (boundary !== 'and' && !carriesListNeg || freshSubject || independentAssertion || colonPair || /^(?:only|without|except|now|not)\b/i.test(normalized)) {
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
      const inheritedHistory = boundary === 'and' && previous?.context === 'historical_or_resolved'
        && !freshSubject && !continuesCurrent && !sameDayRecent;
      const historical=resolved || inheritedHistory || pastCue.test(normalized) && !continuesCurrent
        || pastDate.test(normalized) && !continuesCurrent && !hasPerfectOrDidNeg.test(normalized)
        || /\b(?:coughed|was coughing|vomited|threw up|fainted|passed out|collapsed(?!\s+lung\b)|sweated|shivered|ached|swelled|bled)\b/i.test(normalized)&&!sameDayRecent
        || /\b(?:was|were|wasn't|weren't)\b/.test(normalized)&&!continuesCurrent&&!/\b(?:was|were)\s+about\s+to\s+die\b/i.test(normalized)
        || /\bhad\b/.test(normalized)&&!continuesCurrent && !sameDayRecent && !/\b(?:feeling\s+like\s+(?:i\s+(?:am|was)\s+)?dying|sexual\s+(?:contact|encounters?)|(?:a\s+)?(?:brief|short)\s+(?:suffocating|choking)\s+episode)\b/i.test(normalized) && !hasPerfectOrDidNeg.test(normalized);
      const uncertain=uncertaintyCue.test(normalized);
      const inheritedUncertainty: boolean = sharedUncertainty && (boundary === 'and' || boundary === ',') && !uncertain
        && !/^(?:i|my|the fictional person|definitely|certainly)\b|\b(?:clearly|definitely|certainly)\b/i.test(normalized);
      const typoCorrectionMeta = /\b(?:(?:typed|wrote|written|entered|said|clicked|selected)\s+(?:[a-z']+\s+){0,5}(?:by mistake|incorrectly|by accident|wrong)|autocorrect\s+typed)\b/.test(normalized);
      const suspectedCondition = /\b(?:cancer|tumou?r|pneumonia|heart attack|stroke)\b/.test(normalized)
        && !/\b(?:history of|had\s+(?:a\s+)?(?:[a-z]+\s+){0,4}(?:stroke|heart attack|transient ischemic attack)|prior|previous|family history|recovered from|survived|active\s+(?:[a-z]+\s+)?cancer|chemotherapy|radiation|cancer (?:therapy|treatment)|(?:treated|hospitalized|admitted|managed)\s+(?:for|after)|diagnosed with)\b/i.test(normalized);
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
        if (/\b(?:nothing(?:\s+else)?(?:\s+like)?|neither|without(?:\s+any)?|no\s+sign\s+of)\b/i.test(stripMannerWithout(normalized))
          || ((/^(?:no|zero)\b/i.test(normalized) || /\b(?:(?:i|we)(?:\s+(?:currently|presently|right\s+now|now))?|(?:currently|presently|right\s+now|now))\s+(?:have|has|feel|got|experience|show)\s+(?:no|zero)\b/i.test(stripMannerWithout(normalized))) && hasTrailingOrInList)) {
          listNegScope = true;
        }
      } else if (isDoubleNeg) {
        negationStart = null;
        listNegScope = false;
      }
      if (context !== 'current' || uncertain) { negationStart = null; listNegScope = false; }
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
      /^(?:(?:but|and)\s+)?(?:i(?: am|'m)?\s+)?(?:honestly\s+|really\s+|truly\s+)?(?:not sure|unsure|uncertain|cannot tell|can't tell|hard to (?:tell|say))(?:\s+at all)?$/i.test(marker.quote) &&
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
