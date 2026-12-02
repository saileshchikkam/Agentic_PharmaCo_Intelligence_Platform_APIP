import React, { useEffect, useRef, useState } from 'react';
import { M3Button, M3Checkbox, M3TextField } from '../../components/material/core';
import { type Answer, type Context, type DemoResult, type Scalar } from '../model-a-research/contracts';
import { readNaturalVocabulary, readNaturalResult, readProposal, proposalAddsInformation, evidenceLabel, questionText, finalSummary, type NaturalVocabulary, type NaturalRequest, type Proposal } from './natural';
import { readLanguageStatus } from './ollama';
import { understand, constrainContext, questionCompatibility, reportedDetails, type Annotation } from './understanding';
import { SubmissionLedger, friendlyError, readErrorCategory, retryAfterMs, transient, type ErrorCategory } from './reliability';
import { ClarificationTracker, type FailureKind } from './clarification';
import { parseQuickReply } from './replies';
import { evaluateStatement, resolveSafetyClarification, type SafetyDecision } from '../medassist-safety/safety';
import HospitalNavigation from '../medassist-safety/HospitalNavigation';
import { welcome, readFictionalAge, readSourceSex, contextUnknown, requestsNavigation, assessmentStatus, clarifyWording, clarifyPain } from './presentation';
import { runScriptedInterview, scriptedVocabulary } from './scripted';
import { reviewProposal, type PendingProposal } from './pending-proposal';
import { contextUpdates, holdPending, currentEvidence, reconcilePendingUpdates, acceptedUpdateBlocked, canConfirmPending, updateNotice, type ContextUpdate } from './evidence-state';
import { captureOpenMentions, openMentionExport, reconcileOpenMentions, type OpenMentionRecord } from './open-symptom';
import { SEVERITY_OPTIONS, type SeverityLevel } from '../medassist-severity/severity-contracts';
import { parseNaturalSeverity } from '../medassist-severity/severity-understanding';
import { evaluateHybridUrgency } from '../medassist-severity/urgency-engine';
import { evaluatePrecautionsAndSpecialty, FACILITY_TIERS_META } from '../medassist-precautions';
import { generateSimplifiedPrecautions } from '../medassist-precautions/simplified-precautions';
import { generateSessionPdf } from './pdf-export';
import './conversation.css';
const api = '/api/research/model-a';
type Message = {
    role: 'You' | 'MedAssist';
    text: string;
};
const greeting: Message[] = [{ role: 'MedAssist', text: welcome }];
const displayValue = (v: Scalar) => typeof v === 'boolean' ? v ? 'Yes' : 'No' : String(v);
const clean = (a: Answer): Answer => ({ evidence_id: a.evidence_id, state: a.state, value: a.value });
const openMentionStatusText: Record<OpenMentionRecord['status'], string> = {
    retained: 'Kept as an additional description',
    needs_clarification: 'Needs clarification before it can be interpreted',
    historical_or_resolved: 'Historical or resolved description',
    other_person: 'Description about another person',
    hypothetical: 'Hypothetical or non-current description',
};

const SEVERITY_LEVELS_META = [
    { id: 'low', label: 'Low', dotClass: 'severity-dot-low', highlightClass: 'highlight-low' },
    { id: 'medium', label: 'Medium', dotClass: 'severity-dot-medium', highlightClass: 'highlight-medium' },
    { id: 'high', label: 'High', dotClass: 'severity-dot-high', highlightClass: 'highlight-high' },
    { id: 'extreme', label: 'Extreme', dotClass: 'severity-dot-extreme', highlightClass: 'highlight-extreme' },
] as const;

function SeverityLevelsList({ selectedLevel }: { selectedLevel: 'low' | 'medium' | 'high' | 'extreme' | null }) {
    return (
        <div className="severity-level-list" role="list" aria-label="Severity levels">
            {SEVERITY_LEVELS_META.map(level => {
                const isSelected = selectedLevel === level.id;
                return (
                    <div
                        key={level.id}
                        role="listitem"
                        className={`severity-level-row ${isSelected ? `highlighted ${level.highlightClass}` : 'muted'}`}
                        aria-selected={isSelected}
                    >
                        <div className="severity-level-content">
                            <span className={`severity-dot ${level.dotClass}`} aria-hidden="true" />
                            <span>{level.label}</span>
                        </div>
                        {isSelected && <span className="severity-row-check" aria-hidden="true">✓</span>}
                    </div>
                );
            })}
        </div>
    );
}

export default function MedAssistConversation() {
    const [scripted, setScripted] = useState(false);
    return <Conversation key={String(scripted)} scripted={scripted} switchMode={() => setScripted(value => !value)}/>;
}

