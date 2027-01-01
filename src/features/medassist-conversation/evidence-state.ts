import type { Answer } from '../model-a-research/contracts';
import type { ProposalSource, PendingProposal } from './pending-proposal';
import type { NaturalVocabulary } from './natural';
import { languageConcepts } from './concepts';
import { reportClauses, reportsResolution } from './language-context';

export type ContextUpdate = {
 request_id:string; text:string; quote:string; evidence_id:string;
 kind:'reported_resolution'|'retraction_or_attribution';
 status:'unresolved'|'reconciled_by_confirmation';
 accepted_affected:boolean; held_sources:ProposalSource[]; reconciled_by?:string[];
};
const CORRECTION_PHRASE_ALIASES: Array<[RegExp, string[]]> = [
  [/\b(?:neck|cervical)(?:\s+(?:neck|musc(?:le|ular)))?\s+spasms?\b/i, ['E_192']],
  [/\b(?:runny(?:\s+clear)?\s+nose|clear\s+runny\s+nose|stuffy\s+nose|nasal\s+congestion|dripping\s+nose)\b/i, ['E_181']],
  [/\b(?:yellow|green)(?:ish)?\s+(?:nasal|nose|snot|mucus)\b|\bpurulent\s+(?:nasal|rhinorrhea)\b/i, ['E_182']],
  [/\b(?:itchy\s+eyes?|ocular\s+(?:pruritus|itching)|rubbing\s+(?:my\s+)?eyes?)\b/i, ['E_170']],
  [/\b(?:red\s+(?:bloodshot\s+)?eyes?|bloodshot\s+eyes?|conjunctival\s+redness)\b/i, ['E_74']],
  [/\b(?:watery\s+eyes?|tearing\s+eyes?|excessive\s+tears?)\b/i, ['E_127']],
  [/\b(?:myalgia|muscle\s+(?:ache|aches|pain|soreness))\b/i, ['E_144', 'E_175']],
  [/\b(?:bloody\s+(?:red\s+)?stools?|red\s+blood\s+in\s+(?:my\s+)?stools?|hematochezia|rectal\s+bleeding)\b/i, ['E_179']],
  [/\b(?:black\s+(?:tarry\s+)?stools?|tarry\s+stools?|melena)\b/i, ['E_140']],
  [/\b(?:swollen\s+(?:puffy\s+)?ankles?|puffy\s+ankles?|ankle\s+swelling|edema)\b/i, ['E_151']],
  [/\b(?:acid\s+heartburn|heartburn|acid\s+reflux|burning\s+indigestion)\b/i, ['E_173']],
  [/\b(?:lost?\s+(?:sense\s+of\s+)?smell|anosmia|can(?:not|'?t)\s+smell)\b/i, ['E_103']],
  [/\b(?:hoarse(?:ness)?|croaky\s+voice|soft\s+voice|altered\s+voice)\b/i, ['E_212']],
  [/\b(?:headache|migraine|body\s+pain)\b/i, ['E_53']],
  [/\b(?:sore\s+throat|throat\s+(?:pain|ache|soreness))\b/i, ['E_97']],
  [/\b(?:persistent\s+cough|dry\s+cough|cough(?:ing)?)\b/i, ['E_201']],
  [/\b(?:high\s+fever|elevated\s+fever|fever)\b/i, ['E_91']],
  [/\b(?:nausea|nauseous|queasy)\b/i, ['E_148']],
  [/\b(?:watery\s+diarrhea|diarrh(?:ea|oea)|loose\s+stools?)\b/i, ['E_51']],
  [/\b(?:chills|shivers?|rigors?)\b/i, ['E_94']],
  [/\b(?:palpitations?|heart\s+(?:racing|flutter|pounding))\b/i, ['E_155']],
  [/\b(?:lightheaded(?:ness)?|dizzy|dizziness)\b/i, ['E_76', 'E_82']],
  [/\b(?:unrefreshing\s+sleep|daytime\s+fatigue|constant\s+fatigue)\b/i, ['E_89']],
  [/\b(?:abdominal\s+bloating|bloated\s+(?:stomach|belly))\b/i, ['E_30']],
  [/\b(?:wheez(?:e|ing))\b/i, ['E_214']],
  [/\b(?:vomit(?:ing)?|threw\s+up|puk(?:e|ing))\b/i, ['E_211', 'E_166']],
  [/\b(?:canker\s+sores?|mouth\s+(?:ulcers?|sores?))\b/i, ['E_206']],
  [/\b(?:skin\s+rash|rash)\b/i, ['E_129']],
];

function resolveKnownTargets(
  slice: string,
  allowed: Set<string>,
  known: Set<string>,
  orderedKnown: string[]
): string[] {
  const matched = new Set<string>();
  for (const c of languageConcepts) {
    if (allowed.has(c.evidence_id) && known.has(c.evidence_id) && c.pattern.test(slice)) {
      matched.add(c.evidence_id);
    }
  }
  for (const [pat, eids] of CORRECTION_PHRAASES_ORDER(slice, known, allowed)) {
    void pat;
    for (const eid of eids) matched.add(eid);
  }
  if (!matched.size) {
    if (/\bfirst\s+(?:two|2)\s+symptoms?\b/i.test(slice)) {
      for (const eid of orderedKnown.slice(0, 2)) matched.add(eid);
    } else if (/\bfirst\s+(?:three|3)\s+symptoms?\b/i.test(slice)) {
      for (const eid of orderedKnown.slice(0, 3)) matched.add(eid);
    } else if (/\bfirst\s+(?:symptom|one)\b/i.test(slice) && orderedKnown[0]) {
      matched.add(orderedKnown[0]);
    } else if (/\bsecond\s+(?:symptom|one)\b/i.test(slice) && orderedKnown[1]) {
      matched.add(orderedKnown[1]);
    } else if (/\bthird\s+(?:symptom|one)\b/i.test(slice) && orderedKnown[2]) {
      matched.add(orderedKnown[2]);
    } else if (/\b(?:last|previous)\s+(?:symptom|one)\b/i.test(slice) && orderedKnown.at(-1)) {
      matched.add(orderedKnown.at(-1)!);
    } else if (/\bthat\s+symptom\b/i.test(slice) && orderedKnown.at(-1)) {
      matched.add(orderedKnown.at(-1)!);
    } else if (/\bboth(?:\s+symptoms)?\b/i.test(slice) && orderedKnown.length >= 2) {
      for (const eid of orderedKnown.slice(-2)) matched.add(eid);
    }
  }
  return [...matched];
}

function CORRECTION_PHRAASES_ORDER(slice: string, known: Set<string>, allowed: Set<string>): Array<[RegExp, string[]]> {
  const out: Array<[RegExp, string[]]> = [];
  for (const [pat, candidates] of CORRECTION_PHRASE_ALIASES) {
    if (pat.test(slice)) {
      const hits = candidates.filter(eid => allowed.has(eid) && known.has(eid));
      if (hits.length) out.push([pat, hits]);
    }
  }
  return out;
}

export function resolveReaffirmedUpdateIds(text: string, updates: ContextUpdate[]): string[] {
  const unresolvedIds = [...new Set(updates.filter(u => u.status === 'unresolved').map(u => u.evidence_id))];
  if (!unresolvedIds.length) return [];
  const norm = text.toLowerCase().replaceAll('\u2019', "'").trim();
  if (/\b(?:don'?t|do not|never|scratch|forget|take\s+back|never mind|remove|drop|resolved|gone|stopped|subsided|brother|sister|mother|father|friend|someone else|another person)\b/i.test(norm)) {
    return [];
  }
  const hasReaffirmCue = /^(?:(?:wait|actually|sorry|no|please|kindly)[,\s]+){1,3}(?:i\s+(?:(?:actually|really|still)\s+){0,3}(?:do\s+(?:still\s+)?)?(?:have|feel|got)|(?:both|all|that|they|it)\b).*\b(?:after all|still(?:\s+there|\s+have)?|really\s+(?:do|have)|came back|is back|are back)\b/i.test(norm);
  if (!hasReaffirmCue) return [];
  const explicit = unresolvedIds.filter(eid =>
    languageConcepts.some(c => c.evidence_id === eid && c.pattern.test(norm)) ||
    CORRECTION_PHRASE_ALIASES.some(([pat, ids]) => ids.includes(eid) && pat.test(norm))
  );
  if (explicit.length) return explicit;
  if (/\bboth(?:\s+symptoms)?\b/i.test(norm)) return unresolvedIds.slice(-2);
  if (/\b(?:all(?:\s+of\s+them|\s+symptoms)?|them|everything)\b/i.test(norm)) return unresolvedIds;
  if (/\b(?:that\s+symptom|that|it|last\s+one)\b/i.test(norm)) return unresolvedIds.slice(-1);
  return [];
}

function isPureBlanketAnaphor(slice: string): boolean {
  const cleaned = slice
    .toLowerCase()
    .replaceAll('\u2019', "'")
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\b(?:someone\s+else's|someone\s+else|another\s+person(?:'s)?|other\s+person(?:'s)?|never\s+mind|my\s+mistake|not\s+me|talking\s+about|something\s+else)\b/gi, ' ')
    .replace(/\b(?:actually|wait|sorry|please|kindly|oops|correction|that|this|those|these|it|they|i|meant|was|were|is|are|talking|about|my|your|our|the|a|an|all|of|for|brother|brothers|sister|sisters|mother|mom|father|dad|sibling|cousin|aunt|uncle|friend|friends|roommate|housemate|coworker|neighbor|partner|spouse|wife|husband|son|daughter|child|person|else|scratch|take|back|never|mind|forget|drop|remove|ignore|cancel|clear|omit|symptom|symptoms|everything|them|both|ones?|something|just|really|didn't|don't|do|did|not|no|mean|me|him|her|his|their|earlier|now)\b/gi, ' ')
    .replace(/\s+/g, '')
    .trim();
  return cleaned.length === 0;
}

/** Context changes are not new negative or UNKNOWN answers. */
 export function contextUpdates(text:string, requestId:string, vocabulary:NaturalVocabulary, pending:PendingProposal|null, accepted:Answer[]):ContextUpdate[]{
 const allowed=new Set(vocabulary.items.map(i=>i.evidence_id));
 const orderedKnown = [...new Set([...accepted,...(pending?.sources.flatMap(s=>s.proposal.observations)??[])].map(i=>i.evidence_id))];
 const known=new Set(orderedKnown);
 const updates:ContextUpdate[]=[];
 const clauses=reportClauses(text);
 let correctionLead=false;
 let retractListScope=false;
 for(const [index, clause] of clauses.entries()){
  const prev=clauses[index-1];
  const boundaryBetween = prev ? text.slice(prev.end, clause.start) : '';
  if(prev&&/[.!?;]/.test(boundaryBetween)){correctionLead=false;retractListScope=false;}
  if(/\b(?:but|however|although|though|yet)\b/i.test(boundaryBetween)
    || /^(?:actually|wait|sorry|my mistake|oops|correction|but|however|i\s+(?:still\s+)?(?:have|feel|got)|no\b)/i.test(clause.quote)){
   retractListScope=false;
  }
  const standaloneLead=/^(?:actually|wait|sorry|my mistake|oops|correction|please|kindly)(?:\s+(?:actually|wait|sorry|no|please|kindly))?$/i.test(clause.quote);
  if(standaloneLead){correctionLead=true;retractListScope=false;continue;}
  const attributionCorrection = /^(?:(?:actually|sorry|please|kindly)[,\s]+){0,3}(?:that|this|those|these|it|they)\b.{0,55}\b(?:my|another|his|her|their|someone else(?:'s)?)\b/i.test(clause.quote)
    || /^(?:(?:actually|sorry|please|kindly)[,\s]+){0,3}(?:i\s+was\s+talking\s+about\s+(?:someone\s+else|another\s+person|my\s+\w+)|not\s+me,\s*(?:my|his|her|another))\b/i.test(clause.quote)
    || (correctionLead && /^(?:that|this|those|these|it|they|i\s+was\s+talking\s+about)\b.{0,55}\b(?:my|another|his|her|their|someone else(?:'s)?)\b/i.test(clause.quote));
  const explicitRetract=/^(?:(?:actually|wait|sorry|my mistake|oops|correction|please|kindly|(?:can|could|would)\s+you)[,\s]+){0,4}(?:(?:i\s+)?scratch\s+(?:that|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5})|(?:i\s+)?take\s+(?:that\s+back|back\s+(?:that|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5}))|never\s+mind(?:\s+about)?(?:\s+(?:that|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5}))?|forget(?:\s+about)?(?:\s+(?:that|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5}))|(?:drop|remove|ignore|cancel|omit)\s+(?:that|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5})|clear\s+(?:that|all|everything|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5}\s+symptom)|my mistake)\b/i.test(clause.quote)
    || /\binstead\s+of\b/i.test(clause.quote)
    || attributionCorrection
    || /^(?:actually|wait|sorry|my mistake|oops|correction|please|kindly)[,\s]+(?:no\b|i\s+(?:don['’]?t|do not|don not)\s+have\b|not\b)/i.test(clause.quote)
    || (correctionLead && (clause.negative || /^(?:no\b|i\s+(?:don['’]?t|do not|don not)\s+have\b|not\b|(?:please\s+|kindly\s+)?(?:scratch|i take|take\s+back|never mind|forget|drop|remove|ignore|cancel|clear|omit)|i meant something else)/i.test(clause.quote)));
  const groupedRetractContinuation = retractListScope
    && (!prev || !/[.!?;]/.test(boundaryBetween))
    && resolveKnownTargets(clause.quote, allowed, known, orderedKnown).length > 0;
  const retract = explicitRetract || groupedRetractContinuation;
  if (explicitRetract && /^(?:(?:actually|sorry|wait|my mistake|oops|correction|please|kindly|(?:can|could|would)\s+you)[,\s]+){0,4}(?:(?:i\s+)?scratch|(?:i\s+)?take\s+back|never\s+mind(?:\s+about)?|forget(?:\s+about)?|drop|remove|ignore|cancel|omit|clear(?=\s+(?:that|all|everything)))\b/i.test(clause.quote)) {
   retractListScope = true;
  } else if (!groupedRetractContinuation) {
   retractListScope = false;
  }
  correctionLead=false;
  if(!['current','historical_or_resolved'].includes(clause.context) &&
    !(clause.context==='other_person' && attributionCorrection))continue;
  const resolved=reportsResolution(clause.quote);
  if(!resolved&&!retract)continue;
  // Explicit old episodes must not silently cancel a separately current episode.
  if(/\b(?:last (?:year|month|week)|yesterday|childhood|used to)\b/i.test(clause.quote))continue;
  const targetSlice=/\binstead\s+of\b/i.test(clause.quote) ? clause.quote.split(/\binstead\s+of\b/i).slice(1).join(' ') : clause.quote;
  let ids=resolveKnownTargets(targetSlice, allowed, known, orderedKnown);
  const laterSameSentenceSpecificRetract = !ids.length && retract && clauses.slice(index+1).some((later, offset) => {
   const prevSlice = clauses[index + offset];
   if (/[.!?;]/.test(text.slice(prevSlice.end, later.start))) return false;
   const stopsBefore = clauses.slice(index, index + 1 + offset).some((c, i) => i > 0 && /[.!?;]/.test(text.slice(clauses[index + i - 1].end, c.start)));
   if (stopsBefore) return false;
   return (later.negative || later.correction || reportsResolution(later.quote))
     && resolveKnownTargets(later.quote, allowed, known, orderedKnown).length > 0;
  });
  if(laterSameSentenceSpecificRetract){correctionLead=true;continue;}
  if(!ids.length && (retract||/^(?:it|they|that|this|those|these)\s+(?:has|have|is|are|stopped|resolved|went|disappeared|subsided)/i.test(clause.quote)) && isPureBlanketAnaphor(targetSlice))ids=[...known];
  for(const id of ids.filter(id=>known.has(id))){
   if(updates.some(u=>u.evidence_id===id))continue;
   updates.push({request_id:requestId,text,quote:clause.quote,evidence_id:id,kind:resolved?'reported_resolution':'retraction_or_attribution',status:'unresolved',
    accepted_affected:accepted.some(a=>a.evidence_id===id),
    held_sources:pending?.sources.filter(s=>s.proposal.observations.some(o=>o.evidence_id===id))??[]});
  }
 }
 return updates;
}
export function holdPending(pending:PendingProposal|null, updates:ContextUpdate[]):PendingProposal|null{
 if(!pending||!updates.length)return pending;
 const ids=new Set(updates.map(u=>u.evidence_id));
 const trim=(s:ProposalSource):ProposalSource=>({...s,proposal:{...s.proposal,observations:s.proposal.observations.filter(o=>!ids.has(o.evidence_id))}});
 const sources=pending.sources.map(trim).filter(s=>s.proposal.observations.length);
 const alternative=pending.alternative?trim(pending.alternative):undefined;
 if(!sources.length&&!alternative?.proposal.observations.length)return null;
 return {sources,...(alternative?.proposal.observations.length?{alternative}:{})};
}
export function reconcilePendingUpdates(updates:ContextUpdate[], sources:ProposalSource[]):ContextUpdate[]{
 return updates.map(u=>{
  if(u.status!=='unresolved'||u.accepted_affected)return u;
  const confirmations=sources.filter(s=>s.requestId!==u.request_id&&!u.held_sources.some(held=>held.requestId===s.requestId)&&s.proposal.observations.some(o=>o.evidence_id===u.evidence_id&&o.state!=='contradiction'));
  return confirmations.length?{...u,status:'reconciled_by_confirmation' as const,reconciled_by:confirmations.map(s=>s.requestId)}:u;
 });
}
export const acceptedUpdateBlocked=(updates:ContextUpdate[])=>updates.some(u=>u.status==='unresolved'&&u.accepted_affected);
export function canConfirmPending(pending:PendingProposal|null,updates:ContextUpdate[]){
 return !!pending&&!pending.alternative&&!acceptedUpdateBlocked(updates)&&!pending.sources.some(s=>s.proposal.observations.some(o=>
  updates.some(u=>u.status==='unresolved'&&u.evidence_id===o.evidence_id&&u.held_sources.some(held=>held.requestId===s.requestId))));
}
export function currentEvidence<T extends {items:{evidence_id:string}[]}>(accepted:T, updates:ContextUpdate[]):T{
 const held=new Set(updates.filter(u=>u.status==='unresolved').map(u=>u.evidence_id));
 return {...accepted,items:accepted.items.filter(i=>!held.has(i.evidence_id))};
}
export function updateNotice(updates:ContextUpdate[]){
 const held=[...new Set(updates.filter(u=>u.status==='unresolved').map(u=>u.evidence_id))];
 if(!held.length)return null;
 const names=held.map(id=>languageConcepts.find(c=>c.evidence_id===id)?.canonical??'a symptom').join(', ');
 return 'Newer wording needs clarification for '+names+'. Earlier proposals are held out of current evidence; no absence was inferred. Original statements and accepted history are kept.'+
 (acceptedUpdateBlocked(updates)?' This session is blocked. Restart with clarified current details.':' Describe the current state explicitly to propose a replacement, or continue with unrelated details.');
}
