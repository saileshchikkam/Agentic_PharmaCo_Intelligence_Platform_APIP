/** Bounded linguistic scope, not anatomy coding or clinical inference. */
const site='(?:(?:upper|lower)\\s+)?(?:head(?:aches?)?|chest|back|knees?|shoulders?|arms?|legs?|foot|feet|stomach|belly|tummy|neck|hips?|ankles?|wrists?|jaw|ribs?)';
const exception=new RegExp('^(?:i (?:have|feel|am|get) )?(?:(?:free of|without|(?:have |feel )?no) (?:any )?(?:pain|headaches?|aches?)(?: anywhere)?) (?:apart from|except(?: for)?|other than) (?:in )?(?:my |the |an? )?(?:aching |painful )?'+site+'(?: (?:pain|ache)|(?:\\s+(?:still|always))?\\s+(?:ache|aches|aching|hurt|hurts|hurting|pain)(?:\\s+(?:constantly|badly|a lot))?)?$','i');
const fronted=new RegExp('^apart from (?:my |the |an? )?(?:aching|painful) '+site+'$','i');
const nowhere=new RegExp('^there is pain nowhere except in (?:my |the )?'+site+'$','i');
 export const contrast=new RegExp('\\bno\\s+(?:'+site+'\\s+pain|'+site+'\\s*ache|pain)\\b.*\\b(?:but|though|although|yet|however)\\b.*\\b(?:'+site+'\\s+pain|'+site+'\\s*ache|pain(?:\\s+in\\s+(?:my\\s+|the\\s+)?(?:[a-z]+\\s+){0,2}'+site+')?)\\b','i');
const elsewhere=/\b(?:no\s+pain|without\s+pain)\b[^.!?;]{0,28}\b(?:anywhere else|everywhere else|nowhere else|rest of (?:my |the )?body)\b/i;
const cleanQuote = (quote: string) => quote.trim().replace(/[.!?]+$/, '');
export const hasPainException=(quote:string)=>{const c=cleanQuote(quote);return exception.test(c)||fronted.test(c)||nowhere.test(c)||contrast.test(c)||elsewhere.test(c);};