function Conversation({ scripted, switchMode }: { scripted: boolean; switchMode: () => void }) {
    const [vocabulary, setVocabulary] = useState<NaturalVocabulary | null>(scripted ? scriptedVocabulary : null);
    const [readinessError, setReadinessError] = useState('');
    const [retryAvailability, setRetryAvailability] = useState(0), [description, setDescription] = useState('');
    const [contextStep, setContextStep] = useState<'age' | 'sex' | 'severity' | null>(null), [fictionalAge, setFictionalAge] = useState<number | null>(null);
    const [sourceSex, setSourceSex] = useState<'M' | 'F' | null>(null);
    const [patientSeverity, setPatientSeverity] = useState<SeverityLevel | null>(null);
    const [symptomSeverities, setSymptomSeverities] = useState<Record<string, SeverityLevel>>({});
    const [contextUnavailable, setContextUnavailable] = useState(false), [showNavigation, setShowNavigation] = useState(false), [session, setSession] = useState(0);
    const [assessmentOpen, setAssessmentOpen] = useState(() => window.matchMedia('(min-width:1000px)').matches);
    const [languageRetry, setLanguageRetry] = useState<string | null>(null), [candidate, setCandidate] = useState<PendingProposal | null>(null);
    const candidateObservations = candidate?.sources.flatMap(source => source.proposal.observations) ?? [];
    const candidateUnmapped = candidate?.sources.flatMap(source => source.proposal.unmapped) ?? [];
    const [confirmedProposals, setConfirmedProposals] = useState<Proposal[]>([]);
    const [contextChanges, setContextChanges] = useState<ContextUpdate[]>([]);
    const changesRef = useRef<ContextUpdate[]>([]);
    function keepChanges(next:ContextUpdate[]) { changesRef.current=next;setContextChanges(next); }
    const acceptedAnswers = () => [...queued,...(request?[request.initial,...request.initial_disclosures,...request.turns.flatMap(t=>[t.answer,...t.disclosures])]:[])];
    const [queued, setQueued] = useState<Answer[]>([]), [unmapped, setUnmapped] = useState<string[]>([]), [narratives, setNarratives] = useState<string[]>([]);
    const [openMentions, setOpenMentions] = useState<OpenMentionRecord[]>([]);
    const [messages, setMessages] = useState<Message[]>(greeting), [request, setRequest] = useState<NaturalRequest | null>(null), [result, setResult] = useState<DemoResult | ReturnType<typeof runScriptedInterview> | null>(null);
    const [count, setCount] = useState(0), [selected, setSelected] = useState<number[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [pendingRetry, setPendingRetry] = useState<{
        next: NaturalRequest;
        label: string;
    } | null>(null);
    const [localLanguage, setLocalLanguage] = useState<ReturnType<typeof readLanguageStatus>>(null);
    const [emergency, setEmergency] = useState<SafetyDecision | null>(null), [safetyClarification, setSafetyClarification] = useState<SafetyDecision | null>(null), [navigationSession, setNavigationSession] = useState(0);
    const submissions = useRef(new SubmissionLedger()), confirmedCandidate = useRef<PendingProposal | null>(null);
    const [understandingRecords, setUnderstandingRecords] = useState<{request_id:string;text:string;question_id:string|null;annotations:Annotation[];details:ReturnType<typeof reportedDetails>;compatibility:string;confirmed:boolean;confirmed_evidence_ids?:string[];extraction_method?:string}[]>([]);
    const questionClarifications=useRef(new Map<string,number>());
    const localSubmissions = useRef(new Set<string>());
    const retryAt = useRef(0), invalidAttempts = useRef(new Map<string, number>());
    const clarification = useRef(new ClarificationTracker());
    const safetyLatch = useRef(false), abort = useRef<AbortController | null>(null), generation = useRef(0), inFlight = useRef(false);
    const timeline = useRef<HTMLOListElement>(null), end = useRef<HTMLLIElement>(null), followLatest = useRef(true), questionHeading = useRef<HTMLHeadingElement>(null);
    const isNearBottomRef = useRef(true);
    const handleMessagesScroll = () => {
        const el = timeline.current;
        if (!el) return;
        isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 100;
    };
    const say = (text: string) => setMessages(c => [...c, { role: 'MedAssist', text }]);
    const name = evidenceLabel;
    useEffect(() => { const q = window.matchMedia('(min-width:1000px)'), f = () => setAssessmentOpen(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
    useEffect(() => { const f = () => { followLatest.current = document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 200; }; window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
    useEffect(() => {
        if (scripted) return;
        const c = new AbortController();
        let disposed = false;
        const timer = setTimeout(() => c.abort(), 17000);
        fetch(`${api}/language`, { signal: c.signal, credentials: 'omit', cache: 'no-store' }).then(async (r) => { if (!disposed)
            setLocalLanguage(r.ok ? readLanguageStatus(await r.json()) : null); }).catch(() => { if (!disposed)
            setLocalLanguage(null); });
        fetch(`${api}/natural/vocabulary`, { signal: c.signal, credentials: 'omit', cache: 'no-store' }).then(async (r) => {
            const raw = await r.json();
            const v = r.ok ? readNaturalVocabulary(raw) : null;
            if (!v) {
                if (!disposed) setReadinessError(raw?.error === 'RESEARCH_DEMO_DISABLED'
                    ? 'Model A research is disabled in this server. It requires a verified private adapter and operator opt-in.'
                    : 'The Model A adapter is unavailable or returned invalid vocabulary. Emergency help is still available.');
                return;
            }
            if (!disposed) {
                setReadinessError('');
                setVocabulary(v);
            }
        }).catch(() => { if (!disposed)
            setReadinessError('The question service is unavailable. Emergency help is still available.'); }).finally(() => clearTimeout(timer));
        return () => { disposed = true; clearTimeout(timer); c.abort(); };
    }, [retryAvailability, scripted]);
    useEffect(() => () => { generation.current++; abort.current?.abort(); }, []);
    useEffect(() => { if (result || candidate)
        questionHeading.current?.focus({ preventScroll: true }); }, [result, candidate]);
    useEffect(() => { if (emergency || safetyClarification)
        questionHeading.current?.focus(); }, [emergency, safetyClarification]);
    useEffect(() => {
        const log = timeline.current;
        if (!log) return;
        if (isNearBottomRef.current) {
            log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
        }
    }, [messages, candidate, result, error, busy, contextStep, showNavigation, safetyClarification]);
    function restart() { keepChanges([]); setUnderstandingRecords([]); questionClarifications.current.clear(); submissions.current.reset(); localSubmissions.current.clear(); confirmedCandidate.current = null; retryAt.current = 0; invalidAttempts.current.clear(); clarification.current.reset(); generation.current++; abort.current?.abort(); inFlight.current = false; safetyLatch.current = false; followLatest.current = true; isNearBottomRef.current = true; if (timeline.current) timeline.current.scrollTop = 0; setSession(v => v + 1); setNavigationSession(v => v + 1); setContextStep(null); setFictionalAge(null); setSourceSex(null); setPatientSeverity(null); setSymptomSeverities({}); setContextUnavailable(false); setShowNavigation(false); setLanguageRetry(null); setEmergency(null); setSafetyClarification(null); setRequest(null); setResult(null); setCandidate(null); setDescription(''); setMessages(greeting); setSelected([]); setBusy(false); setError(''); setPendingRetry(null); setQueued([]); setUnmapped([]); setOpenMentions([]); setNarratives([]); setCount(0); setConfirmedProposals([]); }
    function escalate(text: string) { const d = evaluateStatement(text); if (d.status !== 'escalate')
        return false; if (safetyLatch.current)
        return true; safetyLatch.current = true; generation.current++; abort.current?.abort(); inFlight.current = false; setSafetyClarification(null); setEmergency(d); setBusy(false); setError(''); setCandidate(null); setPendingRetry(null); setSelected([]); setDescription(''); setLanguageRetry(null); setContextStep(null); setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: d.guidance! }]); return true; }
    function handleSafetyClarification(answerChoice: 'current' | 'non_current' | 'unsure', replyLabel: string) {
        if (!safetyClarification || safetyLatch.current) return;
        const resolved = resolveSafetyClarification(safetyClarification, answerChoice);
        if (resolved.status === 'escalate') {
            safetyLatch.current = true;
            generation.current++;
            abort.current?.abort();
            inFlight.current = false;
            setSafetyClarification(null);
            setEmergency(resolved);
            setBusy(false);
            setError('');
            setCandidate(null);
            setPendingRetry(null);
            setSelected([]);
            setDescription('');
            setLanguageRetry(null);
            setContextStep(null);
            setMessages(c => [...c, { role: 'You', text: replyLabel }, { role: 'MedAssist', text: resolved.guidance! }]);
            return;
        }
        setSafetyClarification(null);
        setDescription('');
        setError('');
        setMessages(c => [...c, { role: 'You', text: replyLabel }, { role: 'MedAssist', text: 'Thank you for clarifying. That statement was not recorded as a current emergency or symptom. You can describe any current fictional symptoms in your own words.' }]);
    }
    async function describe(event?: React.FormEvent, retryText?: string) {
        event?.preventDefault();
        const text = (retryText ?? description).trim();
        followLatest.current = true;
        isNearBottomRef.current = true;
        if (escalate(text) || safetyLatch.current || safetyClarification || inFlight.current || busy || pendingRetry || candidate?.alternative || !text)
            return;
        const safetyDecision = evaluateStatement(text);
        if (safetyDecision.status === 'clarify') {
            setSafetyClarification(safetyDecision);
            setDescription('');
            setError('');
            setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: safetyDecision.guidance! }]);
            return;
        }
        if (requestsNavigation(text)) {
            const key = 'navigation:' + text;
            if (localSubmissions.current.has(key)) return;
            localSubmissions.current.add(key);
            setShowNavigation(true);
            setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: 'Choose a location-only Maps search below. I cannot verify a facility’s suitability or availability. Your symptoms are not sent to Maps.' }]);
            setDescription('');
            return;
        }
        if (acceptedUpdateBlocked(changesRef.current)) { say(updateNotice(changesRef.current)!);setDescription('');return; }
        const hasContextChange = !!vocabulary && contextUpdates(text,'probe',vocabulary,candidate,acceptedAnswers()).length > 0;
        if (contextStep && !hasContextChange) {
            collectContext(text);
            return;
        }
        if (result?.selection.status === 'abstained' && !hasContextChange) { say('This interview has ended. You can restart for new details or ask to find care.'); setDescription(''); return; }
        if (!vocabulary || contextUnavailable)
            return;
        if (request && result && !candidate) {
            const a = parseQuickReply(text, result.selection.question);
            if (a) {
                answer(a.state, a.value, text);
                return;
            }
        }
        if ((retryText || text === languageRetry) && Date.now() < retryAt.current) {
            setError('Please wait before retrying this message. Your accepted answers are unchanged.'); return;
        }
        const phase = result?.selection.question?.evidence_id ?? 'initial';
        const key = 'extract:' + phase + ':' + text;
        const submission = submissions.current.begin(key);
        if (!submission) return;
        const repeated = clarification.current.check(text, phase, !!retryText);
        if (repeated.blocked) {
            submissions.current.finish(key, false, submission.id); setLanguageRetry(null);
            if (repeated.message) { setError(''); say(repeated.message); } return;
        }
        setDescription(''); setLanguageRetry(null);
        if (submission.fresh) {
            setNarratives(c => [...c, text]); setMessages(c => [...c, { role: 'You', text }]);
        }
        const prior=narratives.slice(-12), pendingQuestion=result?.selection.question??null;
        const analysis=understand(text,vocabulary,pendingQuestion,prior);
        if(submission.fresh) {
            setUnderstandingRecords(old=>[...old,{request_id:submission.id,text,question_id:pendingQuestion?.evidence_id??null,annotations:analysis.annotations,details:reportedDetails(text),compatibility:analysis.compatibility.status,confirmed:false}]);
            const captured = captureOpenMentions({ text, requestId: submission.id, turn: narratives.length + 1, unmapped: analysis.proposal.unmapped });
            if (captured.length) setOpenMentions(existing => reconcileOpenMentions(existing, captured));
            const parsedSev = parseNaturalSeverity(text);
            if (parsedSev.overall && !parsedSev.is_other_person) {
                setPatientSeverity(current => current ?? parsedSev.overall);
                if (Object.keys(parsedSev.symptom_severities).length) {
                    setSymptomSeverities(existing => ({ ...existing, ...parsedSev.symptom_severities }));
                }
            }
        }
        if (vocabulary) {
            const changes=contextUpdates(text,submission.id,vocabulary,candidate,acceptedAnswers());
            if(changes.length){
                const next=[...changesRef.current,...changes];
                keepChanges(next);
                setCandidate(current=>holdPending(current,changes));
                setContextStep(null);
                say(updateNotice(next)!);
                if(acceptedUpdateBlocked(next)){
                    if(request)setRequest({...request,stop:'unresolved_contradiction'});
                    setResult(previous => {
                        if (!previous) return previous;
                        if ('scriptedEvidence' in previous) {
                            return { ...previous, selection: { ...previous.selection, status: 'abstained', question: null, reason: 'unresolved_contradiction' } };
                        }
                        return { ...previous, selection: { ...previous.selection, status: 'abstained', question: null, reason: 'unresolved_contradiction' } };
                    });
                    submissions.current.finish(key,true,submission.id);
                    return;
                }
                if(!analysis.proposal.observations.length){
                    submissions.current.finish(key,true,submission.id);
                    return;
                }
            }
        }
        if(pendingQuestion&&['ambiguous','unrelated'].includes(analysis.compatibility.status)){
            const attempts=questionClarifications.current.get(pendingQuestion.evidence_id)??0;
            if(attempts>=2){submissions.current.finish(key,true,submission.id);setError('I cannot validate another free-text reply for this question. Please use a shown choice or Not sure; no extra question was consumed.');return;}
            questionClarifications.current.set(pendingQuestion.evidence_id,attempts+1);
            if(analysis.compatibility.status==='ambiguous'&&!analysis.proposal.observations.length){submissions.current.finish(key,true,submission.id);setError(analysis.compatibility.message??'Please clarify the current answer.');return;}
        }
        if (!scripted && !analysis.complete&&(!localLanguage || localLanguage.provider !== 'groq-cloud')) {
            submissions.current.finish(key, false, submission.id); setError(friendlyError('PROVIDER_UNAVAILABLE'));
            setLanguageRetry(text); retryAt.current = Date.now() + 2000; return;
        }
        inFlight.current = true;
        const version = ++generation.current, c = new AbortController();
        abort.current = c;
        const timer = setTimeout(() => c.abort(), 17000);
        setBusy(true);
        setError('');
        try {
            let proposal: Proposal | null;
            let method = 'scripted_deterministic.v1';
            if (scripted) {
                proposal = analysis.proposal;
            } else {
                const r = await fetch(`${api}/natural/extract`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Conversation-ID': submissions.current.conversationId, 'X-Request-ID': submission.id }, credentials: 'omit', cache: 'no-store', signal: c.signal, body: JSON.stringify({ schema_version: 'medassist.natural-extract-request.v2', fictional_only: true, text, prior_context:prior, question_id: pendingQuestion?.evidence_id ?? null }) });
                let raw;try{raw=await r.json();}catch{throw Object.assign(Error(),{kind:'invalid_output'});}
                if (!r.ok) {
                    const legacy: Record<string, ErrorCategory> = { LANGUAGE_MAPPING_FAILED: 'EVIDENCE_MAPPING_FAILURE', LANGUAGE_INVALID_OUTPUT: 'INVALID_STRUCTURED_OUTPUT', LANGUAGE_TIMEOUT: 'PROVIDER_TIMEOUT', LANGUAGE_QUOTA: 'RATE_LIMITED', LANGUAGE_BUSY: 'RATE_LIMITED' };
                    const category = readErrorCategory(raw?.error) ?? legacy[raw?.error] ?? 'PROVIDER_UNAVAILABLE';
                    throw Object.assign(Error(), { category, wait: retryAfterMs(r.headers.get('retry-after')) });
                }
                proposal = constrainContext(raw,text,vocabulary,pendingQuestion,prior);
                const extractionMethod = r.headers.get('X-Extraction-Method');
                method = extractionMethod === 'deterministic.v1' || extractionMethod === 'groq_validated.v1' ? extractionMethod : 'legacy_validated_transport';
            }
            if (version !== generation.current)
                return;
            if (!proposal)
                throw Object.assign(Error(),{kind:'invalid_output'});
            setUnderstandingRecords(old=>old.map(row=>row.request_id===submission.id?{...row,extraction_method:method}:row));
            setUnmapped(old => [...new Set([...old, ...proposal.unmapped.map(i => i.quote)])]);
            if (proposal.instruction_attempt) {
                say('Please describe only the fictional person’s symptoms. No suggested answers were recorded.');
                return;
            }
            if (!proposal.observations.length) {
                const contexts=new Set(analysis.annotations.map(a=>a.context));
                const specific=contexts.has('historical_or_resolved')?'I kept this as historical or resolved information, without marking a current symptom. Please describe what is happening now.'
                    :contexts.has('other_person')?'I kept this as information about another person. I will not add it to the fictional person’s evidence. Please clarify who the interview is about.'
                    :contexts.has('hypothetical')?'I kept this as a hypothetical statement, without recording it as a current symptom.'
                    :scripted && contexts.has('non_asserted')?'I kept your wording without assuming a current symptom. What is the fictional person experiencing now?'
                    :contexts.has('suspected_condition')?'I kept your concern in your own words. This does not confirm a diagnosis. Please describe the symptoms themselves.'
                    :pendingQuestion?analysis.compatibility.message:null;
                const fallback=clarification.current.fail(text,phase,'unsupported');
                const scriptedClarification = scripted && !pendingQuestion ? clarifyWording(text) : null;
                say(specific??scriptedClarification??fallback);
                return;
            }
            const known=[...queued,...(request?[request.initial,...request.initial_disclosures,...request.turns.flatMap(t=>[t.answer,...t.disclosures])]:[])];
            if(!proposalAddsInformation(proposal,known)) {say(clarification.current.fail(text,phase,'duplicate'));return;}
            clarification.current.clear(text,phase);
            submissions.current.finish(key, true, submission.id);
            setCandidate(current => reviewProposal(holdPending(current,changesRef.current.filter(c=>c.request_id===submission.id)), { requestId: submission.id, proposal }));
        }
        catch (error) {
            if (version === generation.current) {
                const problem = error as { category?: ErrorCategory; wait?: number; kind?: FailureKind };
                const category = c.signal.aborted ? 'PROVIDER_TIMEOUT' : problem.category ?? (problem.kind === 'invalid_output' ? 'INVALID_STRUCTURED_OUTPUT' : 'PROVIDER_UNAVAILABLE');
                if (category === 'EVIDENCE_MAPPING_FAILURE') setError(clarification.current.fail(text, phase, 'mapping'));
                else {
                    setError(friendlyError(category));
                    if (category === 'INVALID_STRUCTURED_OUTPUT') clarification.current.fail(text, phase, 'invalid_output');
                    const invalid = (invalidAttempts.current.get(submission.id) ?? 0) + (category === 'INVALID_STRUCTURED_OUTPUT' ? 1 : 0);
                    invalidAttempts.current.set(submission.id, invalid);
                    retryAt.current = Date.now() + Math.max(problem.wait ?? 0, category === 'INVALID_STRUCTURED_OUTPUT' ? 0 : 2000);
                    setLanguageRetry(transient(category) || category === 'INVALID_STRUCTURED_OUTPUT' && invalid < 2 ? text : null);
                }
            }
        }
        finally {
            clearTimeout(timer);
            submissions.current.finish(key, false, submission.id);
            if (version === generation.current) {
                inFlight.current = false;
                setBusy(false);
            }
        }
    }
    async function send(next: NaturalRequest, label: string) {
        if (safetyLatch.current || inFlight.current)
            return;
        const key = 'interview:' + JSON.stringify(next), submission = submissions.current.begin(key);
        if (!submission) return;
        if (submission.fresh) setNarratives(old => [...old, label]);
        inFlight.current = true;
        const version = ++generation.current, c = new AbortController();
        abort.current = c;
        const timer = setTimeout(() => c.abort(), 17000);
        setBusy(true);
        setError('');
        setPendingRetry(null);
        setLanguageRetry(null);
        try {
            let update: NonNullable<typeof result>;
            if (scripted) {
                update = runScriptedInterview(next);
            } else {
                const r = await fetch(`${api}/natural/interview`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Conversation-ID': submissions.current.conversationId, 'X-Request-ID': submission.id }, credentials: 'omit', cache: 'no-store', signal: c.signal, body: JSON.stringify(next) });
                if(!r.ok)throw Object.assign(Error(),{kind:r.status===422?'eligibility':'inference'});
                const v = readNaturalResult(await r.json());
                if (!v || v.progress.answered !== next.turns.length || v.result.selection.question && [next.initial, ...next.initial_disclosures, ...next.turns.flatMap(t => [t.answer, ...t.disclosures])].some(a => a.evidence_id === v.result.selection.question!.evidence_id))
                    throw Error();
                update = v.result;
            }
            if (version !== generation.current)
                return;
            submissions.current.finish(key, true, submission.id);
            setRequest(next);
            setResult(update);
            setCount(next.turns.length);
            setCandidate(null);
            setQueued([]);
            setContextStep(null);
            setSelected([]);
            setDescription('');
            const { question, reason } = update.selection;
            const evidence = 'scriptedEvidence' in update ? update.scriptedEvidence : update.handoff;
            setMessages(old => [...old, { role: 'You', text: label }, { role: 'MedAssist', text: question ? questionText(question) : finalSummary(reason, evidence ? currentEvidence(evidence,changesRef.current) : evidence, unmapped, new Set(changesRef.current.filter(c=>c.status==='unresolved').map(c=>c.evidence_id)).size) }]);
        }
        catch (error) {
            if (version === generation.current) {
                const invalid=(error as {kind?:string})?.kind==='eligibility';
                setError(invalid?'Those details do not form an eligible question sequence. Nothing new was accepted. Please restart with clarified details.':'The question-ranking service is unavailable or returned an invalid result. Accepted answers are unchanged. You can retry.');
                setPendingRetry(invalid?null:{ next, label });
            }
        }
        finally {
            clearTimeout(timer);
            submissions.current.finish(key, false, submission.id);
            if (version === generation.current) {
                inFlight.current = false;
                setBusy(false);
            }
        }
    }
    function confirmInitial() {
        if (!canConfirmPending(candidate,changesRef.current) || !candidate || confirmedCandidate.current === candidate || inFlight.current || busy || pendingRetry || safetyLatch.current)
            return;
        followLatest.current = true;
        isNearBottomRef.current = true;
        confirmedCandidate.current = candidate;
        keepChanges(reconcilePendingUpdates(changesRef.current,candidate.sources));
        const acceptedIds = new Set(candidate.sources.map(source => source.requestId));
        setUnderstandingRecords(old => old.map(row => acceptedIds.has(row.request_id) ? { ...row, confirmed: true,
            confirmed_evidence_ids:[...new Set([...(row.confirmed_evidence_ids??[]),...candidate.sources.filter(s=>s.requestId===row.request_id).flatMap(s=>s.proposal.observations.map(o=>o.evidence_id))])],
        } : row));
        setConfirmedProposals(old => [...old, ...candidate.sources.map(source => source.proposal)]);
        const all = [...queued], existing = request ? [request.initial, ...request.initial_disclosures, ...request.turns.flatMap(t => [t.answer, ...t.disclosures])] : [];
        for (const a of candidateObservations.map(clean)) {
            const old = [...existing, ...all].find(x => x.evidence_id === a.evidence_id);
            if (old) {
                if (old.state !== a.state || JSON.stringify(old.value) !== JSON.stringify(a.value)) {
                    setCandidate(null);
                    say('That conflicts with a detail you confirmed earlier. I will not choose between them. Please restart with clarified information. The original statements are kept.');
                    if (request)
                        void send({ ...request, stop: 'unresolved_contradiction' }, 'Leave conflicting information unresolved');
                    return;
                }
                continue;
            }
            all.push(a);
        }
        setCandidate(null);
        if (request) {
            const q = result?.selection.question;
            if (!q)
                return;
            const a = all.find(a => a.evidence_id === q.evidence_id);
            if (!a) {
                setQueued(all);
                say('These confirmed details are kept for the next update. Please also answer the current question, or choose Not sure. I will not assume your answer.');
                return;
            }
            void send({ ...request, turns: [...request.turns, { answer: a, disclosures: all.filter(x => x.evidence_id !== a.evidence_id) }] }, 'Confirm these details');
            return;
        }
        setQueued(all);
        if (all.some(a => a.state === 'contradiction')) {
            say('Some details conflict. Please clarify them before starting. No interpretation was chosen.');
            setQueued([]);
            return;
        }
        if (!all.some(a => a.state === 'confirmed' && a.value === true && vocabulary?.items.find(d => d.evidence_id === a.evidence_id)?.initial_allowed)) {
            say('These details are kept. To begin questions, I need a symptom that is clearly present. Could you describe one?');
            return;
        }
        setContextStep('age');
        say('How old is this fictional person, in years? Please use fictional details only. I will not guess missing information.');
    }
    function collectContext(text: string) {
        followLatest.current = true;
        isNearBottomRef.current = true;
        if (safetyLatch.current || busy || pendingRetry)
            return;
        const key = 'context:' + contextStep + ':' + text;
        if (localSubmissions.current.has(key)) return;
        if (contextUnknown(text)) {
            localSubmissions.current.add(key);
            setContextUnavailable(true);
            setContextStep(null);
            setDescription('');
            setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: 'I cannot continue questions without an explicit age and female or male entry. I will not guess. Restart with supported fictional details or ask to find care.' }]);
            return;
        }
        if (contextStep === 'age') {
            const age = readFictionalAge(text);
            if (age === null) {
                setError('Please enter an age in years, or Not sure.');
                return;
            }
            localSubmissions.current.add(key);
            setFictionalAge(age);
            setContextStep('sex');
            setDescription('');
            setError('');
            setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: 'For this limited fictional example, select female (F) or male (M). This does not determine gender. If neither entry can be provided, choose Not sure; I will not substitute one.' }]);
            return;
        }
        if (contextStep === 'sex') {
            const sex = readSourceSex(text);
            if (!sex || fictionalAge === null) {
                setError('Please choose F, M or Not sure.');
                return;
            }
            localSubmissions.current.add(key);
            setSourceSex(sex);
            setContextStep('severity');
            setDescription('');
            setError('');
            setMessages(c => [...c, { role: 'You', text }, { role: 'MedAssist', text: 'How uncomfortable are your symptoms right now? You can select an option below or describe your symptoms in your own words.' }]);
            return;
        }
        if (contextStep === 'severity') {
            const parsed = parseNaturalSeverity(text);
            if (!parsed.overall && !contextUnknown(text)) {
                setError('Please choose a discomfort level (Low, Medium, High, Extreme, Not sure) or describe it in your own words.');
                return;
            }
            const chosen = parsed.overall ?? 'not_sure';
            localSubmissions.current.add(key);
            setPatientSeverity(chosen);
            if (Object.keys(parsed.symptom_severities).length) {
                setSymptomSeverities(existing => ({ ...existing, ...parsed.symptom_severities }));
            }
            setContextStep(null);
            setDescription('');
            setError('');
            const opt = SEVERITY_OPTIONS.find(o => o.value === chosen);
            const labelText = opt ? `${opt.label}: ${opt.description}` : text;
            setMessages(c => [...c, { role: 'You', text: labelText }]);
            if (fictionalAge !== null && sourceSex !== null) {
                begin({ age: fictionalAge, source_sex: sourceSex }, 'Severity: ' + chosen);
            }
            return;
        }
    }
    function begin(context: Context, label: string) { const initial = queued.find(a => a.state === 'confirmed' && a.value === true && vocabulary?.items.find(d => d.evidence_id === a.evidence_id)?.initial_allowed); if (initial)
        void send({ schema_version: 'medassist.natural-request.v1', fictional_only: true, context, initial, initial_disclosures: queued.filter(a => a.evidence_id !== initial.evidence_id), turns: [], stop: null }, label); }
    function answer(state: Answer['state'], value: Answer['value'], label: string) {
        const q=result?.selection.question;if(!request||!q||inFlight.current||acceptedUpdateBlocked(changesRef.current))return;
        if(state==='confirmed'&&vocabulary){
            const compatibility=questionCompatibility(label,q,vocabulary,narratives.slice(-12),value);
            if(compatibility.status!=='valid'){
                const key='answer-clarification:'+q.evidence_id+':'+label;
                if(localSubmissions.current.has(key))return;
                localSubmissions.current.add(key);setNarratives(old=>[...old,label]);setMessages(old=>[...old,{role:'You',text:label}]);
                const attempts=questionClarifications.current.get(q.evidence_id)??0;
                questionClarifications.current.set(q.evidence_id,Math.min(2,attempts+1));
                setError(attempts>=2?'I cannot validate another reply here. Please choose Not sure; no extra question was consumed.':compatibility.message??'Please clarify this answer.');return;
            }
        }
        followLatest.current=true;
        isNearBottomRef.current=true;
        if(state!=='contradiction')keepChanges(reconcilePendingUpdates(changesRef.current,[{
            requestId:'confirmed-turn:'+request.turns.length,
            proposal:{schema_version:'medassist.natural-extraction.v1',observations:[{evidence_id:q.evidence_id,state,value,quote:label}],unmapped:[],instruction_attempt:false},
        }]));
        void send({...request,turns:[...request.turns,{answer:{evidence_id:q.evidence_id,state,value},disclosures:state==='contradiction'?[]:queued.filter(a=>a.evidence_id!==q.evidence_id)}]},label);
    }
    function stopInterview() { if (!request)
        return; const next = { ...request, initial_disclosures: [...request.initial_disclosures], turns: request.turns.map(t => ({ ...t, disclosures: [...t.disclosures] })), stop: 'user_stopped' as const }; if (queued.length) {
        if (next.turns.length)
            next.turns.at(-1)!.disclosures.push(...queued);
        else
            next.initial_disclosures.push(...queued);
    } void send(next, 'End this fictional interview'); }
    const optionLabel=(value:Scalar)=>vocabulary?.items.find(d=>d.evidence_id===result?.selection.question?.evidence_id)?.value_labels?.[String(value)]??displayValue(value);
    const question = result?.selection.question, finished = result?.selection.status === 'abstained';
    const acceptedEvidence = result && ('scriptedEvidence' in result ? result.scriptedEvidence : result.handoff);
    const evidence = acceptedEvidence ? currentEvidence(acceptedEvidence,contextChanges) : acceptedEvidence;
    const contextNotice = updateNotice(contextChanges);
    const heldEvidenceIds = new Set(contextChanges.filter(c => c.status === 'unresolved').map(c => c.evidence_id));
    const confirmedEvidenceIds = acceptedAnswers().filter(a => a.state === 'confirmed' && a.value === true && !heldEvidenceIds.has(a.evidence_id)).map(a => a.evidence_id);
    const urgencyAssessment = evaluateHybridUrgency({
        confirmedSymptoms: confirmedEvidenceIds,
        selfReportedSeverity: patientSeverity,
        symptomSeverities,
        age: fictionalAge,
        sourceSex: sourceSex ?? undefined,
        emergencyDetected: !!emergency,
        emergencyTrigger: emergency?.guidance ?? undefined,
        contradictionsPresent: acceptedAnswers().some(a => a.state === 'contradiction'),
    });
    const precautionGuidance = evaluatePrecautionsAndSpecialty(urgencyAssessment, {
        age: fictionalAge,
        isPregnant: false,
    });
    const showPrecautions = finished || !!emergency || !!urgencyAssessment.emergency_override;
    const simplifiedPrecautions = showPrecautions
        ? generateSimplifiedPrecautions(urgencyAssessment, precautionGuidance, { age: fictionalAge })
        : [];
    const status = emergency ? 'Emergency override' : urgencyAssessment.status === 'assessed' ? `Urgency: ${urgencyAssessment.assessed_urgency?.toUpperCase()}` : scripted ? 'Not assessed' : assessmentStatus({ started: !!request || !!contextStep, finished: !!finished, unavailable: contextUnavailable });
    const exportEvidence = () => {
        if (!evidence) return;
        const url = URL.createObjectURL(new Blob([JSON.stringify({
            schema_version: scripted ? 'medassist.scripted-conversation-export.v1' : 'medassist.conversation-export.v2',
            understanding_version:'medassist.understanding.v1', understanding_records:understandingRecords,
            question_clarifications:[...questionClarifications.current].map(([question_id,attempts])=>({question_id,attempts})),
            evidence, ...(contextChanges.length || scripted ? {
                evidence_state_version:'medassist.evidence-state.v1',
                accepted_evidence_history:acceptedEvidence,
                confirmed_queued_disclosures:queued,
                pending_proposals:candidate,
                context_updates:contextChanges,
                excluded_from_current:[...heldEvidenceIds],
            }:{}), conversation: request, unresolved_concepts:clarification.current.snapshot(),
            evidence_usage: acceptedUpdateBlocked(contextChanges) ? 'blocked_context_update' : result?.selection.reason === 'unresolved_contradiction' ? 'blocked_unresolved_conflict' : 'fictional_only_no_clinical_assessment',
            narratives, user_confirmed_proposals: confirmedProposals, unmapped,
            open_symptom_mentions: openMentionExport(openMentions),
            patient_reported_severity: patientSeverity,
            symptom_specific_severities: symptomSeverities,
            urgency_assessment: urgencyAssessment,
            precaution_guidance: precautionGuidance,
            specialty_recommendation: precautionGuidance.specialty_recommendation,
            facility_navigation_contract: precautionGuidance.facility_navigation_contract,
            unresolved_conflict: result?.selection.reason === 'unresolved_contradiction', routine_questions_answered: count,
        }, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = scripted ? 'scripted-medassist-session.json' : 'fictional-medassist-evidence.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const downloadSessionPdf = () => {
        const qaPairs: Array<{ question: string; answer: string }> = [];
        for (let i = 0; i < messages.length; i++) {
            const msg = messages[i];
            if (msg.role === 'MedAssist' && i > 0 && messages[i + 1]?.role === 'You') {
                qaPairs.push({
                    question: msg.text,
                    answer: messages[i + 1].text,
                });
            }
        }
        const pdfBytes = generateSessionPdf({
            sessionDate: new Date().toLocaleString(),
            patientDescription: narratives[0] || description || 'Initial symptom description',
            confirmedSymptoms: confirmedEvidenceIds.map(id => name(id)),
            fictionalAge,
            fictionalSex: sourceSex,
            questionsAndAnswers: qaPairs,
            patientSeverity,
            symptomSeverities,
            assessedUrgency: urgencyAssessment.status === 'assessed' ? urgencyAssessment.assessed_urgency : (emergency ? 'extreme' : null),
            urgencyRationale: urgencyAssessment.navigation_requirements.rationale || (emergency ? `Emergency trigger: ${emergency.guidance}` : undefined),
            emergencyOverride: !!urgencyAssessment.emergency_override || !!emergency,
            emergencyTrigger: urgencyAssessment.emergency_trigger || emergency?.guidance,
            riskFactors: urgencyAssessment.relevant_risk_factors,
            recommendedSpecialty: {
                primary: precautionGuidance.specialty_recommendation.primary_specialty_name || (emergency ? 'Emergency Medicine' : 'General Medicine'),
                alternative: precautionGuidance.specialty_recommendation.alternative_specialty_name || undefined,
                rationale: precautionGuidance.specialty_recommendation.rationale,
            },
            precautions: {
                timeframe: emergency ? 'IMMEDIATE EMERGENCY: Call 112 / 108 immediately or proceed to the nearest 24x7 Emergency Department.' : precautionGuidance.urgency_guidance.recommended_timeframe,
                whatToDo: Array.from(new Set([
                    ...(emergency ? ['Call emergency services immediately (112 in India).', 'Stay in an upright seated position to maintain open airway.', 'Keep medical information accessible for ambulance responders.'] : []),
                    ...precautionGuidance.urgency_guidance.immediate_actions,
                    ...precautionGuidance.symptom_precautions.flatMap(p => p.guidance),
                ])),
                whatToAvoid: Array.from(new Set([
                    ...(emergency ? ['Do NOT drive yourself to the emergency department.', 'Do NOT delay seeking emergency professional care.', 'Do NOT exert yourself or consume unverified medications.'] : []),
                    ...precautionGuidance.urgency_guidance.what_to_avoid,
                    ...precautionGuidance.symptom_precautions.flatMap(p => p.what_to_avoid),
                ])),
                warningSigns: Array.from(new Set([
                    ...(emergency ? [`CRITICAL EMERGENCY TRIGGER: ${emergency.guidance || urgencyAssessment.emergency_trigger}`] : []),
                    ...precautionGuidance.symptom_precautions.flatMap(p => p.warning_signs),
                ])),
            },
        });
        const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = emergency ? `medassist-emergency-session-${new Date().toISOString().slice(0, 10)}.pdf` : `medassist-session-${new Date().toISOString().slice(0, 10)}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return <section className="medassist-conversation" aria-labelledby="medassist-conversation-title">
    <header className="conversation-header">
      <span className="conversation-avatar material-symbols-outlined" aria-hidden="true">forum</span>
      <div><h1 id="medassist-conversation-title" tabIndex={-1}>MedAssist AI</h1>
        <p className="conversation-service-status">{scripted ? 'SIMULATED' : 'Model A research'} · {emergency ? 'Emergency help' : busy ? 'Working…' : vocabulary ? 'Ready to listen' : readinessError ? 'Question service offline' : 'Checking question service…'}</p></div>
      <M3Button variant="outlined" onClick={() => escalate('I need emergency help')}>Emergency help</M3Button>
    </header>
    <aside className="conversation-notice" aria-label="Fictional demo limitations">
      {scripted && <p><strong>Fictional scripted research demo — Model A inference is not running.</strong> Try describing a fictional cough, headache, or nausea.</p>}
      <div className="conversation-actions">
        <M3Button variant="text" onClick={switchMode}>{scripted ? 'Switch to Model A research' : 'Switch to scripted demo'}</M3Button>
        <span>Switching modes starts a new session.</span>
      </div>
      <details><summary>Demo scope and privacy</summary>
        <p>Fictional research only, not a medical service. {scripted ? 'Scripted symptom mapping and question selection run in this browser. They do not contact a model or provider.' : localLanguage?.provider === 'groq-cloud' ? 'Uncovered free-text descriptions or replies may share fictional text and relevant earlier fictional context with Groq through the backend. Supported deterministic expressions do not require a cloud call.' : localLanguage ? 'Experimental local extraction is configured.' : 'Only supported deterministic wording can be interpreted when the question service is ready.'} Interpretations need your confirmation. Coverage is limited; I will say when wording cannot be reliably understood.</p>
        <p>Questions organize information, not diagnoses or severity. Personalized precautions are unavailable. English emergency rules are provisional; no match means no assessment. Questions are not clinically reviewed. Maps receives only separately provided location. State stays in page memory; refreshing safely clears this fictional session rather than replaying a pending request. No account information is imported.</p>
        <a href="#/research/model-a">Developer research lab</a>
      </details>
    </aside>
    <div className="conversation-layout">
      <div className="conversation-workspace">
        <ol ref={timeline} onScroll={handleMessagesScroll} tabIndex={0} className="conversation-messages" role="log" aria-label="Fictional conversation" aria-live="polite" aria-relevant="additions">
          {messages.map((message, index) => <li key={session + ':' + index} className={'conversation-message conversation-' + (message.role === 'You' ? 'user' : 'assistant') + (index === 0 ? ' conversation-welcome' : '')}>
            <span className="conversation-speaker">{message.role === 'MedAssist' ? 'MedAssist AI' : 'You'}</span><p>{message.text}</p></li>)}
          <li className="conversation-turn">
          {emergency && <section role="alert" aria-label="Emergency help" className="conversation-question conversation-emergency">
            <h2 tabIndex={-1} ref={questionHeading}>Emergency help</h2><p>{emergency.guidance}</p>
            <p><strong>For a real emergency only:</strong> <a href="tel:112">Call 112 in India</a>. Elsewhere use your local emergency number. Do not place test calls for fictional cases.</p>
            <p>Provisional statement guard · not clinically validated. Ordinary questions and self-care are paused. Urgency remains unassessed.</p>
            <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <M3Button variant="filled" onClick={downloadSessionPdf}>Download Emergency Session Summary</M3Button>
            </div>
          </section>}
          {!emergency && safetyClarification && <section role="region" aria-label="Emergency scope clarification" className="conversation-question conversation-emergency">
            <h2 tabIndex={-1} ref={questionHeading}>Please clarify whether this is an emergency</h2>
            <p>{safetyClarification.clarification_question ?? safetyClarification.guidance}</p>
            <p>Ordinary questions and self-care are paused until you clarify. If unsure, choose immediate emergency help.</p>
            <div className="conversation-actions">
              <M3Button variant="filled" onClick={() => handleSafetyClarification('current', 'Yes — this is happening now to me or someone else')}>Yes, happening now</M3Button>
              <M3Button variant="tonal" onClick={() => handleSafetyClarification('unsure', 'Not sure / need emergency advice')}>Not sure</M3Button>
              <M3Button variant="outlined" onClick={() => handleSafetyClarification('non_current', 'No — past history, quote, typo, or general question')}>No — past, quote, or typo</M3Button>
            </div>
          </section>}
          {error && <p role="alert" className="conversation-error">{error}</p>}
          {contextNotice && <p role="status" className="conversation-question">{contextNotice}</p>}
          {!emergency && !safetyClarification && openMentions.length > 0 && <section className="conversation-question conversation-open-mentions" aria-labelledby="open-mentions-title">
            <h2 id="open-mentions-title">Additional descriptions</h2>
            <p>These are retained in this fictional session in the words provided. They are not structured research evidence and cannot enter Model A by themselves.</p>
            <ul>{openMentions.map(record => <li key={record.id}><strong>{openMentionStatusText[record.status]}:</strong> {record.mention.description}</li>)}</ul>
          </section>}
          {!emergency && !safetyClarification && !vocabulary && <div className="conversation-question">
            <p role={readinessError ? 'alert' : 'status'}>{readinessError || 'Checking local availability…'}</p>
            {readinessError && <div className="conversation-actions">
              <M3Button variant="outlined" onClick={() => { setReadinessError(''); setRetryAvailability(v => v + 1); }}>Retry availability</M3Button>
              <M3Button variant="text" onClick={switchMode}>Switch to scripted demo</M3Button>
            </div>}</div>}
          {!emergency && !safetyClarification && vocabulary && candidate && !contextStep && !contextUnavailable && <div className="conversation-question">
            <h2 ref={questionHeading} tabIndex={-1}>Confirm what you meant</h2><ul>{candidateObservations.map(a => <li key={a.evidence_id}>{name(a.evidence_id)}: {a.state === 'unknown' ? 'not sure' : a.state === 'contradiction' ? 'conflicting' : Array.isArray(a.value) ? a.value.map(displayValue).join(', ') || 'explicitly none' : displayValue(a.value! as Scalar)}</li>)}</ul>{candidateUnmapped.length > 0 && <p>Kept in your own words, without a structured answer: {candidateUnmapped.map(i => i.quote).join('; ')}</p>}
            <p>Does this reflect what you meant? Nothing here is accepted until you confirm.</p>
            {scripted && candidateObservations.some(item => item.evidence_id === 'E_53' && item.state === 'confirmed' && item.value === true) &&
              <p>{clarifyPain(candidateObservations.find(item => item.evidence_id === 'E_53')!.quote)}</p>}
            {scripted && candidateUnmapped.some(item => item.kind === 'ambiguous') &&
              <p>Is any of the unmapped wording another symptom the fictional person has now? If so, describe that detail separately.</p>}
            {candidate.alternative && <div>
              <p role="alert">The newer wording conflicts with a pending proposal. Choose which set to review before confirming.</p>
              <p>Newer wording: {candidate.alternative.proposal.observations.map(item => item.quote).join('; ')}</p>
              <div className="conversation-actions">
                <M3Button onClick={() => setCandidate({ sources: candidate.sources })}>Review earlier proposals</M3Button>
                <M3Button onClick={() => setCandidate({ sources: [candidate.alternative!] })}>Review newer proposal</M3Button>
              </div>
            </div>}
            <div className="conversation-actions"><M3Button disabled={busy || !!pendingRetry || !canConfirmPending(candidate,contextChanges)} onClick={confirmInitial}>Confirm these details</M3Button>
              <M3Button variant="text" disabled={busy || !!pendingRetry} onClick={() => { setCandidate(null); setMessages(current => [...current, { role: 'You', text: 'That mapping is not correct.' }, { role: 'MedAssist', text: 'Please correct the description in your own words. None of these proposed answers was recorded.' }]); }}>No / Not sure — correct this</M3Button></div>
          </div>}
          {!emergency && !safetyClarification && contextStep === 'sex' && <div className="conversation-actions" aria-label="Fictional female or male answer">
            <M3Button disabled={busy || !!pendingRetry} onClick={() => collectContext('F')}>F</M3Button>
            <M3Button variant="outlined" disabled={busy || !!pendingRetry} onClick={() => collectContext('M')}>M</M3Button>
            <M3Button variant="text" disabled={busy || !!pendingRetry} onClick={() => collectContext('Not sure')}>Not sure</M3Button>
          </div>}
          {!emergency && !safetyClarification && contextStep === 'severity' && <div className="conversation-question severity-selection-card">
            <h2>How uncomfortable are your symptoms right now?</h2>
            <div className="severity-options-grid" role="group" aria-label="Symptom discomfort level">
              {SEVERITY_OPTIONS.map(opt => <M3Button key={opt.value} variant={opt.value === 'extreme' ? 'filled' : opt.value === 'high' ? 'tonal' : 'outlined'} disabled={busy || !!pendingRetry} onClick={() => collectContext(opt.label)}>
                <strong>{opt.label}</strong> — {opt.description}
              </M3Button>)}
            </div>
          </div>}
          {!emergency && result && !candidate && <section aria-labelledby="conversation-question-title" aria-busy={busy}>
            <h2 id="conversation-question-title" className="conversation-sr-only" tabIndex={-1} ref={questionHeading}>{finished ? 'Fictional interview finished' : 'Reply to the latest question'}</h2>
            {question && <><div className="conversation-actions">
              {question.data_type === 'B' && <><M3Button disabled={busy || !!pendingRetry} onClick={() => answer('confirmed', true, 'Yes')}>Yes</M3Button><M3Button variant="outlined" disabled={busy || !!pendingRetry} onClick={() => answer('confirmed', false, 'No')}>No</M3Button></>}
              {question.data_type === 'C' && question.possible_values.map((value, index) => <M3Button key={index} variant="outlined" disabled={busy || !!pendingRetry} onClick={() => answer('confirmed', value, optionLabel(value))}>{optionLabel(value)}</M3Button>)}
            </div>
            {question.data_type === 'M' && <fieldset disabled={busy || !!pendingRetry}><legend>Choose only answers you explicitly want to report</legend>
              {question.possible_values.map((value, index) => <M3Checkbox key={index} id={'conversation-option-' + index} label={optionLabel(value)} checked={selected.includes(index)} disabled={busy || !!pendingRetry} onChange={checked => setSelected(current => checked ? [...current.filter(v => v !== index), index] : current.filter(v => v !== index))}/>)}
              <M3Button disabled={busy || !!pendingRetry} onClick={() => answer('confirmed', selected.map(i => question.possible_values[i]), selected.length ? selected.map(i => optionLabel(question.possible_values[i])).join(', ') : 'Explicitly none of these')}>Confirm choices ({selected.length})</M3Button>
            </fieldset>}
            <div className="conversation-actions"><M3Button variant="tonal" disabled={busy || !!pendingRetry} onClick={() => answer('unknown', null, 'Not sure')}>Not sure</M3Button></div></>}
          </section>}
          {(showNavigation || emergency) && <HospitalNavigation key={navigationSession + ':' + !!emergency} emergency={!!emergency} navigationContract={precautionGuidance.facility_navigation_contract}/>}
          {!emergency && busy && <div role="status" className="conversation-typing"><span aria-hidden="true">•••</span> Working on your message…</div>}
          {pendingRetry && !emergency && <M3Button variant="outlined" disabled={busy} onClick={() => void send(pendingRetry.next, pendingRetry.label)}>Retry last action</M3Button>}
          {languageRetry && !emergency && <M3Button variant="outlined" disabled={busy} onClick={() => void describe(undefined, languageRetry)}>Retry description</M3Button>}
          {finished && (
            <div className="conversation-completion-card">
              <p role="status">Interview completed. No diagnosis or certified triage was produced.</p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <M3Button variant="filled" onClick={downloadSessionPdf}>Download Session</M3Button>
                <M3Button variant="outlined" onClick={restart}>Restart Session</M3Button>
              </div>
            </div>
          )}
          </li>
          <li ref={end} aria-hidden="true" style={{ listStyle: 'none', height: '1px', margin: 0, padding: 0 }} />
        </ol>
        <form onSubmit={describe} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        void describe();
    } }} className="conversation-input" aria-label="Describe a fictional symptom">
          <M3TextField id="fictional-description" type="textarea" rows={2} label={contextStep === 'age' ? 'Fictional age in years' : contextStep === 'sex' ? 'Fictional female or male entry' : contextStep === 'severity' ? 'Describe your discomfort, or choose an option' : request ? 'Your answer' : 'Fictional symptom description'} placeholder={request ? 'Reply in your own words, or use an answer button' : contextStep === 'severity' ? 'Select an option or describe your discomfort' : contextStep ? 'Use explicit fictional context only' : 'How is the fictional person feeling?'} value={description} maxLength={300} disabled={!!emergency || !!safetyClarification} onChange={event => { if (!escalate(event.target.value) && !safetyLatch.current) {
        setDescription(event.target.value);
    } }}/>
          <M3Button disabled={!!emergency || !!safetyClarification || busy || !!pendingRetry || !!candidate?.alternative || !description.trim()} onClick={() => void describe()}>{request ? 'Send answer' : 'Send description'}</M3Button>
          <p className="conversation-composer-help">{scripted ? 'Simulated · No Model A inference. ' : localLanguage?.provider === 'groq-cloud' && !contextStep ? 'Uncovered fictional wording may be sent to Groq. ' : ''}Enter to send · Shift+Enter for a new line. No real patient data.</p>
        </form>
        <div className="conversation-session">
          {evidence && <details className="conversation-summary"><summary>Session summary</summary>
            {contextNotice && <p>{contextNotice}</p>}
            <p>{count} follow-up questions. Yes: {evidence.items.filter(i => i.status === 'observed_positive').length}; No: {evidence.items.filter(i => i.status === 'observed_negative').length}; Not sure: {evidence.items.filter(i => i.status === 'unknown').length}. Missing stays unspecified.</p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '4px 0' }}>
              <M3Button variant="text" onClick={downloadSessionPdf}>Download Session</M3Button>
              <M3Button variant="text" onClick={exportEvidence}>Export JSON</M3Button>
            </div>
            {!emergency && question && <M3Button variant="text" disabled={busy || !!pendingRetry} onClick={() => answer('contradiction', null, 'My answer is conflicting; leave it unresolved')}>Report conflicting information and stop</M3Button>}
          </details>}
          <div className="conversation-actions">
            {!emergency && !finished && request && <M3Button variant="text" disabled={busy || !!pendingRetry} onClick={stopInterview}>End interview</M3Button>}
            {(finished || emergency) && <M3Button variant="tonal" onClick={downloadSessionPdf}>Download Session</M3Button>}
            <M3Button variant="text" onClick={restart}>Restart Session</M3Button>
          </div>
        </div>
      </div>
      <aside className="conversation-assessment" aria-label="Assessment status">
        <details open={assessmentOpen} onToggle={event => setAssessmentOpen(event.currentTarget.open)} className="assessment-details"><summary>Assessment status · {status}</summary>
          <p role="status">{status}</p>

          <div className="assessment-urgency-card">
            <h3 className="assessment-box-title">Your Reported Severity</h3>
            <SeverityLevelsList selectedLevel={patientSeverity && patientSeverity !== 'not_sure' ? patientSeverity : null} />
            {(!patientSeverity || patientSeverity === 'not_sure') && (
              <div className="severity-neutral-indicator">
                <span className="severity-dot severity-dot-neutral" aria-hidden="true" />
                <span>{patientSeverity === 'not_sure' ? 'Reported as inconclusive / not sure' : 'Not reported yet'}</span>
              </div>
            )}
            {Object.keys(symptomSeverities).length > 0 && (
              <p className="assessment-meta-list">Specific: {Object.entries(symptomSeverities).map(([id, s]) => `${name(id)}: ${s}`).join(', ')}</p>
            )}
          </div>

          <div className="assessment-urgency-card">
            <h3 className="assessment-box-title">Symptom-Based Assessment</h3>
            <SeverityLevelsList selectedLevel={urgencyAssessment.status === 'assessed' && urgencyAssessment.assessed_urgency && urgencyAssessment.assessed_urgency !== 'unable_to_assess' ? urgencyAssessment.assessed_urgency : null} />
            {urgencyAssessment.status !== 'assessed' && (
              <div className="severity-neutral-indicator">
                <span className="severity-dot severity-dot-neutral" aria-hidden="true" />
                <span>{urgencyAssessment.status === 'unable_to_assess' ? 'Inconclusive assessment' : 'Assessment in progress'}</span>
              </div>
            )}
            {urgencyAssessment.emergency_override && <p role="alert" className="assessment-emergency-alert">🚨 EMERGENCY SAFETY OVERRIDE: {urgencyAssessment.emergency_trigger}</p>}
            {urgencyAssessment.relevant_risk_factors.length > 0 && <p className="assessment-meta-list">Risk Factors: {urgencyAssessment.relevant_risk_factors.join(', ')}</p>}
            <p className="assessment-meta-list">{urgencyAssessment.navigation_requirements.rationale}</p>
            {urgencyAssessment.rule_provenance.length > 0 && <details><summary>Rule Provenance ({urgencyAssessment.rule_provenance.length})</summary>
              <ul>{urgencyAssessment.rule_provenance.map(r => <li key={r.rule_id}><strong>{r.rule_id}</strong>: {r.description} ({r.approval_status})</li>)}</ul>
            </details>}
          </div>

          {showPrecautions && (
            <div className="assessment-precautions-card">
              <h3 className="assessment-box-title">Recommended Precautions</h3>
              <div className="precautions-content">
                <ul className="precaution-bullet-list simplified-precautions-list">
                  {simplifiedPrecautions.map((bullet, idx) => (
                    <li
                      key={`prec-${idx}`}
                      className={bullet.isWarning ? 'precaution-warning-item' : undefined}
                    >
                      {bullet.isWarning && <strong aria-hidden="true">⚠️ </strong>}
                      {bullet.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {(finished || !!emergency || !!urgencyAssessment.emergency_override || showNavigation) && (
            <div className="assessment-hospital-card">
              <HospitalNavigation
                key={`nav-aside-${navigationSession}-${!!emergency}`}
                emergency={!!emergency || !!urgencyAssessment.emergency_override}
                navigationContract={precautionGuidance.facility_navigation_contract}
                compact={true}
              />
            </div>
          )}

          <div className="assessment-specialty-card">
            <h3 className="assessment-specialty-title">Specialty Recommendation</h3>
            <p><strong>Primary:</strong> {precautionGuidance.specialty_recommendation.primary_specialty_name}</p>
            {precautionGuidance.specialty_recommendation.alternative_specialty_name && (
              <p><strong>Alternative:</strong> {precautionGuidance.specialty_recommendation.alternative_specialty_name}</p>
            )}
            <p className="assessment-meta-list">{precautionGuidance.specialty_recommendation.rationale}</p>

            <details>
              <summary>Facility Capabilities ({precautionGuidance.facility_navigation_contract.eligible_facility_tiers.length} tiers)</summary>
              <p className="assessment-meta-list"><strong>Emergency Care:</strong> {precautionGuidance.facility_navigation_contract.emergency_department_required ? 'Required (24x7 ED)' : 'Not mandatory'}</p>
              <div className="assessment-facility-list">
                {precautionGuidance.facility_navigation_contract.eligible_facility_tiers.map(tierId => (
                  <span key={tierId} className="facility-tier-tag">{FACILITY_TIERS_META[tierId]?.display_name ?? tierId}</span>
                ))}
              </div>
              {precautionGuidance.facility_navigation_contract.explicit_exclusions.length > 0 && (
                <p className="assessment-meta-list"><strong>Excluded:</strong> {precautionGuidance.facility_navigation_contract.explicit_exclusions.join(', ')}</p>
              )}
              <div style={{ marginTop: '8px' }}>
                <M3Button variant="tonal" onClick={() => setShowNavigation(true)}>
                  Find nearby facilities
                </M3Button>
              </div>
            </details>
          </div>

          <p className="assessment-meta-list">Experimental non-clinical research rubric. Gathering answers does not establish diagnosis or certified triage.</p>
          {emergency && <p className="assessment-warning">Independent emergency help is active. This is a provisional safety interruption, not a severity prediction.</p>}
        </details>
      </aside>
    </div>
  </section>;
}
