/** Bounded linguistic scope, not anatomy coding or clinical inference. */
const site='(?:head(?:aches?)?|back|knees?|shoulders?|arms?|legs?|foot|feet|stomach|belly|tummy)';
const exception=new RegExp('^(?:i (?:have|feel|am|get) )?(?:(?:free of|without|(?:have |feel )?no) (?:any )?(?:pain|headaches?|aches?)(?: anywhere)?) (?:apart from|except(?: for)?|other than) (?:in )?(?:my |the |an? )?(?:aching |painful )?'+site+'(?: (?:pain|ache)|(?:\\s+(?:still|always))?\\s+(?:ache|aches|aching|hurt|hurts|hurting|pain)(?:\\s+(?:constantly|badly|a lot))?)?$','i');
const fronted=new RegExp('^apart from (?:my |the |an? )?(?:aching|painful) '+site+'$','i');
const nowhere=new RegExp('^there is pain nowhere except in (?:my |the )?'+site+'$','i');
const contrast=new RegExp('\\bno\\s+(?:'+site+'\\s+pain|'+site+'\\s*ache|pain)\\b.*\\bbut\\b.*\\b(?:'+site+'\\s+pain|'+site+'\\s*ache|pain)\\b','i');
const elsewhere=/\b(?:no\s+pain|without\s+pain)\b[^.!?;]{0,28}\b(?:anywhere else|everywhere else|nowhere else|rest of (?:my |the )?body)\b/i;
const cleanQuote = (quote: string) => quote.trim().replace(/[.!?]+$/, '');
export const hasPainException=(quote:string)=>{const c=cleanQuote(quote);return exception.test(c)||fronted.test(c)||nowhere.test(c)||contrast.test(c)||elsewhere.test(c);};
