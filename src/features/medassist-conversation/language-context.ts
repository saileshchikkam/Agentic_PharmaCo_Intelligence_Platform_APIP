import { languageConcepts } from './concepts';
import { hasPainException } from './pain-scope';

export type ReportContext = 'current' | 'historical_or_resolved' | 'other_person' | 'hypothetical' | 'suspected_condition' | 'non_asserted';
// People routinely omit apostrophes in phone typing ("dont", "havent").
// Treat that narrow orthographic normalization as the same polarity marker while
// preserving the original source text, offsets and evidence confirmation step.
export const uncertaintyCue = /\b(?:not sure|unsure|uncertain|unknown|maybe|might|may (?:have|be)|perhaps|possible|possibly|could (?:it |this )?be|don['’]?t know|do not know|don not know|dont know|do nt know|dunno|think i|i think|not certain|not convinced|wonder(?:ing)? (?:if|whether)|whether this (?:counts|is)|doubt(?:ing)? (?:if|whether)|hard to (?:tell|say)|can(?:not|['’]?t) (?:tell|decide)|my guess)\b/i;
export const negationCue = /\b(?:no|not|neither|nor|none|nope|nah|nothing|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b)|without|deny|denied|denies|absent|free of|don['’]?t|haven['’]?t|hasn['’]?t|didn['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t|dont|havent|hasnt|didnt|doesnt|isnt|arent|wasnt|werent|ledu|kaadu|kaadhu)\b|(?<=^|[^\p{L}\p{N}])(?:లేదు|కాదు)(?=$|[^\p{L}\p{N}])/iu;
export const correctionCue = /\b(?:actually|correction|i meant|instead|scratch that|take that back|wait\s+no|wait|my mistake|sorry)\b/i;
export const negatedResolution = (text:string) => /\b(?:hasn't|has not|haven't|have not|isn't|is not|aren't|are not)\s+(?:yet\s+)?(?:stopped|resolved|gone|cleared up|over|subsided|disappeared)\b/i.test(text.replaceAll('’',"'"));
const resolvedCue = /\b(?:resolved|recovered|cleared up|no longer|stopped|gone now|(?:is|has) gone|went away|(?:is|are) over|not now|anymore|any more|disappeared|subsided|faded|settled down)\b/i;
export const reportsResolution = (text:string) => resolvedCue.test(text) && !negatedResolution(text);
const pastCue = /\b(?:used to|last (?:year|month|week|night|winter|summer|spring|autumn)|as a (?:child|teenager|teen)|in childhood|in the past|previously|formerly|long ago|once had|history of|past history of|back in (?:19|20)\d\d|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|several|many|a few)\s+(?:years?|months?|weeks?|winters?|summers?|springs?|autumns?|decades?)\s+(?:ago|back|earlier))\b/i;
const pastDate = /\b(?:yesterday|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const continuing = /\b(?:since|still|throughout|now|today|currently|this morning|tonight|at the moment|(?:have|has) had|ongoing|keeps?|won['’]?t go away)\b/i;

function initialClauses(sentence: string) {
  const teSplit = '(?:(?<=^|[\\s,;])(?:కానీ|మరియు|kaani|kani|mariyu)(?=$|[\\s,;]))';
  const splitter = new RegExp(`\\b(?:and|but|plus)\\b|${teSplit}|,|;|:(?!\\s*(?:yes|no|present|absent|none|not sure|unknown)\\b)|—|--|((?:(?!\\b(?:and|but|plus)\\b|${teSplit}|:(?!\\s*(?:yes|no|present|absent|none|not sure|unknown)\\b))(?:[^,;:\\r\\n—]|:(?=\\s*(?:yes|no|present|absent|none|not sure|unknown)\\b)))+)`, 'giu');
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
      if (keepExceptionUnified || keepUncertainComparison) {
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
  const result:{quote:string;start:number;end:number;context:ReportContext;correction:boolean;uncertain:boolean;negative:boolean;negationStart:number|null}[]=[];
  const quotations = [...text.matchAll(/"[^"\r\n]*"|“[^”\r\n]*”|‘[^’\r\n]*’|(?<!\w)'(?:[^'\r\n]|(?<=\w)'(?=\w))*'(?!\w)/g)];
  for (const sentence of text.matchAll(/[^.!?;]+/g)) {
    let subject:'target'|'other'='target', negationStart:number|null=null, listNegScope=false;
    let hypothetical = false, sharedUncertainty = false, reportedSpeech = false;
    const firstClause = result.length;
    const rawListParts = initialClauses(sentence[0]);
    for(const [partIdx, part] of rawListParts.entries()) {
      const quote=part.text.trim(); if(!quote)continue;
      const start=sentence.index!+part.index+part.text.indexOf(quote), normalized=quote.toLowerCase().replaceAll('’',"'");
      const end = start + quote.length;
      const quoted = quotations.some(match => start < match.index! + match[0].length && end > match.index!);
      const previous = result.at(-1);
      if (!quoted && previous?.context === 'historical_or_resolved' && !previous.negative && !previous.uncertain &&
          !resolvedCue.test(previous.quote) && !negationCue.test(previous.quote) && !uncertaintyCue.test(previous.quote) &&
          /^\s*and\s*$/i.test(text.slice(previous.end, start)) &&
          /^(?:i )?still have (?:it|them) now$/i.test(normalized) &&
          languageConcepts.filter(concept => concept.pattern.test(text.slice(sentence.index!, previous.end))).length === 1) {
        previous.context = 'current';
        previous.end = end;
        previous.quote = text.slice(previous.start, end);
        continue;
      }
      if(/\b(?:(?:my|a|an|the)\s+)?(?:(?:fictional|older|younger|elder|little|best|work)\s+){0,2}(?:brother|sister|siblings?|relatives?|mother|mom|mum|mama|father|dad|papa|daddy|mommy|grandmother|grandfather|grandparents?|grandma|grandpa|grandson|granddaughter|cousin|nephew|niece|friend|son|daughter|child|baby|infant|toddler|kid|twin|wife|husband|spouse|partner|fiance|fiancee|girlfriend|boyfriend|roommate|flatmate|classmate|aunt|uncle|colleague|coworker|neighbour|neighbor|someone|somebody|another person|other person)(?:'s)?\b|\b(?:he|she|they|his|her|their)\b/.test(normalized))subject='other';
      if(/^(?:actually\s+|while\s+|whereas\s+)?(?:(?:right )?now\s+|only\s+|personally\s+)?i(?:\s+myself)?\b|\bthe fictional (?:person|patient)\b|\b(?:while|whereas)\s+my\s+own\b/.test(normalized))subject='target';
      if(/\bmy (?:own\s+)?(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|belly|throat|nose|eyes?|feet|foot|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|mouth|tongue|lips?|tooth|teeth|hands?|fingers?|wrists?|elbows?|shoulders?|hips?|knees?|thighs?|calves|calf|shins?|toes?|ribs?|side|pelvis|groin|voice|breathing|heart|scalp|vision|smell|taste|balance|appetite|sleep)\b/.test(normalized))subject='target';
      const reported = /\b(?:someone|somebody|a friend|friend|my \w+|he|she|they) (?:told me|texted me|said|wrote)\b/i.test(quote);
      const boundaryMatch = sentence[0].slice(0, part.index).match(/(\b(?:and|but|plus|kani|kaani|mariyu)\b|,|—|--|(?:కానీ|మరియు))\s*$/iu)?.[1]?.toLowerCase();
      const boundary = boundaryMatch === 'kani' || boundaryMatch === 'kaani' || boundaryMatch === 'కానీ' ? 'but'
        : boundaryMatch === 'mariyu' || boundaryMatch === 'మరియు' ? 'and' : boundaryMatch;
      const freshSubject = /^(?:(?:actually|right now|now|only|personally|while|whereas|though)\s+)*(?:i(?:\s+myself)?\b|my (?:own\b|(?:head|hed|tummy|stomach|abdomen|belly|back|lower back|throat|nose|eyes?|chest|legs?|arms?|joints?|neck|ears?|skin|jaw|muscles?|ankles?|face|body|hands?|knees?|shoulders?|hips?|feet|foot))|the fictional (?:person|patient)\b)/i.test(normalized);
      if (boundary === 'but' || (boundary === 'and' && freshSubject && !quoted &&
        result.length > firstClause && quotations.some(match => match.index! + match[0].length <= start &&
          match.index! >= result[firstClause].start))) reportedSpeech = false;
      reportedSpeech ||= reported;
      if (reportedSpeech) subject = 'other';
      const independentAssertion = /\b(?:persists?|continues?|is present|is still|are still|started|began)\b/i.test(normalized)
        || /^just (?:a |the )?/i.test(normalized) && languageConcepts.some(c=>c.pattern.test(normalized));
      const nextPartText = rawListParts[partIdx + 1]?.text.trim().toLowerCase() ?? '';
      const carriesListNeg = listNegScope && (boundary === ',' || boundary === 'and') && !freshSubject && !independentAssertion && !uncertaintyCue.test(normalized);
      const orNeitherDisjunction = /\bor\s+neither\b/i.test(sentence[0].slice(part.index))
        && languageConcepts.filter(c => c.pattern.test(sentence[0].slice(part.index))).length > 1;
      const ambiguousList: boolean = boundary === ',' && ((negationStart !== null && !carriesListNeg) || sharedUncertainty)
        && !freshSubject && !independentAssertion && !negationCue.test(normalized) && !uncertaintyCue.test(normalized)
        && !/^(?:yes|definitely|certainly)\b|\byes\b$/i.test(normalized);
      if (boundary !== 'and' && !carriesListNeg || freshSubject || independentAssertion || /^(?:only|without|except|now|not)\b/i.test(normalized)) {
        if (!carriesListNeg) {
          negationStart = null;
          listNegScope = false;
        }
      }
      if (boundary === 'but' || boundary === ';' || freshSubject || independentAssertion) {
        negationStart = null;
        listNegScope = false;
      }
      hypothetical ||= /^(?:what if|if|suppose|imagine|i would)\b/.test(normalized)
        || /\bwould\b.*\bif\b/.test(normalized);
      const future = /\b(?:tomorrow|next (?:day|week|month)|(?:might|may|will) (?:become|develop|get))\b/.test(normalized)
        && !/\b(?:until|since|already|now)\b/.test(normalized);
      const resolved = reportsResolution(normalized);
      const inheritedHistory = boundary === 'and' && previous?.context === 'historical_or_resolved'
        && !freshSubject && !continuing.test(normalized);
      const historical=resolved || inheritedHistory || pastCue.test(normalized) && !continuing.test(normalized)
        || pastDate.test(normalized) && !continuing.test(normalized) && !/\b(?:haven't|have not|didn't|did not)\b/.test(normalized)
        || /\b(?:coughed|was coughing|vomited|threw up|fainted|passed out|collapsed(?!\s+lung\b)|sweated|shivered|ached|swelled|bled)\b/i.test(normalized)&&! /\b(?:today|since|for|still|now|just|recently|this morning|i have|i am)\b/i.test(normalized)
        || /\b(?:was|were|wasn't|weren't)\b/.test(normalized)&&!continuing.test(normalized)
        || /\bhad\b/.test(normalized)&&!continuing.test(normalized) && !/\b(?:for|today|haven't|have not|hasn't|has not|didn't|did not)\b/.test(normalized);
      const uncertain=uncertaintyCue.test(normalized);
      const inheritedUncertainty: boolean = sharedUncertainty && (boundary === 'and' || boundary === ',') && !uncertain
        && !/^(?:i|my|the fictional person|definitely|certainly)\b/.test(normalized);
      const typoCorrectionMeta = /\b(?:(?:typed|wrote|written|entered|said|clicked|selected)\s+(?:[a-z']+\s+){0,5}(?:by mistake|incorrectly|by accident|wrong)|autocorrect\s+typed)\b/.test(normalized);
      const context:ReportContext=quoted || inheritedUncertainty || ambiguousList || typoCorrectionMeta || (uncertain && orNeitherDisjunction) || /\b(?:read about|article|website|definition|the word|tell me about|what is|can you explain|not free of|not without|wouldn't say|rather than)\b/.test(normalized)
        || /\b(?:apart from|except|other than)\b/.test(normalized)&&!hasPainException(normalized)?'non_asserted'
        :hypothetical || future?'hypothetical'
        : /\b(?:cancer|tumou?r|pneumonia|heart attack|stroke)\b/.test(normalized)&&!/\b(?:history of|had a (?:stroke|heart attack)|prior|previous|family history|recovered from|survived)\b/i.test(normalized)?'suspected_condition'
        : subject==='other'?'other_person':historical?'historical_or_resolved':'current';
      if (context === 'historical_or_resolved' && result.length > firstClause &&
          /^(?:now\s+)?(?:it (?:is|has) (?:gone|stopped|cleared up)|not now)$/i.test(normalized)) {
        const previous = result.at(-1)!;
        if (previous.context === 'current') previous.context = 'historical_or_resolved';
      }
      if (/^(?:that was|that is about) (?:my|another)\b/i.test(normalized)) {
        const previous = result.at(-1);
        const corrected = previous && /^sorry$/i.test(previous.quote) ? result.at(-2) : previous;
        if (corrected?.context === 'current') corrected.context = 'other_person';
      }
      const doubleNegAffirm = /\b(?:cannot|can't|couldn't|never)\s+say\s+(?:that\s+)?(?:i|we)\s+(?:have\s+|had\s+)?no\b/i.test(normalized);
      if (negationCue.test(normalized) && !negatedResolution(normalized) && !hasPainException(normalized) && !doubleNegAffirm) {
        negationStart = start;
        if (/\b(?:nothing(?:\s+else)?(?:\s+like)?|neither|without(?:\s+any)?|no\s+sign\s+of)\b/i.test(normalized)
          || (/^(?:no|zero)\b/i.test(normalized) && /\bor\b/i.test(nextPartText))) {
          listNegScope = true;
        }
      } else if (doubleNegAffirm) {
        negationStart = null;
        listNegScope = false;
      }
      if (context !== 'current' || uncertain) { negationStart = null; listNegScope = false; }
      const negative = negationStart !== null;
      sharedUncertainty = ((context === 'current' || orNeitherDisjunction) && uncertain) || inheritedUncertainty;
      result.push({quote,start,end,context,negative,uncertain,negationStart,correction:correctionCue.test(sentence[0])});
    }
  }
  // A short trailing uncertainty marker scopes the preceding single symptom,
  // including question-mark fragments. Keep the complete literal source quote.
  for(let i=1;i<result.length;i++){
    const marker=result[i], previous=result[i-1];
    if(previous.context==='current' && marker.context==='current' &&
      /^(?:(?:but|and)\s+)?(?:i(?: am|'m)?\s+(?:honestly\s+)?)?(?:not sure|unsure|uncertain|cannot tell|can't tell)$/i.test(marker.quote) &&
      (/^[?,\s]*(?:(?:but|and)\s*)?$/i.test(text.slice(previous.end,marker.start)) ||
        /\bor\b/i.test(previous.quote)&&/^[;\s]*$/i.test(text.slice(previous.end,marker.start))) &&
      languageConcepts.filter(c=>c.pattern.test(previous.quote)).length===1){
      previous.uncertain=true;previous.negative=false;previous.negationStart=null;
      previous.end=marker.end;previous.quote=text.slice(previous.start,marker.end);
      result.splice(i,1);i--;
    }
  }
  return result;
}
export function contextAllowsObservation(text:string, quote:string, pattern?:RegExp) {
  const clauses=reportClauses(text).filter(c=>pattern?pattern.test(c.quote):c.quote.includes(quote)||quote.includes(c.quote));
  return !!clauses.length&&clauses.some(c=>c.context==='current')&&!clauses.some(c=>c.context!=='current' && quote.includes(c.quote));
}
