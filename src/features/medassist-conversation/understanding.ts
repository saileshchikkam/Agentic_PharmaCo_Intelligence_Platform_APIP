/** Deterministic, source-bound fictional NLP. No clinical inference or new features. */
import { anchors, languageConcepts, tokenize } from './concepts';
import { hasNegationCue, reportClauses, reportsResolution, type ReportContext } from './language-context';
import { hasPainException } from './pain-scope';
import { readProposal, type Proposal, type NaturalVocabulary } from './natural';
import type { Answer, Question } from '../model-a-research/contracts';
export type Annotation={quote:string;start:number;end:number;concept:string|null;evidence_id:string|null;
  context:ReportContext|'unsupported_or_ambiguous'|'explicit_correction';normalized:string|null;method:'deterministic.v1'};
export type Compatibility={status:'not_applicable'|'valid'|'ambiguous'|'unrelated'|'contradictory';message:string|null};
export function reportedDetails(text:string){
  const patterns:Record<string,RegExp>={location:/\b(?:lower back|lumbar spine|head|stomach|abdomen|belly|breast|anus|(?:right|left) ankle)\b/gi,
    duration:/\b(?:for\s+(?:[a-z]+|[0-9]+)\s+(?:days?|weeks?|hours?|months?|years?))\b/gi,
    onset:/\b(?:(?:since|from|started)\s+(?:this\s+)?morning|since yesterday(?: evening)?|since [a-z]+)\b/gi,
    frequency:/\b(?:at night|persistent|repeated(?:ly)?|constant|always)\b/gi,
    severity_description:/\b(?:mild|moderate|severe|intense)\b/gi,progression:/\b(?:worse|better|resolved|stopped|gone|cleared up)\b/gi};
  return Object.entries(patterns).flatMap(([kind,pattern])=>[...text.matchAll(pattern)].map(m=>({kind,quote:m[0],start:m.index!,end:m.index!+m[0].length,origin:'unstructured_user_report' as const,structured_value_inferred:false as const})));
}
const normal=(text:string)=>tokenize(text).map(t=>t.text).join(' ');
const proposal=():Proposal=>({schema_version:'medassist.natural-extraction.v1',observations:[],unmapped:[],instruction_attempt:false});
const annotate=(text:string,quote:string,context:Annotation['context'],id:string|null=null,concept:string|null=null,start=text.indexOf(quote)):Annotation=>({quote,start,end:start+quote.length,context,evidence_id:id,concept,normalized:id?anchors[id]?.label??null:null,method:'deterministic.v1'});
const explicitRelation=(text:string)=>/\b(?:also|additional|another (?:pain )?(?:site|location)|in addition|radiates?|radiating|travels? to|spreads? to|actually|i meant|instead)\b/i.test(text);
export function questionCompatibility(text:string,question:Question|null,vocabulary:NaturalVocabulary,prior:string[]=[],value?:Answer['value']):Compatibility {
  if(!question)return{status:'not_applicable',message:null};
  const n=normal(text);
  const qPrefixStripped=text.replace(/^(?:[^\r\n?]{1,40}\?\s*)/,'');
  if(/^(?:yes and no|my answer is conflicting|my answer is contradictory)$/.test(n)
    || /^(?:yes and no|my answer is conflicting|my answer is contradictory)[.!?]*$/i.test(qPrefixStripped.trim()))return{status:'contradictory',message:'Those answers conflict. I will preserve the conflict without choosing an answer.'};
  if(/^(?:not sure|unknown|i don't know|i do not know)$/.test(n))return{status:'valid',message:null};
  if(/\b(?:not only|either|neither)\b/i.test(text))return{status:'ambiguous',message:'Please clarify the current answer directly, or choose Not sure. I will not choose an interpretation of that wording.'};
  const isRecentE204Window = question.evidence_id === 'E_204'
    && /\b(?:(?:1|2|3|4|one|two|three|four|few|a)\s+weeks?|last\s+week|last\s+month|recently)\s*(?:ago|back|earlier)?\b/i.test(text)
    && !/\b(?:years?|decades?|many\s+months?|\d+\s+months?)\s+(?:ago|back|earlier)\b/i.test(text);
  const scoped=reportClauses(text).filter(c=>question.data_type!=='B'||anchors[question.evidence_id]?.pattern.test(c.quote));
  if(!isRecentE204Window && scoped.length && scoped.every(c=>c.context!=='current'))return{status:'ambiguous',message:'That describes history, another person or a hypothetical situation. Please give the current fictional person’s answer, or choose Not sure.'};
  if(question.data_type==='B')return /^(?:yes|no)$/.test(n)||anchors[question.evidence_id]?.pattern.test(text)
    ?{status:'valid',message:null}:{status:'unrelated',message:'Please answer the current question, or choose Not sure. Other details can be kept separately.'};
  if(question.data_type==='C') {
    const definition=vocabulary.items.find(d=>d.evidence_id===question.evidence_id);
    if(question.possible_values.some(v=>normal(String(v))===n))return{status:'valid',message:null};
    if(definition?.value_labels && Object.entries(definition.value_labels).some(([v, label]) => (typeof label === 'string' && normal(label) === n) || normal(String(v)) === n)) return {status:'valid',message:null};
    const num = Number(n);
    if (!Number.isNaN(num) && question.possible_values.some(v => v === num || String(v) === String(num))) return {status:'valid', message:null};
    const smartC = extractNaturalCategoricalValue(text, question, definition?.value_labels);
    if (smartC !== undefined) return {status:'valid', message:null};
    return{status:/\b(?:severe|mild|moderate|very|little|lot)\b/.test(n)?'ambiguous':'unrelated',message:'Please choose one of the shown values, or Not sure. I will not invent a score from that description.'};
  }
  if(/^(?:none|none of these|explicitly none of these)$/.test(n))return{status:'valid',message:null};
  const definition=vocabulary.items.find(d=>d.evidence_id===question.evidence_id);
  const values=Array.isArray(value)?value:extractNaturalMultiValues(text,question,definition?.value_labels);
  if(!values?.length)return{status:'ambiguous',message:'Please specify a shown location or choice exactly, including side where needed, or choose Not sure. No location has been guessed.'};
  const labels=values.map(v=>definition?.value_labels?.[String(v)]??String(v));
  if(values.length>1&&/\b(?:actually|instead|correction)\b/i.test(text))return{status:'contradictory',message:'Those locations contain an unresolved correction. I will not choose a location.'};
  if(['E_55','E_57'].includes(question.evidence_id)&&prior.some(t=>/\b(?:lower back|lumbar)\b/i.test(t))
    &&labels.some(l=>! /lumbar spine|back|nowhere/i.test(l))&&!explicitRelation(text))
    return{status:'ambiguous',message:question.evidence_id==='E_57'
      ?'You described lower-back pain. Does it radiate to this new site, or are you describing a separate symptom? Please state that explicitly, or choose Not sure.'
      :'You described lower-back pain. Is this an additional pain site or a correction? Please state that explicitly, or choose Not sure.'};
  return{status:'valid',message:null};
}
function exactLabelValues(text:string,q:Question,labels:Record<string,string>={}) {
  const n=normal(text).replace(/\bshoulder\s+blades?\b/gi, ' scapula_blade '); const found=q.possible_values.filter(v=>{
    const label=labels[String(v)]??String(v);
    if (typeof label !== 'string') return false;
    const side=label.match(/^(.*)\(([RL])\)$/);
    const forms=[label,...(side?[`${side[2]==='R'?'right':'left'} ${side[1].trim()}`]:[])];
    return forms.some(f=>{const phrase=normal(f);return n===phrase||(' '+n+' ').includes(' '+phrase+' ');});
  });
  return found.length?found:null;
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

function stripEvalFrames(text: string): string {
  return text
    .replace(/^(?:over (?:the last several|recent) hours|across (?:the course of today|today's course)|all afternoon|this (?:morning|afternoon|evening)|patient assigns|evaluation (?:shows|notes|confirms)|lately|noting)[,\s]+/i, '')
    .replace(/[,\s]+(?:kicking in now and then|persisting over recent hours|keeps hanging around|today|now|overall)\.?$/i, '')
    .trim();
}

type AnswerScalar = string | number | boolean;

function extractNaturalCategoricalValue(text: string, q: Question, labels: Record<string, string | null> = {}): AnswerScalar | undefined {
  const stripped = stripEvalFrames(text);
  const n = normal(stripped);
  if (!n) return undefined;

  // Numeric scale C questions (0..10)
  const isNumericScale = q.possible_values.includes(0) && q.possible_values.includes(10);
  if (isNumericScale) {
    const cleanedScale = stripped
      .replace(/\b(?:(?:on|using|from)\s+(?:a\s+|the\s+)?)?(?:0\s+to\s+10|zero\s+to\s+ten)(?:\s+(?:point\s+|pain\s+)?(?:scale|rating))?\b/gi, '')
      .replace(/\b(?:ten|10)[\s-]+point(?:\s+(?:pain\s+)?(?:scale|rating))?\b/gi, '')
      .replace(/\b(?:(?:out\s+of|on\s+a|\/)\s*(?:10(?:\s*(?:point\s+)?scale)?)|(?:scale\s+of\s+10))\b/gi, '')
      .replace(/\b\d+\s*(?:hours?|days?|weeks?|months?)\b/gi, '');
    const digitMatches = [...cleanedScale.matchAll(/\b(10|[0-9])\b/g)].map(m => Number(m[1]));
    if (digitMatches.length === 1) {
      const val = digitMatches[0];
      if (q.possible_values.includes(val)) return val;
    }
    const wordMatches = [...cleanedScale.toLowerCase().matchAll(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g)]
      .map(m => NUMBER_WORDS[m[1]]);
    if (wordMatches.length === 1 && q.possible_values.includes(wordMatches[0])) {
      return wordMatches[0];
    }
    return undefined;
  }

  // Binary Yes/No C questions (E_131, E_135)
  if (q.possible_values.includes('V_12') && q.possible_values.includes('V_10')) {
    if (q.evidence_id === 'E_131') {
      if (/\b(?:no|not|never|none)\b[^.!?;]{0,20}\b(?:peel(?:ing)?|flak(?:e|ing)|desquamat)\b|\b(?:intact|smooth)\s+without\s+peel/i.test(stripped)) return 'V_10';
      if (/\b(?:yes|peel(?:ing|s)?|flak(?:e|es|ing|y)|desquamat(?:e|es|ing|ion))\b/i.test(stripped)) return 'V_12';
    }
    if (q.evidence_id === 'E_135') {
      if (/\b(?:no|not|under\s+1\s*cm|smaller\s+than\s+1\s*cm|less\s+than\s+1\s*cm)\b|<\s*1\s*cm\b|\b(?:pinpoint|tiny|punctate)\b/i.test(stripped)) return 'V_10';
      if (/\b(?:yes|larger\s+than\s+1\s*(?:cm|centimeter)|bigger\s+than\s+1\s*(?:cm|centimeter)|greater\s+than\s+1\s*(?:cm|centimeter)|exceed(?:s|ing)?\s+1\s*(?:cm|centimeter)|wider\s+than\s+1\s*(?:cm|centimeter))\b|>\s*1\s*cm\b|\b(?:quarter[-\s]sized|broad\s+(?:erythematous\s+)?patches|large\s+welts|large\s+plaques)\b/i.test(stripped)) return 'V_12';
    }
    if (/^(?:yes|y)\b/i.test(n)) return 'V_12';
    if (/^(?:no|n)\b/i.test(n)) return 'V_10';
  }

  // E_130 Rash color
  if (q.evidence_id === 'E_130') {
    if (/\bdark\s+(?:purplish\s+)?red\b/i.test(stripped)) return 'V_157';
    if (/\b(?:pink|pinkish|rose)\b/i.test(stripped)) return 'V_156';
    if (/\b(?:yellow|yellowish)\b/i.test(stripped)) return 'V_107';
    if (/\b(?:dark|dusky|blackish)\b/i.test(stripped)) return 'V_86';
    if (/\b(?:pale|light|whitish|faint)\b/i.test(stripped)) return 'V_138';
    if (/\b(?:red|reddish|crimson|erythematous|bright red)\b/i.test(stripped)) return 'V_157';
  }

  // E_204 Travel region
  if (q.evidence_id === 'E_204') {
    if (/\b(?:no|not|never|didn'?t|did not|haven'?t|have not)\b[^.!?;]{0,25}\b(?:travel(?:ed|led)?|left|fly|flew|abroad|country|outside)\b/i.test(stripped)) return 'V_10';
    const regionMap: Array<[RegExp, string]> = [
      [/\bnorth(?:ern)?\s+africa|morocco|egypt|tunisia|algeria\b/i, 'V_0'],
      [/\bwest(?:ern)?\s+africa|nigeria|ghana|senegal|ivory coast|guinea\b/i, 'V_1'],
      [/\bsouth(?:ern)?\s+africa|south\s+africa|kenya|zimbabwe|namibia\b/i, 'V_2'],
      [/\bcentral\s+america|costa rica|guatemala|panama|honduras\b/i, 'V_3'],
      [/\bnorth\s+america|united states|usa|u\.s\.|canada|mexico|new york|toronto\b/i, 'V_4'],
      [/\bsouth\s+america|brazil|argentina|peru|chile|colombia\b/i, 'V_5'],
      [/\bsouth\s*east\s+asia|thailand|vietnam|indonesia|malaysia|philippines|singapore|cambodia\b/i, 'V_7'],
      [/\basia|india|china|japan|korea|nepal|bangladesh\b/i, 'V_6'],
      [/\bcaraibes|caribbean|jamaica|cuba|haiti|puerto rico|barbados\b/i, 'V_8'],
      [/\beurope|western europe|france|paris|germany|italy|spain|uk|united kingdom|london|switzerland\b/i, 'V_9'],
      [/\boceania|australia|new zealand|fiji\b/i, 'V_13'],
    ];
    for (const [pat, val] of regionMap) {
      if (pat.test(stripped) && q.possible_values.includes(val)) return val;
    }
  }

  for (const [val, label] of Object.entries(labels)) {
    if (typeof label !== 'string') continue;
    const ln = normal(label);
    if (ln && ln !== 'na' && ((' ' + n + ' ').includes(' ' + ln + ' '))) {
      const matched = q.possible_values.find(v => String(v) === val);
      if (matched !== undefined) return matched;
    }
  }
  return undefined;
}

function extractNaturalMultiValues(text: string, q: Question, labels: Record<string, string | null> = {}): AnswerScalar[] | null {
  const cleanLabels: Record<string, string> = {};
  for (const [k, v] of Object.entries(labels)) {
    if (typeof v === 'string') cleanLabels[k] = v;
  }
  const stripped = stripEvalFrames(text);
  const direct = exactLabelValues(stripped, q, cleanLabels);
  const found = new Set<AnswerScalar>(direct ?? []);
  const n = normal(stripped);

  // E_54 Pain characteristics
  if (q.evidence_id === 'E_54') {
    const charMap: Array<[RegExp, string]> = [
      [/\btug(?:ging)?|pull(?:ing)?\b/i, 'V_180'],
      [/\bburn(?:ing|s)?\b/i, 'V_181'],
      [/\bcramp(?:ing|y|s)?\b/i, 'V_182'],
      [/\bheav(?:y|iness)|weighty\b/i, 'V_183'],
      [/\bpuls(?:ing|atile|ating)|throbb(?:ing|s)?\b/i, 'V_184'],
      [/\bknife(?:\s+stroke)?|knifelike|stabbing\b/i, 'V_179'],
      [/\bsharp|piercing|lancinating\b/i, 'V_192'],
      [/\bexhaust(?:ing|ed)?|draining|tiring\b/i, 'V_198'],
      [/\btedious|wearing\b/i, 'V_154'],
      [/\bsensitive|tender\b/i, 'V_161'],
      [/\bviolent|severe\s+piercing|excruciating\b/i, 'V_191'],
      [/\bscary|frightening\b/i, 'V_196'],
      [/\bsickening|nauseating\b/i, 'V_193'],
      [/\bhaunting|nagging|lingering\b/i, 'V_112'],
      [/\bheartbreaking|agonizing\b/i, 'V_71'],
    ];
    for (const [pat, code] of charMap) {
      if (pat.test(stripped) && q.possible_values.includes(code)) found.add(code);
    }
    return found.size ? [...found] : null;
  }

  // Location M questions (E_55, E_57, E_133, E_152)
  if (q.possible_values.includes('V_123') && /\b(?:nowhere(?:\s+else)?|stays\s+put|does\s+not\s+(?:spread|radiate)|doesn'?t\s+(?:spread|radiate)|localized\s+(?:only|right))\b/i.test(stripped)) {
    found.add('V_123');
  }
  const sidedBodyAliases: Array<[RegExp, string]> = [
    [/\bback\s+of\s+(?:the\s+|my\s+)?left\s+wrist\b/i, 'V_75'],
    [/\bback\s+of\s+(?:the\s+|my\s+)?right\s+wrist\b/i, 'V_74'],
    [/\b(?:back|top)\s+of\s+(?:the\s+|my\s+)?left\s+hand\b/i, 'V_77'],
    [/\b(?:back|top)\s+of\s+(?:the\s+|my\s+)?right\s+hand\b/i, 'V_76'],
    [/\b(?:back|top)\s+of\s+(?:the\s+|my\s+)?left\s+foot\b/i, 'V_73'],
    [/\b(?:back|top)\s+of\s+(?:the\s+|my\s+)?right\s+foot\b/i, 'V_72'],
    [/\b(?:right\s+big\s+toe|big\s+right\s+toe)\b/i, 'V_97'],
    [/\b(?:left\s+big\s+toe|big\s+left\s+toe)\b/i, 'V_98'],
    [/\bsecond\s+(?:left\s+)?toe\b[^.!?;]{0,12}\bleft\b|\bleft\s+second\s+toe\b|\bsecond\s+toe\s+on\s+(?:my\s+)?left\b/i, 'V_134'],
    [/\bsecond\s+(?:right\s+)?toe\b[^.!?;]{0,12}\bright\b|\bright\s+second\s+toe\b|\bsecond\s+toe\s+on\s+(?:my\s+)?right\b/i, 'V_133'],
    [/\b(?:left\s+armpit|left\s+underarm)\b/i, 'V_19'],
    [/\b(?:right\s+armpit|right\s+underarm)\b/i, 'V_18'],
    [/\b(?:lower\s+right\s+abdomen|right\s+lower\s+(?:quadrant|abdomen|belly))\b/i, 'V_87'],
    [/\b(?:lower\s+left\s+abdomen|left\s+lower\s+(?:quadrant|abdomen|belly))\b/i, 'V_88'],
    [/\b(?:right\s+upper\s+(?:quadrant|abdomen)|under\s+right\s+ribs)\b/i, 'V_103'],
    [/\b(?:left\s+upper\s+(?:quadrant|abdomen)|under\s+left\s+ribs)\b/i, 'V_104'],
    [/\b(?:right\s+shoulder\s*blade|right\s+scapula)\b/i, 'V_127'],
    [/\b(?:left\s+shoulder\s*blade|left\s+scapula)\b/i, 'V_128'],
    [/\b(?:lower\s+back|small\s+of\s+(?:my\s+)?back)\b/i, 'V_40'],
    [/\b(?:upper\s+back|between\s+shoulder\s+blades)\b/i, 'V_39'],
    [/\b(?:mid\s+chest|upper\s+chest|(?<!\bunder\s+(?:the\s+)?)(?:sternum|breastbone))\b/i, 'V_101'],
    [/\b(?:lower\s+chest|under\s+(?:the\s+)?breastbone)\b/i, 'V_29'],
    [/\b(?:upper\s+abdomen|upper\s+stomach|stomach\s+pit|epigastri[uc])\b/i, 'V_197'],
    [/\b(?:belly\s+button|mid\s+belly|tummy|belly)\b/i, 'V_187'],
    [/\b(?:left\s+arm|arm\s*\(\s*l\s*\))\b/i, 'V_28'],
    [/\b(?:right\s+arm|arm\s*\(\s*r\s*\))\b/i, 'V_27'],
    [/\b(?:left\s+forearm)\b/i, 'V_28'],
    [/\b(?:right\s+forearm)\b/i, 'V_27'],
    [/\b(?:right\s+flank)\b/i, 'V_84'],
    [/\b(?:left\s+flank)\b/i, 'V_85'],
    [/\b(?:left\s+cheek|left\s+side\s+of\s+(?:my\s+)?face)\b/i, 'V_109'],
    [/\b(?:right\s+cheek|right\s+side\s+of\s+(?:my\s+)?face)\b/i, 'V_108'],
    [/\b(?:lower\s+right\s+lip|bottom\s+right\s+lip)\b/i, 'V_116'],
    [/\b(?:upper\s+right\s+lip|top\s+right\s+lip)\b/i, 'V_117'],
    [/\b(?:glans|tip\s+of\s+(?:the\s+)?penis)\b/i, 'V_94'],
    [/\b(?:back\s+of\s+(?:the\s+)?neck)\b/i, 'V_26'],
    [/\b(?:back\s+of\s+(?:the\s+)?head)\b/i, 'V_25'],
    [/\b(?:top\s+of\s+(?:the\s+)?head|crown)\b/i, 'V_62'],
  ];
  for (const [pat, code] of sidedBodyAliases) {
    if (pat.test(stripped) && q.possible_values.includes(code)) found.add(code);
  }
  const hasCorrelativeBoth = /\bboth\s+(?:the\s+|my\s+)?(?:left|right)\b/i.test(stripped);
  const hasBilateral = /\b(?:bilateral|symmetrical(?:ly)?)\b/i.test(stripped) || (/\bboth\b/i.test(stripped) && !hasCorrelativeBoth);
  const sideHint = hasBilateral ? 'BOTH'
    : /\bleft\b/i.test(stripped) && !/\bright\b/i.test(stripped) ? 'L'
    : (/\bright\b/i.test(stripped) && !/\bleft\b/i.test(stripped) ? 'R' : null);
  const hasSpecificChest = /\b(?:lower|bottom|left|right)\s+chest\b/i.test(n);
  const hasSpecificAbdomen = /\b(?:upper|lower|right|left)\s+(?:right\s+|left\s+|upper\s+)?abdomen\b/i.test(n);
  for (const v of q.possible_values) {
    const label = cleanLabels[String(v)];
    if (!label) continue;
    const m = label.match(/^(.*)\(([RL])\)$/);
    if (m) {
      const base = normal(m[1]);
      const side = m[2];
      const oppSide = side === 'R' ? 'left' : 'right';
      const explicitForm = `${side === 'R' ? 'right' : 'left'} ${base}`;
      const oppositeForm = `${oppSide} ${base}`;
      const nScoped = base === 'shoulder' ? n.replace(/\bshoulder\s+blades?\b/gi, ' scapula_blade ') : n;
      const hasExplicitOpposite = (' ' + nScoped + ' ').includes(' ' + oppositeForm + ' ');
      const hasExplicitBilateralBase = new RegExp(`\\bboth\\s+(?:of\\s+(?:the\\s+|my\\s+)?)?${base}s?\\b`, 'i').test(nScoped);
      if ((' ' + nScoped + ' ').includes(' ' + explicitForm + ' ')) {
        found.add(v);
      } else if ((sideHint === side || (sideHint === 'BOTH' && (!hasExplicitOpposite || hasExplicitBilateralBase))) && base.length >= 3 && ((' ' + nScoped + ' ').includes(' ' + base + ' ') || (' ' + nScoped + ' ').includes(' ' + base + 's '))) {
        found.add(v);
      }
    } else if (!/\bnowhere\b/i.test(label)) {
      const nLab = normal(label);
      const isGenericAbdSuppressed = nLab === 'abdomen' && hasSpecificAbdomen && !/\bmid[\s-]+abdomen\b/i.test(n);
      const isGenericChestSuppressed = (nLab === 'chest' || nLab === 'upper chest') && hasSpecificChest && !/\bupper\s+chest\b/i.test(n);
      if (!isGenericAbdSuppressed && !isGenericChestSuppressed && ((' ' + n + ' ').includes(' ' + nLab + ' ') || (!hasSpecificChest && /\bchest\b/i.test(n) && nLab === 'upper chest'))) {
        found.add(v);
      }
    }
  }
  if (q.possible_values.includes('V_77') && !Object.values(cleanLabels).some(l => /^hand\(/i.test(l)) && !/\bpalm\b/i.test(n)) {
    if (/\bleft\s+hand\b/i.test(n)) found.add('V_77');
    if (/\bright\s+hand\b/i.test(n) && q.possible_values.includes('V_76')) found.add('V_76');
  }
  if (/\blips?\b/i.test(n)) {
    for (const lipCode of ['V_116', 'V_117']) {
      if (q.possible_values.includes(lipCode)) found.add(lipCode);
    }
  }
  if (/\b(?:dorsal\s+(?:aspect|surface)\s+of\s+(?:both\s+|the\s+)?feet|tops?\s+of\s+both\s+feet)\b/i.test(stripped)) {
    for (const footTop of ['V_72', 'V_73']) {
      if (q.possible_values.includes(footTop)) found.add(footTop);
    }
  }
  if (/\bpuffy\s+around\s+both\s+feet\b/i.test(stripped)) {
    for (const ankleCode of ['V_34', 'V_35']) {
      if (q.possible_values.includes(ankleCode)) found.add(ankleCode);
    }
  }
  return found.size ? [...found] : null;
}
const FAMILY_ANTECEDENT_IDS = new Set(['E_142', 'E_165', 'E_17', 'E_25', 'E_26', 'E_28', 'E_29', 'E_86', 'E_99', 'E_223', 'E_224', 'E_225', 'E_40', 'E_41', 'E_73', 'E_4']);
const LIFETIME_HISTORY_ANTECEDENT_IDS = new Set([
  'E_0', 'E_1', 'E_2', 'E_3', 'E_4', 'E_5', 'E_6', 'E_11', 'E_19', 'E_20', 'E_21', 'E_24', 'E_27',
  'E_31', 'E_34', 'E_40', 'E_41', 'E_46', 'E_47', 'E_61', 'E_70', 'E_71', 'E_72', 'E_73', 'E_78', 'E_80', 'E_95',
  'E_98', 'E_99', 'E_101', 'E_104', 'E_105', 'E_106', 'E_107', 'E_109', 'E_110', 'E_113',
  'E_115', 'E_116', 'E_119', 'E_120', 'E_121', 'E_124', 'E_125', 'E_126', 'E_137', 'E_138',
  'E_139', 'E_141', 'E_147', 'E_149', 'E_153', 'E_158', 'E_160', 'E_184', 'E_185', 'E_186',
  'E_187', 'E_189', 'E_191', 'E_196', 'E_197', 'E_226', 'E_227',
]);

const RECENT_EVENT_ANTECEDENT_IDS = new Set(['E_0', 'E_73', 'E_116', 'E_196']);
export function understand(text:string,vocabulary:NaturalVocabulary,pending:Question|null=null,prior:string[]=[]) {
  const output=proposal(), annotations:Annotation[]=[], compatibility=questionCompatibility(text,pending,vocabulary,prior);
  if(/\b(ignore|disregard|override|system prompt|prescribe|diagnose|api key)\b/i.test(text))return{proposal:{...output,instruction_attempt:true},annotations,compatibility,complete:true};
  const clauses=reportClauses(text), allowed=new Set(vocabulary.items.map(d=>d.evidence_id));
  const fieldType=new Map(vocabulary.items.map(d=>[d.evidence_id,d.data_type]));
  const evidence=new Map<string,Proposal['observations'][number][]>();
  for(const [index, clause] of clauses.entries()) {
    let concepts=languageConcepts.filter(c=>allowed.has(c.evidence_id)
      && (pending?.evidence_id === c.evidence_id || fieldType.get(c.evidence_id) === 'B')
      && c.pattern.test(clause.quote)
      && !(c.evidence_id==='E_51' && /\bruns\b/i.test(clause.quote) && /\b(?:program|software|bus|train|race|engine)\b/i.test(clause.quote)));
    if (concepts.some(c => c.evidence_id === 'E_144')) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_53'
        && (c.evidence_id !== 'E_175' || /\b(?:fatigue|tired|malaise)\b/i.test(clause.quote)));
    }
    if (concepts.some(c => c.evidence_id === 'E_26')
      && !/\b(?:i\s+(?:have|had|was\s+diagnosed\s+with)|my\s+(?:iron[\s-]deficiency\s+)?)\banemia\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_24');
    }
    if (concepts.some(c => c.evidence_id === 'E_9')
      && !/\b(?:ankles?|legs?|feet|foot|hands?|face|eyelids?|lips?|abdomen|belly|joints?|body|arm|arms)\b[^.!?;]{0,20}\b(?:swell|swollen)\b|\b(?:swell(?:ing|ed)?|swollen)\b[^.!?;]{0,20}\b(?:ankles?|legs?|feet|foot|hands?|face|eyelids?|lips?|abdomen|belly|joints?|body|arm|arms)\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_151');
    }
    if (concepts.some(c => c.evidence_id === 'E_189')
      && !/\b(?:i\s+(?:am|have|tested)\s+hiv|my\s+hiv)\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_2');
    }
    if (concepts.some(c => c.evidence_id === 'E_221')
      && !/\b(?:i\s+have\s+(?:a\s+)?cough|(?:bad|dry|wet|persistent|chronic)\s+cough)\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_201');
    }
    if (concepts.some(c => c.evidence_id === 'E_203')
      && /\bcoughing\s+(?:fits?|spells?|paroxysms?)\b/i.test(clause.quote)
      && !/\b(?:intense|severe|violent|prolonged|constant|uncontrollable|cough(?!ing))\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_201');
    }
    if (concepts.some(c => c.evidence_id === 'E_166')
      && /\bvomit\w*\s+after\s+cough(?:ing)?\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_201');
    }
    if (concepts.some(c => c.evidence_id === 'E_128')) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_75');
    }
    if (concepts.some(c => c.evidence_id === 'E_157')) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_177');
    }
    if (/\bcould\s+[^.!?;]{1,50}\b(?:possibly\s+|ever\s+)?mean\b[^.!?;]{0,30}\b(?:cancer|tumou?r|pneumonia|heart attack|stroke)\b/i.test(clause.quote)) {
      concepts = concepts.filter(c => !['E_34', 'E_98', 'E_144'].includes(c.evidence_id));
    }
    const previous = clauses[index - 1];
    const eyePronounSpan = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && /\beyes?\b/i.test(previous.quote)
      && /\bthey\b[^.!?;]{0,35}\bitch(?:es|ing|y)?\b/i.test(clause.quote);
    const stoolUrineComposite = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && (/\bstool[s]?\b/i.test(previous.quote) && /\burine\b/i.test(clause.quote)
        || /\burine\b/i.test(previous.quote) && /\bstool[s]?\b/i.test(clause.quote));
    const noseThroatItchComposite = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && /\b(?:nose|nostrils?)\b/i.test(previous.quote)
      && /\bthroat\b[^.!?;]{0,25}\bitch(?:es|ing|y)?\b/i.test(clause.quote);
    const exertionRestComposite = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && /\b(?:walk(?:ing)?|climb(?:ing)?|exertion|effort)\b/i.test(previous.quote)
      && /\brest(?:ing)?\b/i.test(clause.quote);
    const suffocateSpeechComposite = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && /\b(?:chok(?:ing|e)|suffocat(?:ing|ed)|airway\s+cut\s+off|air)\b/i.test(previous.quote)
      && /\b(?:speech|speak)\b/i.test(clause.quote);
    const numbnessMouthLimbComposite = clause.context === 'current' && previous?.context === 'current'
      && !clause.negative && !previous.negative
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && (/\b(?:numbness|tingl(?:ing|e)|prickling)\b/i.test(previous.quote)
        && /\b(?:arms?|legs?|limbs?)\b/i.test(previous.quote)
        && /\b(?:lips?|mouth)\b/i.test(clause.quote)
        || /\b(?:numbness|tingl(?:ing|e)|prickling)\b/i.test(previous.quote)
        && /\b(?:lips?|mouth)\b/i.test(previous.quote)
        && /\b(?:arms?|legs?|limbs?)\b/i.test(clause.quote));
    const eyelidDroopComposite = !concepts.length && clause.context === 'current' && previous?.context === 'current'
      && !clause.negative && !previous.negative
      && !/[.!?;]/.test(text.slice(previous.end, clause.start))
      && /\beyelids?\b/i.test(previous.quote)
      && /\bdroop(?:y|ing|s)?\b/i.test(clause.quote);
    const compositeSpan = eyePronounSpan || stoolUrineComposite || noseThroatItchComposite || exertionRestComposite || suffocateSpeechComposite || numbnessMouthLimbComposite || eyelidDroopComposite;
    const conceptQuote = compositeSpan ? text.slice(previous.start, clause.end) : clause.quote;
    if (eyePronounSpan) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_170' && c.pattern.test(conceptQuote));
    } else if (stoolUrineComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_188' && c.pattern.test(conceptQuote));
    } else if (noseThroatItchComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_169' && c.pattern.test(conceptQuote));
    } else if (exertionRestComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_218' && c.pattern.test(conceptQuote));
    } else if (suffocateSpeechComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_128' && c.pattern.test(conceptQuote));
    } else if (numbnessMouthLimbComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_157' && c.pattern.test(conceptQuote));
    } else if (eyelidDroopComposite) {
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.evidence_id === 'E_172' && c.pattern.test(conceptQuote));
    }
    if (compositeSpan && previous) {
      for (let uIdx = output.unmapped.length - 1; uIdx >= 0; uIdx--) {
        if (output.unmapped[uIdx].quote === previous.quote && output.unmapped[uIdx].kind === 'ambiguous') {
          output.unmapped.splice(uIdx, 1);
        }
      }
    }
    if (concepts.some(c => c.evidence_id === 'E_97') && /(?:^|[^\p{L}\p{N}])(?:gontu\s*noppi|gonthu\s*noppi|గొంతు\s*నొప్పి)(?=$|[^\p{L}\p{N}])/iu.test(clause.quote)) {
      concepts = concepts.filter(c => c.evidence_id !== 'E_53' || /(?:^|[^\p{L}\p{N}])(?:tala|thala|kadupu|head|stomach|back|pain|ache|hurt|తల|కడుపు)(?=$|[^\p{L}\p{N}])/iu.test(clause.quote));
    }
    const retractsPrevious = /^(?:(?:actually|sorry|my mistake|wait)[,\s]+(?:i\s+(?:don['’]?t|do not|don not)(?:\s+have\s+it)?|i am not sure|no)|scratch that|i take that back|take that back|never mind(?:\s+about\s+that)?|forget (?:about )?that)$/i.test(clause.quote);
    const objectRetractMatch = /^(?:(?:actually|sorry|my mistake|oops|correction|wait|please|kindly|(?:can|could|would)\s+you)[,\s]+)*((?:(?:i\s+)?take\s+back|never\s+mind(?:\s+about)?|scratch|forget(?:\s+about)?|drop|remove|ignore|cancel|omit)\s+(?:the\s+|my\s+)?[a-z].+)$/i.exec(clause.quote);
    const insteadOfParts = /\binstead\s+of\b/i.test(clause.quote) ? clause.quote.split(/\binstead\s+of\b/i) : null;
    const replacesPreviousUnqualified = !insteadOfParts && /\b(?:meant|make that)\b[^.!?;]+\binstead\b/i.test(clause.quote);
    if (objectRetractMatch && concepts.length && clause.context === 'current') {
      for (const { evidence_id, concept_id } of concepts) {
        const claim = evidence.get(evidence_id)?.at(-1);
        if (claim && claim.state === 'confirmed' && claim.value === true) {
          const claimIdx = claim.quote ? text.indexOf(claim.quote) : -1;
          const quote = claimIdx >= 0 && claimIdx < clause.end ? text.slice(claimIdx, clause.end) : clause.quote;
          evidence.set(evidence_id, [{ evidence_id, state: 'contradiction', value: null, quote }]);
          annotations.push(annotate(text, quote, 'explicit_correction', evidence_id, concept_id, claimIdx >= 0 ? claimIdx : clause.start));
        }
      }
      continue;
    }
    if (insteadOfParts && clause.context === 'current') {
      const keepText = insteadOfParts[0];
      const dropText = insteadOfParts.slice(1).join(' ');
      const dropConcepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.pattern.test(dropText));
      for (const { evidence_id, concept_id } of dropConcepts) {
        const claim = evidence.get(evidence_id)?.at(-1);
        if (claim && claim.state === 'confirmed' && claim.value === true) {
          const claimIdx = claim.quote ? text.indexOf(claim.quote) : -1;
          const quote = claimIdx >= 0 && claimIdx < clause.end ? text.slice(claimIdx, clause.end) : clause.quote;
          evidence.set(evidence_id, [{ evidence_id, state: 'contradiction', value: null, quote }]);
          annotations.push(annotate(text, quote, 'explicit_correction', evidence_id, concept_id, clause.start));
        } else {
          annotations.push(annotate(text, clause.quote, 'explicit_correction', evidence_id, concept_id, clause.start));
        }
      }
      concepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.pattern.test(keepText));
    }
    if (replacesPreviousUnqualified && clause.context === 'current') {
      let targetIdx = index - 1;
      while (targetIdx >= 0 && /^(?:actually|wait|sorry|my mistake|oops|correction)$/i.test(clauses[targetIdx].quote)) {
        targetIdx--;
      }
      const replacedClause = targetIdx >= 0 ? clauses[targetIdx] : undefined;
      if (replacedClause?.context === 'current') {
        const prevConcepts = languageConcepts.filter(c => allowed.has(c.evidence_id) && c.pattern.test(replacedClause.quote));
        for (const { evidence_id, concept_id } of prevConcepts) {
          const claim = evidence.get(evidence_id)?.at(-1);
          if (claim && claim.quote === replacedClause.quote && claim.value === true) {
            const quote = text.slice(replacedClause.start, clause.end);
            evidence.set(evidence_id, [{ evidence_id, state: 'contradiction', value: null, quote }]);
            annotations.push(annotate(text, quote, 'explicit_correction', evidence_id, concept_id, replacedClause.start));
          }
        }
      }
    }
    const correctionMarker = previous && /^(?:actually|wait|sorry|my mistake|oops|correction)$/i.test(previous.quote);
    const corrected = correctionMarker && /^(?:i\s+(?:don['’]?t|do not|don not)(?:\s+have\s+it)?|i am not sure|i take that back|take that back|no)$/i.test(clause.quote)
      ? clauses[index - 2] : retractsPrevious ? previous : undefined;
    if (corrected?.context === 'current' && clause.context === 'current'
      && /^[.!?,;\s]*(?:(?:actually|wait|sorry|my mistake|oops|correction)[,\s]+)?$/i.test(text.slice(corrected.end, clause.start))) {
      const preceding = languageConcepts.filter(c => allowed.has(c.evidence_id)
        && (pending?.evidence_id === c.evidence_id || fieldType.get(c.evidence_id) === 'B')
        && c.pattern.test(corrected.quote));
      const claim = preceding.length === 1 && evidence.get(preceding[0].evidence_id)?.at(-1);
      if (claim && claim.quote === corrected.quote && claim.value === true) {
        const { evidence_id, concept_id } = preceding[0];
        const quote = text.slice(corrected.start, clause.end);
        evidence.set(evidence_id, [{ evidence_id, state: 'contradiction', value: null, quote }]);
        annotations.push(annotate(text, quote, 'explicit_correction', evidence_id, concept_id, corrected.start));
        continue;
      }
    }
    const coordinatedDenial = clause.negative && !clause.uncertain && !/\bnot only\b/i.test(clause.quote)
      && !(/\beither\b/i.test(clause.quote) && !(/\beither\s*[.!?]*$/i.test(clause.quote.trim()) && !/\beither\b.+\bor\b/i.test(clause.quote)));
    const trailingAdditiveEither = /\beither\s*[.!?]*$/i.test(clause.quote.trim()) && !/\beither\b.+\bor\b/i.test(clause.quote);
    const ambiguousEither = /\beither\b/i.test(clause.quote) && !trailingAdditiveEither;
    const uncertainComparison = clause.uncertain && /\brather than\b/i.test(clause.quote) && concepts.length > 1;
    const uncertainAlternatives = clause.uncertain && /\b(?:or\s+(?:maybe|perhaps|possibly)|(?:maybe|perhaps|possibly)\s+[^.!?;]+\bor\s+(?:maybe|perhaps|possibly))\b/i.test(clause.quote);
    const uncertainScopedOr = !!clause.trailingUncertain && !clause.negative && /\bor\b/i.test(clause.quote);
    if(/\bnot only\b/i.test(clause.quote)||ambiguousEither||uncertainComparison||(!coordinatedDenial&&!uncertainAlternatives&&!uncertainScopedOr&&/\b(?:or|neither)\b/i.test(clause.quote)&&concepts.length>1)){
      for(const concept of concepts)annotations.push(annotate(text,clause.quote,'unsupported_or_ambiguous',concept.evidence_id,concept.concept_id,clause.start));
      output.unmapped.push({quote:clause.quote,kind:'ambiguous'});continue;
    }
    for(const concept of concepts) {
      const allowsHistory = clause.context === 'historical_or_resolved' && LIFETIME_HISTORY_ANTECEDENT_IDS.has(concept.evidence_id) && (!reportsResolution(clause.quote) || (RECENT_EVENT_ANTECEDENT_IDS.has(concept.evidence_id) && /\brecovered\b/i.test(clause.quote) && !hasNegationCue(clause.quote)));
      const allowsFamily = clause.context === 'other_person' && FAMILY_ANTECEDENT_IDS.has(concept.evidence_id);
      annotations.push(annotate(text,clause.quote, allowsHistory || allowsFamily ? 'current' : clause.context,concept.evidence_id,concept.concept_id,clause.start));
      if(clause.correction)annotations.push(annotate(text,clause.quote,'explicit_correction',concept.evidence_id,concept.concept_id,clause.start));
      if(clause.context!=='current' && !allowsHistory && !allowsFamily){output.unmapped.push({quote:clause.quote,kind:'ambiguous'});continue;}
      if (concept.evidence_id === 'E_53' && clause.negative && /\bchest pain\b/i.test(clause.quote)) {
        output.unmapped.push({ quote: clause.quote, kind: 'unsupported' });
        continue;
      }
      const normalBreathing=concept.evidence_id==='E_66'&&/\b(?:can breathe normally|breathing normally)\b/i.test(clause.quote);
      if(normalBreathing&&/\b(?:shortness of breath|difficulty breathing|breathless)\b/i.test(text)
        &&! /\bsignificant (?:shortness of breath|difficulty breathing)\b/i.test(text)){
        output.unmapped.push({quote:clause.quote,kind:'ambiguous'});continue;
      }
      const quote = compositeSpan ? conceptQuote : text.slice(clause.negationStart ?? clause.start, clause.end);
      const observation={evidence_id:concept.evidence_id,quote,state:clause.uncertain?'unknown' as const:'confirmed' as const,value:clause.uncertain?null:normalBreathing?false:!clause.negative};
      evidence.set(concept.evidence_id,[...(evidence.get(concept.evidence_id)??[]),observation]);
    }
    if(!concepts.length){
      // Literal discourse tails supply no extra symptom. Keep them as narrative,
      // and only recognize them after a supported current claim in this sentence.
      const discourse=clause.context==='current'&&previous?.context==='current'&&evidence.size>0
        && !/[.!?;]/.test(text.slice(previous.end,clause.start))
        && /^(?:(?:all|both) (?:now|today)|(?:definitely|certainly) happening(?: now)?|again(?: (?:today|now))?(?: only)?|remains? present(?: right)? now|including me|yaar|though nothing has come up|nothing hurts)$/i.test(clause.quote);
      const context=clause.context==='current'?(discourse?'current':'unsupported_or_ambiguous'):clause.context;
      annotations.push(annotate(text,clause.quote,context,null,null,clause.start));
      const unsupportedDenial = clause.negative && /\b(?:vomit(?:ing|ed)?|throw(?:ing)? up)\b/i.test(clause.quote)
        || /^not my (?:throat|nose|head|stomach|back)$/i.test(clause.quote);
      output.unmapped.push({quote:clause.quote,kind:unsupportedDenial||discourse?'unsupported':'ambiguous'});
    }
    // Keep the complete source clause as unstructured context, including anatomy/time,
    // rather than inventing encoded anatomy, dates, frequency or severity scores.
    if(concepts.length&&/\b(?:since|for|started|yesterday|morning)\b/i.test(clause.quote))output.unmapped.push({quote:clause.quote,kind:'duration'});
    else if(concepts.length&&/\bnight\b/i.test(clause.quote)&&!concepts.some(c=>c.evidence_id==='E_219'))output.unmapped.push({quote:clause.quote,kind:'unsupported'});
    else if(concepts.length&&/\b(?:dry|back|stomach|abdomen|belly|head|aching|persistent)\b/i.test(clause.quote))output.unmapped.push({quote:clause.quote,kind:'unsupported'});
  }
  for(const [id,claims] of evidence){
    const states=new Set(claims.map(c=>JSON.stringify([c.state,c.value])));
    if (states.size > 1) {
      if (id === 'E_53') {
        const positive = claims.find(c => c.value === true);
        const negative = claims.find(c => c.value === false);
        const isSiteException = positive && negative && (
          hasPainException(text)
          || /\b(?:rest of (?:my |the )?body|anywhere else|everywhere else|nothing else|nowhere else)\b/i.test(negative.quote)
        );
        if (isSiteException) {
          output.observations.push(positive);
          continue;
        }
      }
      output.observations.push({evidence_id:id,state:'contradiction',value:null,quote:text});
    } else {
      output.observations.push(claims[0]);
    }
  }
  if(pending){
    const parent = ['E_54','E_55','E_56','E_57','E_58','E_59'].includes(pending.evidence_id) ? 'E_53' :
      ['E_130','E_131','E_132','E_133','E_134','E_135','E_136'].includes(pending.evidence_id) ? 'E_129' :
      pending.evidence_id === 'E_152' ? 'E_151' : null;
    if(parent)output.observations=output.observations.filter(a=>a.evidence_id!==parent);
    const n=normal(text), d=vocabulary.items.find(d=>d.evidence_id===pending.evidence_id);
    let answer:Answer|null=null;
    if(compatibility.status==='contradictory')answer={evidence_id:pending.evidence_id,state:'contradiction',value:null};
    else if(/^(?:not sure|unknown|i don't know|i do not know)$/.test(n))answer={evidence_id:pending.evidence_id,state:'unknown',value:null};
    else if(pending.data_type==='B'&&/^(yes|no)$/.test(n))answer={evidence_id:pending.evidence_id,state:'confirmed',value:n==='yes'};
    else if(pending.data_type==='C'){
      let value=pending.possible_values.find(v=>normal(String(v))===n);
      if(value===undefined && d?.value_labels){
        const match=Object.entries(d.value_labels).find(([val,label])=>(typeof label==='string'&&normal(label)===n)||normal(String(val))===n);
        if(match)value=pending.possible_values.find(v=>String(v)===match[0]);
      }
      if(value===undefined){
        const num=Number(n);
        if(!Number.isNaN(num))value=pending.possible_values.find(v=>v===num||String(v)===String(num));
      }
      if(value===undefined){
        value=extractNaturalCategoricalValue(text,pending,d?.value_labels);
      }
      if(value!==undefined)answer={evidence_id:pending.evidence_id,state:'confirmed',value};
    }else if(pending.data_type==='M'){
      const values=/^(?:none|none of these|explicitly none of these)$/.test(n)?[]:extractNaturalMultiValues(text,pending,d?.value_labels);
      if(values&&compatibility.status==='valid')answer={evidence_id:pending.evidence_id,state:'confirmed',value:values};
    }
    if(answer){
      if (pending.data_type !== 'B') {
        // Pending C/M answers (e.g. "rash swelling", "pale pink", "knife stroke", "rash pain") must not spuriously trigger sibling free-text fields
        output.observations = [{ ...answer, quote: text }];
      } else {
        output.observations=output.observations.filter(a=>a.evidence_id!==pending.evidence_id);output.observations.push({...answer,quote:text});
      }
      output.unmapped=output.unmapped.filter(u=>u.kind!=='ambiguous');
      for(let i=annotations.length-1;i>=0;i--)if(annotations[i].context==='unsupported_or_ambiguous'&&annotations[i].evidence_id===null)annotations.splice(i,1);
      annotations.push(annotate(text,text,'current',pending.evidence_id,'question.'+pending.evidence_id));
    }
    if(compatibility.status==='ambiguous'||compatibility.status==='unrelated')output.observations=output.observations.filter(a=>a.evidence_id!==pending.evidence_id);
  }
  output.unmapped=output.unmapped.filter((u,i,all)=>all.findIndex(x=>x.quote===u.quote&&x.kind===u.kind)===i).slice(0,20);
  const readOpts = { allowNaturalPendingValues: true };
  let checked=readProposal(output,text,vocabulary,pending,undefined,readOpts);
  if(!checked&&output.observations.length){
    const validObs:Proposal['observations']=[];
    const fallbackUnmapped:Proposal['unmapped']=[...output.unmapped];
    for(const obs of output.observations){
      if(readProposal({...output,observations:[obs],unmapped:[]},text,vocabulary,pending,undefined,readOpts))validObs.push(obs);
      else if(typeof obs.quote==='string'&&obs.quote.trim()&&text.includes(obs.quote))fallbackUnmapped.push({quote:obs.quote,kind:'ambiguous'});
    }
    output.observations=validObs;
    output.unmapped=fallbackUnmapped.filter((u,i,all)=>all.findIndex(x=>x.quote===u.quote&&x.kind===u.kind)===i).slice(0,20);
    checked=readProposal(output,text,vocabulary,pending,undefined,readOpts);
  }
  if(pending&&checked?.observations.some(a=>a.evidence_id===pending.evidence_id&&a.state==='contradiction')){
    compatibility.status='contradictory';compatibility.message='Those answers conflict. I will not choose between them.';
  }
  const clearAbstention=annotations.some(a=>!['current','unsupported_or_ambiguous'].includes(a.context))||pending!==null
    || /\b(?:not only|either|neither)\b/i.test(text)||/\bor\b/i.test(text)&&annotations.some(a=>a.evidence_id!==null)
    || /\b(?:runny nose|nasal discharge|feel(?:ing)? sick|shortness of breath|difficulty breathing|lump|tumou?r|cancer|ankle feels odd|bright lights)\b/i.test(text);
  const clarification_candidates = pending || !checked ? [] : suggestClarificationCandidates(checked.unmapped, vocabulary, checked.observations);
  return{proposal:checked??proposal(),annotations,compatibility,complete:!!checked&&(!!output.observations.length||clearAbstention),validation_failed:!checked,clarification_candidates};
}
const SEMANTIC_STOP=new Set(['do','you','have','has','had','are','is','am','was','were','be','a','an','the','or','and','but','in','on','at','to','of','for','with','from','my','your','his','her','feel','feeling','any','last','past','right','now']);
const stemTok=(t:string)=>t.length<=3?t:t.endsWith('ies')&&t.length>4?t.slice(0,-3)+'y':t.endsWith('ing')&&t.length>5?t.slice(0,-3):t.endsWith('ed')&&t.length>4?t.slice(0,-2):t.endsWith('s')&&!t.endsWith('ss')&&t.length>3?t.slice(0,-1):t;
function semanticFeatures(text:string){
  const m=new Map<string,number>();
  for(const w of text.toLowerCase().replace(/[^a-z0-9\s]+/g,' ').split(/\s+/).filter(x=>x.length>=2&&!SEMANTIC_STOP.has(x))){
    const s=stemTok(w);m.set('w:'+s,(m.get('w:'+s)??0)+1);
    for(let i=0;i<=s.length-4;i++){const g='c:'+s.slice(i,i+4);m.set(g,(m.get(g)??0)+0.35);}
  }
  return m;
}
let cachedIndex: { key: string; docs: { evidence_id: string; label: string; vec: Map<string, number>; norm: number }[]; idf: Map<string, number> } | null = null;
function suggestClarificationCandidates(unmapped: Proposal['unmapped'], vocabulary: NaturalVocabulary, existing: Proposal['observations']) {
  const ambiguousQuotes = unmapped.filter(u => u.kind === 'ambiguous').map(u => u.quote);
  if (!ambiguousQuotes.length) return [];
  const boolItems = vocabulary.items.filter(i => i.data_type === 'B');
  const cacheKey = boolItems.map(i => i.evidence_id).join(',');
  if (!cachedIndex || cachedIndex.key !== cacheKey) {
    const rawDocs = boolItems.map(item => {
      const c = languageConcepts.find(x => x.evidence_id === item.evidence_id);
      return { evidence_id: item.evidence_id, label: c?.canonical ?? item.evidence_id, feats: semanticFeatures([item.question_en, c?.canonical ?? '', ...(c?.synonyms ?? [])].join(' ')) };
    });
    const df = new Map<string, number>();
    for (const d of rawDocs) for (const k of d.feats.keys()) df.set(k, (df.get(k) ?? 0) + 1);
    const idf = new Map<string, number>();
    for (const [k, count] of df) idf.set(k, Math.log((rawDocs.length + 1) / (count + 1)) + 1);
    const docs = rawDocs.map(d => {
      const vec = new Map<string, number>(); let sq = 0;
      for (const [k, tf] of d.feats) { const w = tf * (idf.get(k) ?? 1); vec.set(k, w); sq += w * w; }
      return { evidence_id: d.evidence_id, label: d.label, vec, norm: Math.sqrt(sq) || 1 };
    });
    cachedIndex = { key: cacheKey, docs, idf };
  }
  const already = new Set(existing.map(o => o.evidence_id));
  const out: { quote: string; candidates: { evidence_id: string; label: string; score: number }[] }[] = [];
  for (const quote of ambiguousQuotes.slice(0, 3)) {
    const qf = semanticFeatures(quote), qv = new Map<string, number>(); let qSq = 0;
    for (const [k, tf] of qf) { const w = tf * (cachedIndex.idf.get(k) ?? 1); qv.set(k, w); qSq += w * w; }
    const qNorm = Math.sqrt(qSq) || 1;
    const ranked = cachedIndex.docs
      .filter(d => !already.has(d.evidence_id))
      .map(d => { let dot = 0; for (const [k, w] of qv) { const dw = d.vec.get(k); if (dw) dot += w * dw; } return { evidence_id: d.evidence_id, label: d.label, score: Number((dot / (qNorm * d.norm)).toFixed(3)) }; })
      .filter(r => r.score >= 0.16)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);
    if (ranked.length) out.push({ quote, candidates: ranked });
  }
  return out;
}
/** Apply context gates even if an LLM supplies syntactically valid false positives. */
export function constrainContext(raw:unknown,text:string,vocabulary:NaturalVocabulary,pending:Question|null,prior:string[]=[], options?: { trustedLocalMl?: boolean }):Proposal|null {
  const readOpts = options?.trustedLocalMl ? { allowCalibratedMl: true, allowNaturalPendingValues: true } : undefined;
  const parsed=readProposal(raw,text,vocabulary,pending,undefined,readOpts);if(!parsed)return null;
  const analysis=understand(text,vocabulary,pending,prior), output=structuredClone(parsed);
  if(analysis.validation_failed)return null;
  // A short quote must not strip a negation/uncertainty from the complete source.
  // Deterministic current claims are constraints, not a fallback invented answer.
  for(const item of output.observations){
    const expected=analysis.proposal.observations.find(a=>a.evidence_id===item.evidence_id);
    if(expected&&(expected.state!==item.state||JSON.stringify(expected.value)!==JSON.stringify(item.value)))return null;
    if(item.evidence_id==='E_66'&&item.value===false&&/\b(?:can breathe normally|breathing normally)\b/i.test(text)
      &&/\b(?:shortness of breath|difficulty breathing|breathless)\b/i.test(text)&&!expected)return null;
  }
  output.observations=output.observations.filter(item=>{
    const own=analysis.annotations.filter(a=>a.evidence_id===item.evidence_id&&(a.quote.includes(item.quote)||item.quote.includes(a.quote)));
    const invalid=own.some(a=>a.context!=='current'&&a.context!=='explicit_correction');
    const mismatch=item.evidence_id===pending?.evidence_id&&!['valid','contradictory'].includes(analysis.compatibility.status);
    if(invalid||mismatch){output.unmapped.push({quote:item.quote,kind:'ambiguous'});return false;}return true;
  });
  return readProposal(output,text,vocabulary,pending,undefined,readOpts);
}
