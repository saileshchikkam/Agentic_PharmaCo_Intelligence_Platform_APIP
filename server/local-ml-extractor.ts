import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import type { Question } from '../src/features/model-a-research/contracts';
import {
  languageConcepts,
} from '../src/features/medassist-conversation/concepts';
import {
  hasNegationCue,
  reportClauses,
  reportsResolution,
  uncertaintyCue,
} from '../src/features/medassist-conversation/language-context';
import {
  readProposal,
  type NaturalVocabulary,
  type Proposal,
} from '../src/features/medassist-conversation/natural';
import {
  understand,
} from '../src/features/medassist-conversation/understanding';

interface SparseClassWeightsRaw {
  evidence_id: string;
  intercept: number;
  weights: Array<[number, number]>;
}

interface SparseArtifactRaw {
  schema_version: 'medassist.nlu-classifier.v1';
  architecture: string;
  quarantined_excluded: string[];
  labels: string[];
  prob_threshold: number;
  oos_threshold: number;
  n_word_features: number;
  word_vocab: Record<string, number>;
  word_idf: number[];
  char_vocab: Record<string, number>;
  char_idf: number[];
  oos_gate: { intercept: number; weights: Array<[number, number]> };
  classes: SparseClassWeightsRaw[];
}

interface FusionClassWeightsRaw {
  evidence_id: string;
  intercept: number;
  sparse_weights: Array<[number, number]>;
  dense_weights: number[];
}

interface FusionArtifactRaw {
  schema_version: 'medassist.nlu-fusion.v1';
  encoder: string;
  embedding_dim: number;
  classifier: string;
  prob_threshold: number;
  oos_threshold: number;
  proto_alpha: number;
  quarantined_excluded: string[];
  labels: string[];
  n_word_features: number;
  word_vocab: Record<string, number>;
  word_idf: number[];
  char_vocab: Record<string, number>;
  char_idf: number[];
  oos_gate: {
    intercept: number;
    sparse_weights: Array<[number, number]>;
    dense_weights: number[];
  };
  bool_prototypes: Record<string, number[]>;
  classes: FusionClassWeightsRaw[];
}

interface CompiledClassifier {
  isFusion: boolean;
  schemaVersion: string;
  encoderName: string | null;
  embeddingDim: number;
  protoAlpha: number;
  probThreshold: number;
  oosThreshold: number;
  quarantined: Set<string>;
  nWord: number;
  wordVocab: Map<string, number>;
  wordIdf: Float64Array;
  charVocab: Map<string, number>;
  charIdf: Float64Array;
  oosIntercept: number;
  oosWeights: Map<number, number>;
  oosDenseWeights: Float32Array | null;
  labels: string[];
  intercepts: Float64Array;
  invertedIndex: Map<number, Array<{ classIdx: number; w: number }>>;
  classDenseWeights: Float32Array[] | null;
  boolPrototypes: Float32Array[] | null;
}

let cachedModel: CompiledClassifier | null | undefined;
let cachedFusionPath: string | null = null;
let cachedFusionShaPrefix: string | null = null;
let cachedEncoderChecksumOk: boolean | null = null;
const denseCache = new Map<string, Float32Array>();

const ENCODER_MANIFEST_PATHS = [
  path.resolve(process.cwd(), 'models/medassist_ai/nlu/semantic-encoder-manifest.json'),
  ...(typeof __dirname !== 'undefined'
    ? [path.resolve(__dirname, '../models/medassist_ai/nlu/semantic-encoder-manifest.json')]
    : []),
];

function resolveBgeModelDir(): string {
  return process.env.MEDASSIST_BGE_DIR || 'C:\\apip_research\\semantic_models\\bge-small-en-v1.5';
}

function verifyEncoderChecksums(force = false): boolean {
  if (cachedEncoderChecksumOk !== null && !force) return cachedEncoderChecksumOk;
  const manifestPath = ENCODER_MANIFEST_PATHS.find(p => existsSync(p));
  const modelDir = resolveBgeModelDir();
  if (!manifestPath) {
    // Fallback check when manifest file is absent in minimal builds
    cachedEncoderChecksumOk =
      existsSync(path.join(modelDir, 'tokenizer.json')) &&
      (existsSync(path.join(modelDir, 'onnx', 'model_quantized.onnx')) || existsSync(path.join(modelDir, 'model_quantized.onnx')));
    return cachedEncoderChecksumOk;
  }
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      files: Array<{ path: string; sha256: string }>;
    };
    const ok = manifest.files.every(f => {
      const target = path.join(modelDir, f.path);
      if (!existsSync(target)) return false;
      const digest = createHash('sha256').update(readFileSync(target)).digest('hex').toUpperCase();
      return digest === f.sha256.toUpperCase();
    });
    cachedEncoderChecksumOk = ok;
    return ok;
  } catch {
    cachedEncoderChecksumOk = false;
    return false;
  }
}

const FUSION_MODEL_PATHS = [
  path.resolve(process.cwd(), 'models/medassist_ai/nlu/nlu-fusion.v1.json'),
  ...(typeof __dirname !== 'undefined'
    ? [path.resolve(__dirname, '../models/medassist_ai/nlu/nlu-fusion.v1.json')]
    : []),
];

const SPARSE_MODEL_PATHS = [
  path.resolve(process.cwd(), 'models/medassist_ai/nlu/nlu-classifier.v1.json'),
  ...(typeof __dirname !== 'undefined'
    ? [path.resolve(__dirname, '../models/medassist_ai/nlu/nlu-classifier.v1.json')]
    : []),
];

function resolveWorkerScript(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'server/semantic_embedder.py'),
    ...(typeof __dirname !== 'undefined'
      ? [path.resolve(__dirname, './semantic_embedder.py')]
      : []),
  ];
  return candidates.find(p => existsSync(p)) ?? null;
}

function resolvePythonExe(): string {
  if (process.env.MEDASSIST_PYTHON_EXE && existsSync(process.env.MEDASSIST_PYTHON_EXE)) {
    return process.env.MEDASSIST_PYTHON_EXE;
  }
  const researchPy = 'C:\\apip_research\\python312\\python.exe';
  return existsSync(researchPy) ? researchPy : 'python';
}

function loadCompiledModel(): CompiledClassifier | null {
  if (cachedModel !== undefined) return cachedModel;
  const fusionPath = FUSION_MODEL_PATHS.find(p => existsSync(p));
  if (fusionPath && process.env.MEDASSIST_DISABLE_FUSION !== '1') {
    const rawBytes = readFileSync(fusionPath);
    cachedFusionPath = fusionPath;
    cachedFusionShaPrefix = createHash('sha256').update(rawBytes).digest('hex').slice(0, 16);
    const raw = JSON.parse(rawBytes.toString('utf8')) as FusionArtifactRaw;
    const wordVocab = new Map<string, number>(Object.entries(raw.word_vocab));
    const charVocab = new Map<string, number>(Object.entries(raw.char_vocab));
    const oosWeights = new Map<number, number>(raw.oos_gate.sparse_weights);
    const labels = raw.classes.map(c => c.evidence_id);
    const intercepts = new Float64Array(raw.classes.length);
    const invertedIndex = new Map<number, Array<{ classIdx: number; w: number }>>();
    const classDenseWeights: Float32Array[] = [];
    const boolPrototypes: Float32Array[] = [];

    raw.classes.forEach((cls, classIdx) => {
      intercepts[classIdx] = cls.intercept;
      classDenseWeights.push(Float32Array.from(cls.dense_weights));
      boolPrototypes.push(Float32Array.from(raw.bool_prototypes[cls.evidence_id] ?? new Array(raw.embedding_dim).fill(0)));
      for (const [featIdx, w] of cls.sparse_weights) {
        let bucket = invertedIndex.get(featIdx);
        if (!bucket) {
          bucket = [];
          invertedIndex.set(featIdx, bucket);
        }
        bucket.push({ classIdx, w });
      }
    });

    cachedModel = {
      isFusion: true,
      schemaVersion: raw.schema_version,
      encoderName: raw.encoder,
      embeddingDim: raw.embedding_dim,
      protoAlpha: raw.proto_alpha ?? 0,
      probThreshold: raw.prob_threshold,
      oosThreshold: raw.oos_threshold,
      quarantined: new Set(raw.quarantined_excluded),
      nWord: raw.n_word_features,
      wordVocab,
      wordIdf: Float64Array.from(raw.word_idf),
      charVocab,
      charIdf: Float64Array.from(raw.char_idf),
      oosIntercept: raw.oos_gate.intercept,
      oosWeights,
      oosDenseWeights: Float32Array.from(raw.oos_gate.dense_weights),
      labels,
      intercepts,
      invertedIndex,
      classDenseWeights,
      boolPrototypes,
    };
    return cachedModel;
  }

  const sparsePath = SPARSE_MODEL_PATHS.find(p => existsSync(p));
  if (!sparsePath) {
    cachedModel = null;
    return null;
  }
  const raw = JSON.parse(readFileSync(sparsePath, 'utf8')) as SparseArtifactRaw;
  const wordVocab = new Map<string, number>(Object.entries(raw.word_vocab));
  const charVocab = new Map<string, number>(Object.entries(raw.char_vocab));
  const oosWeights = new Map<number, number>(raw.oos_gate.weights);
  const labels = raw.classes.map(c => c.evidence_id);
  const intercepts = new Float64Array(raw.classes.length);
  const invertedIndex = new Map<number, Array<{ classIdx: number; w: number }>>();
  raw.classes.forEach((cls, classIdx) => {
    intercepts[classIdx] = cls.intercept;
    for (const [featIdx, w] of cls.weights) {
      let bucket = invertedIndex.get(featIdx);
      if (!bucket) {
        bucket = [];
        invertedIndex.set(featIdx, bucket);
      }
      bucket.push({ classIdx, w });
    }
  });
  cachedModel = {
    isFusion: false,
    schemaVersion: raw.schema_version,
    encoderName: null,
    embeddingDim: 0,
    protoAlpha: 0,
    probThreshold: raw.prob_threshold,
    oosThreshold: raw.oos_threshold,
    quarantined: new Set(raw.quarantined_excluded),
    nWord: raw.n_word_features,
    wordVocab,
    wordIdf: Float64Array.from(raw.word_idf),
    charVocab,
    charIdf: Float64Array.from(raw.char_idf),
    oosIntercept: raw.oos_gate.intercept,
    oosWeights,
    oosDenseWeights: null,
    labels,
    intercepts,
    invertedIndex,
    classDenseWeights: null,
    boolPrototypes: null,
  };
  return cachedModel;
}

class SemanticEmbedderClient {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private lineBuffer: string[] = [];
  private waiters: Array<(line: string | null) => void> = [];
  private queue: Promise<void> = Promise.resolve();
  private started = false;
  private unavailable = false;
  public lastRssMb = 0;
  public lastError: string | null = null;
  public restartCount = 0;

  private getRequestTimeoutMs(): number {
    const parsed = Number(process.env.MEDASSIST_EMBED_TIMEOUT_MS);
    return Number.isFinite(parsed) && parsed >= 1000 && parsed <= 120000 ? parsed : 15000;
  }

  public isReady(): boolean {
    return Boolean(this.started && this.proc && this.proc.exitCode === null && !this.unavailable);
  }

  private setHandlesActive(active: boolean): void {
    const p = this.proc as unknown as {
      ref?: () => void;
      unref?: () => void;
      stdin?: { ref?: () => void; unref?: () => void };
      stdout?: { ref?: () => void; unref?: () => void };
      stderr?: { ref?: () => void; unref?: () => void };
    } | null;
    if (!p) return;
    const fn = active ? 'ref' : 'unref';
    p[fn]?.();
    p.stdin?.[fn]?.();
    p.stdout?.[fn]?.();
    p.stderr?.[fn]?.();
  }

  private pushLine(line: string | null): void {
    const w = this.waiters.shift();
    if (w) w(line);
    else if (line !== null) this.lineBuffer.push(line);
  }

  private nextLine(timeoutMs = this.getRequestTimeoutMs()): Promise<string | null> {
    if (this.lineBuffer.length) {
      return Promise.resolve(this.lineBuffer.shift()!);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.indexOf(onLine);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error('Semantic worker timed out'));
      }, timeoutMs);
      const onLine = (line: string | null) => {
        clearTimeout(timer);
        resolve(line);
      };
      this.waiters.push(onLine);
    });
  }

  private resetDeadWorker(reason: string): void {
    this.lastError = reason;
    if (this.proc && this.proc.exitCode === null) {
      try {
        this.proc.kill();
      } catch {
        // ignore kill error
      }
    }
    this.proc = null;
    this.started = false;
    this.lineBuffer = [];
    while (this.waiters.length) this.pushLine(null);
  }

  private async ensureStarted(): Promise<boolean> {
    if (this.started && this.proc && this.proc.exitCode === null) return true;
    if (!verifyEncoderChecksums()) {
      this.lastError = 'ENCODER_CHECKSUM_OR_FILES_INVALID';
      this.unavailable = true;
      return false;
    }
    const script = resolveWorkerScript();
    const py = resolvePythonExe();
    if (!script) {
      this.lastError = 'WORKER_SCRIPT_MISSING';
      this.unavailable = true;
      return false;
    }

    try {
      this.lineBuffer = [];
      const proc = spawn(py, ['-u', script], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONUNBUFFERED: '1', MEDASSIST_BGE_DIR: resolveBgeModelDir() },
      });
      this.proc = proc;
      proc.stdin.on('error', err => {
        if (this.proc === proc) {
          this.resetDeadWorker(err?.message || 'WORKER_STDIN_ERROR');
        }
      });
      proc.stderr.on('error', () => undefined);
      proc.stdout.on('error', () => undefined);
      process.once('exit', () => {
        try {
          if (proc.exitCode === null) proc.kill();
        } catch {
          // ignore cleanup failure
        }
      });
      const rl = readline.createInterface({ input: proc.stdout });
      rl.on('line', line => this.pushLine(line));
      proc.on('close', code => {
        if (this.proc === proc) {
          this.started = false;
          this.proc = null;
          if (code && code !== 0) {
            this.lastError = `WORKER_EXITED_${code}`;
          }
          while (this.waiters.length) this.pushLine(null);
        }
      });
      proc.on('error', err => {
        if (this.proc === proc) {
          this.lastError = err.message || 'WORKER_SPAWN_ERROR';
          this.unavailable = true;
          this.started = false;
          this.proc = null;
          while (this.waiters.length) this.pushLine(null);
        }
      });

      const readyLine = await this.nextLine(45000);
      if (!readyLine) {
        this.resetDeadWorker('WORKER_NO_READY_LINE');
        return false;
      }
      const parsed = JSON.parse(readyLine) as { ready?: boolean; rss_mb?: number; error?: string };
      if (!parsed.ready) {
        this.resetDeadWorker(parsed.error || 'WORKER_INIT_FAILED');
        this.unavailable = true;
        return false;
      }
      this.lastRssMb = parsed.rss_mb ?? 0;
      this.lastError = null;
      this.unavailable = false;
      this.started = true;
      this.setHandlesActive(false);
      return true;
    } catch (err) {
      this.resetDeadWorker(err instanceof Error ? err.message : 'WORKER_START_EXCEPTION');
      return false;
    }
  }

  public async warmup(): Promise<boolean> {
    const task = this.queue.then(() => this.ensureStarted());
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  public async embedTexts(texts: string[]): Promise<boolean> {
    const missing = Array.from(new Set(texts.map(t => t.trim()).filter(Boolean))).filter(t => !denseCache.has(t));
    if (!missing.length) return this.isReady() || !this.unavailable;

    const task = this.queue.then(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const ok = await this.ensureStarted();
        if (!ok || !this.proc) {
          if (attempt === 0 && !this.unavailable) {
            this.restartCount++;
            continue;
          }
          return false;
        }

        this.setHandlesActive(true);
        try {
          const stillMissing = missing.filter(t => !denseCache.has(t));
          for (let i = 0; i < stillMissing.length; i += 256) {
            const chunk = stillMissing.slice(i, i + 256);
            if (!this.proc || this.proc.exitCode !== null || this.proc.killed || !this.proc.stdin.writable) {
              throw new Error('WORKER_STDIN_NOT_WRITABLE');
            }
            const activeProc = this.proc;
            await new Promise<void>((resolveWrite, rejectWrite) => {
              const payload = JSON.stringify({ texts: chunk }) + '\n';
              activeProc.stdin.write(payload, err => (err ? rejectWrite(err) : resolveWrite()));
            });
            const line = await this.nextLine(this.getRequestTimeoutMs());
            if (!line) throw new Error('WORKER_EOF');
            const resp = JSON.parse(line) as { embeddings?: number[][]; rss_mb?: number; error?: string };
            if (resp.error || !resp.embeddings || resp.embeddings.length !== chunk.length) {
              throw new Error(resp.error || 'WORKER_BAD_RESPONSE');
            }
            this.lastRssMb = resp.rss_mb ?? this.lastRssMb;
            for (let j = 0; j < chunk.length; j++) {
              denseCache.set(chunk[j], Float32Array.from(resp.embeddings[j]));
            }
          }
          this.lastError = null;
          return true;
        } catch (err) {
          this.resetDeadWorker(err instanceof Error ? err.message : 'WORKER_IPC_ERROR');
          if (attempt === 0) {
            this.restartCount++;
            continue;
          }
          return false;
        } finally {
          this.setHandlesActive(false);
        }
      }
      return false;
    });

    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }

  public async shutdown(): Promise<void> {
    if (this.proc && this.proc.exitCode === null) {
      try {
        this.proc.stdin.write('{"cmd":"shutdown"}\n');
        await new Promise(resolve => setTimeout(resolve, 100));
        if (this.proc.exitCode === null) this.proc.kill();
      } catch {
        // ignore shutdown errors
      }
    }
    this.proc = null;
    this.started = false;
  }
}

const semanticWorker = new SemanticEmbedderClient();

export function isLocalMlConfigured(): boolean {
  return loadCompiledModel() !== null;
}

export function getLocalMlModelName(): string {
  const m = loadCompiledModel();
  if (!m) return 'unavailable';
  return m.isFusion ? 'medassist-nlu-fusion-v1' : 'medassist-nlu-linear-v1';
}

export function getLocalMlMetadata() {
  const m = loadCompiledModel();
  if (!m) return null;
  return {
    schema_version: m.schemaVersion,
    is_fusion: m.isFusion,
    encoder: m.encoderName,
    embedding_dim: m.embeddingDim,
    prob_threshold: m.probThreshold,
    oos_threshold: m.oosThreshold,
    proto_alpha: m.protoAlpha,
    cached_embeddings: denseCache.size,
    worker_rss_mb: semanticWorker.lastRssMb,
  };
}

export function getSemanticHealth() {
  const m = loadCompiledModel();
  const checksumsValid = verifyEncoderChecksums();
  const strictMode = process.env.MEDASSIST_REQUIRE_SEMANTIC_NLU === '1';
  const fusionActive = Boolean(m?.isFusion);
  return {
    schema_version: 'medassist.semantic-health.v1',
    configured: Boolean(m),
    fusion_active: fusionActive,
    encoder: m?.encoderName ?? 'Xenova/bge-small-en-v1.5',
    embedding_dim: m?.embeddingDim ?? 384,
    checksums_valid: checksumsValid,
    worker_ready: semanticWorker.isReady(),
    strict_mode: strictMode,
    artifact_sha256_prefix: cachedFusionShaPrefix,
    model_dir_configured: Boolean(resolveBgeModelDir()),
    worker_rss_mb: semanticWorker.lastRssMb,
    restart_count: semanticWorker.restartCount,
    last_error: semanticWorker.lastError,
  };
}

export async function warmupSemanticExtractor(): Promise<boolean> {
  const m = loadCompiledModel();
  if (!m || !m.isFusion) return false;
  return semanticWorker.warmup();
}

const PURE_TEMPORAL_PREAMBLE_RE = /^(?:over (?:the )?(?:last|past) (?:several|few|\d+|two|three|four) (?:hours?|days?|weeks?|months?)|across (?:the )?(?:course of )?(?:today|today's course|recent evaluation)|at the present time|since (?:yesterday(?: morning)?|this morning|morning)|all (?:morning|afternoon|evening|day)|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|without changing (?:my )?(?:diet|exercise|eating|routine)(?: or (?:exercise|diet)(?: habits?)?)?|intermittently throughout today|in (?:recent|the last) (?:hours?|days?|weeks?)|currently|presently|lately|recently|honestly|currently reporting|currently presenting with|during evaluation|my\s+symptoms?|symptoms?)$/i;

const SYNONYM_BRIDGES: Array<[RegExp, string]> = [
  [/\b(?:axillary|axilla)\b/gi, 'armpit underarm axilla'],
  [/\b(?:lymph\s+nodes?|lymphadenopathy)\b/gi, 'swollen glands lumps lymph nodes'],
  [/\b(?:paresthesia|formication)\b/gi, 'tingling pins needles numbness skin'],
  [/\b(?:metropolitan|urban)\b/gi, 'city urban densely populated metropolitan'],
  [/\b(?:anosmia)\b/gi, 'lost sense of smell anosmia'],
  [/\b(?:epistaxis)\b/gi, 'nosebleed bleeding nose'],
  [/\b(?:diplopia)\b/gi, 'double vision seeing two images'],
  [/\b(?:dysphagia)\b/gi, 'difficulty trouble swallowing'],
  [/\b(?:odynophagia)\b/gi, 'painful swallowing throat pain'],
  [/\b(?:edema|edematous)\b/gi, 'swelling puffy fluid swollen'],
  [/\b(?:dyspnea|orthopnea)\b/gi, 'shortness of breath difficulty breathing'],
  [/\b(?:pruritus)\b/gi, 'itching itchy skin'],
  [/\b(?:emesis)\b/gi, 'vomiting throwing up'],
  [/\b(?:hematemesis)\b/gi, 'vomiting throwing up blood'],
  [/\b(?:hemoptysis)\b/gi, 'coughing up blood bloody sputum'],
  [/\b(?:melena)\b/gi, 'dark black tarry stools'],
  [/\b(?:syncope|presyncope)\b/gi, 'fainting blacking out loss consciousness'],
  [/\b(?:vertigo|lightheadedness)\b/gi, 'dizzy dizziness spinning lightheaded'],
  [/\b(?:dysarthria|aphasia)\b/gi, 'slurred trouble speaking lost speech'],
  [/\b(?:ptosis)\b/gi, 'drooping eyelid difficulty opening eye'],
  [/\b(?:cyanosis|cyanotic)\b/gi, 'blue bluish skin lips discoloration'],
  [/\b(?:pallor)\b/gi, 'pale face skin'],
  [/\b(?:rhinorrhea|nasal\s+congestion)\b/gi, 'runny stuffy blocked nose'],
  [/\b(?:otalgia)\b/gi, 'ear pain earache'],
  [/\b(?:diaphoresis)\b/gi, 'sweating clammy cold sweats'],
  [/\b(?:myalgia)\b/gi, 'muscle ache soreness pain'],
  [/\b(?:arthralgia)\b/gi, 'joint pain ache'],
  [/\b(?:photophobia)\b/gi, 'bright light hurts eyes sensitivity'],
  [/\b(?:pericarditis)\b/gi, 'heart lining pericardium inflammation pericarditis'],
  [/\b(?:pancreatitis)\b/gi, 'pancreas pancreatitis inflammation'],
  [/\b(?:cirrhosis)\b/gi, 'liver scarring cirrhosis'],
  [/\b(?:ascites|distended|distension)\b/gi, 'bloated swollen belly abdomen'],
  [/\b(?:tinnitus)\b/gi, 'ears ringing humming whine buzzing tinnitus'],
  [/\b(?:dental|toothache|molar|incisor|premolar)\b/gi, 'toothache dental tooth cavity'],
  [/\b(?:cramps?|spasm)\b[^.!?;]{0,18}\b(?:calf|toes?|sleep)\b|\b(?:calf)\b[^.!?;]{0,18}\b(?:cramp|spasm)\b/gi, 'nocturnal calf leg cramp'],
  [/\bfvr\b|\bhigh\s+temp(?:erature)?\b/gi, 'fever high temperature'],
  [/\bhigh\s+bp\b|\bbp\s+monitor\b/gi, 'high blood pressure hypertension'],
  [/\b(?:bed\s+confinement|stuck\s+under\s+covers|confined\s+to\s+bed|bedbound)\b/gi, 'too exhausted tired leave bed stay in bed'],
  [/\b(?:impending\s+death|death\s+was\s+imminent|about\s+to\s+die)\b/gi, 'feeling like about to die impending doom panic'],
  [/\b(?:heavy\s+excessive\s+drinker|cant\s+quit\s+drinking|alcohol\s+dependency)\b/gi, 'alcohol drink excess dependent'],
  [/\b(?:parenteral\s+(?:drug|iv|im|injection)|iv\s*\/\s*im\s+treatment|injected\s+medication)\b/gi, 'parenteral intravenous injection medication drug'],
  [/\b(?:above\s+ideal\s+weight|overweight|elevated\s+bmi)\b/gi, 'obese overweight high bmi'],
  [/\b(?:absence\s+blackout|convulsive\s+blackout|absence\s+spell|lost?\s+conscious\s+awareness)\b/gi, 'loss consciousness fainted blackout seizure'],
  [/\b(?:pink\s+eye|eye\s+redness)\b/gi, 'red bloodshot eyes irritated conjunctivitis'],
  [/\b(?:lymphadenectomy|surgically\s+(?:cut\s+out|removed))\b/gi, 'surgical removal excision lymphadenectomy'],
  [/\b(?:scrambled\s+and\s+confused|cognitive\s+confusion)\b/gi, 'confused disoriented memory confusion'],
  [/\b(?:crawling\s+feelings|loss\s+of\s+skin\s+sensitivity|diminished\s+sensation)\b/gi, 'numbness tingling paresthesia diminished sensation'],
  [/\b(?:winded\s+and\s+panting|trouble\s+breathing)\b/gi, 'shortness of breath difficulty breathing dyspnea'],
  [/\b(?:getting\s+pills\s+and\s+water\s+down|swallow(?:ing)?\s+(?:food|pills|liquids?))\b/gi, 'difficulty swallowing dysphagia'],
  [/\b(?:gums\s+bleed|bleeding\s+gums)\b[^.!?;]{0,25}\btooth\b/gi, 'toothache dental tooth pain'],
  [/\bhacking\s+(?:away|up|fits?|spells?)\b/gi, 'coughing persistent cough'],
  [/\bdropping\s+beats?\b|\bheart\s+thumping\b/gi, 'palpitations fast fluttering pulse'],
  [/\babrupt\s+mood\s+swings?\b|\blabile\s+affect\b/gi, 'irritability mood swings labile affect'],
  [/\b(?:factor\s+xa|apixaban|rivaroxaban|eliquis|xarelto)\b/gi, 'factor xa inhibitor blood thinner anticoagulant'],
  [/\b(?:near\s+syncope|impending\s+faint(?:ness)?|feel(?:ing)?\s+like\s+fainting)\b/gi, 'severe lightheadedness presyncope about to faint'],
  [/\bmissing\s+lymph\s+nodes?\b|\bafter\s+cancer\s+surgery\b/gi, 'lymphadenectomy lymph nodes surgically removed excision'],
  [/\boncologist\b[^.!?;]{0,35}\bcancer\b/gi, 'active cancer receiving treatment malignancy'],
  [/\b(?:zero|neither)\s+(?:farts?|poop|gas|flatus|stools?|bowel\s+movements?)\b/gi, 'unable pass stools or gas constipation'],
  [/\b(?:prickling|tingling)\b[^.!?;]{0,30}\b(?:fingers|hand|arm|leg)\b/gi, 'tingling paresthesia numbness skin decreased sensation'],
  [/\bloss\s+of\s+(?:skin|tactile)\s+(?:sensitivity|sensation)\b|\bpatch\s+of\s+arm\s+lost\s+feeling\b/gi, 'numbness decreased skin sensation paresthesia anywhere'],
  [/\bsqueak\s+and\s+wheeze\b/gi, 'expiratory wheezing whistling breath out'],
  [/\bclimbing\s+stairs\b[^.!?;]{0,25}\b(?:pain|discomfort)\b|\bsitting\s+still\s+calms\b/gi, 'symptoms worse exertion walking relieved resting'],
  [/\bgetting\s+worn\s+out\b[^.!?;]{0,25}\beasier\b/gi, 'symptoms worsened over last 2 weeks less effort'],
  [/\btongue\s+tripping\b[^.!?;]{0,20}\b(?:talking|speaking|words)\b/gi, 'difficulty articulating words speaking slurred dysarthria'],
  [/\bbowels\s+frozen\b|\bfrozen\s+solid\b[^.!?;]{0,20}\bwind\b/gi, 'constipation unable pass stools or gas'],
  [/\bchronic\s+anxiety\b|\bgeneralized\s+anxiety\s+disorder\b|\bmanaged\s+for\s+(?:chronic\s+)?anxiety\b/gi, 'chronic anxiety disorder diagnosed long term'],
  [/\bhigh[\s-]pitched\s+whoop\b|\bwhoop\s+after\s+(?:paroxysmal\s+)?cough\b/gi, 'whooping cough pertussis post-tussive whoop'],
  [/\bosa\s+snoring\b|\bdiagnosed\s+osa\b/gi, 'diagnosed obstructive sleep apnea osa'],
  [/\bpins\s+and\s+needles\b[^.!?;]{0,45}\b(?:mouth|lips)\b/gi, 'numbness tingling both arms legs and around mouth'],
  [/\b(?:complete\s+)?blackout\b|\bpassed\s+out\s+cold\b|\bfainted\s+cold\b/gi, 'fainted lost consciousness complete blackout syncope'],
  [/\bfilling\s+up\s+(?:super\s+)?fast\b|\bfull\s+after\s+(?:a\s+)?(?:tiny\s+bit|small\s+bites?|nibbles?)\b/gi, 'early satiety premature fullness poor appetite'],
  [/\b(?:feel\s+like\s+touching\s+food|touching\s+food|no\s+interest\s+in\s+food)\b/gi, 'decreased poor appetite anorexia not hungry'],
  [/\bnew\s+antipsychotic\b|\bantipsychotic\s+(?:pills?|meds?|medication)\b/gi, 'started antipsychotic medication psychiatric pills recently'],
  [/\bprofuse\s+diaphoresis\b/gi, 'heavy excessive sweating diaphoresis'],
  [/\b(?:pyrexia|febrile\s+elevation|elevated\s+temperature)\b/gi, 'fever high temperature'],
  [/\b(?:postprandial\s+worsening|worse\s+(?:after|following)\s+meals?)\b/gi, 'symptoms worse after eating food'],
  [/\bpharyngeal\s+(?:soreness|pain)\b/gi, 'sore throat painful throat'],
  [/\bocular\s+pruritus\b/gi, 'itchy eyes rubbing eyes'],
  [/\b(?:diminished|reduced)\s+appetite\b/gi, 'poor decreased appetite anorexia'],
  [/\bdysphonia\b/gi, 'hoarse softer altered voice'],
  [/\bresting\s+dyspnea\b|\bshort(?:ness)?\s+of\s+breath\s+(?:at\s+)?rest\b/gi, 'shortness of breath while at rest resting'],
  [/\brectal\s+bleeding\b|\bbloody\s+(?:red\s+)?stools?\b/gi, 'bright red blood in stool hematochezia'],
  [/\bmucopurulent\s+expectoration\b|\bpurulent\s+sputum\b/gi, 'cough yellow greenish colored sputum phlegm'],
  [/\b(?:partner|spouse|bedpartner)\s+(?:hears|notices|observes)\b[^.!?;]{0,40}\bpaus(?:e|ing)\s+breathing\b/gi, 'stop breathing pauses while asleep sleep apnea'],
  [/\brecreational\s+(?:speed|uppers)\b/gi, 'stimulant drugs amphetamine speed abuse'],
  [/\b(?:polishing\s+off|drinking)\s+heavy\s+liquor\b/gi, 'excessive alcohol drinking heavy alcohol'],
  [/\bmucosal\s+ulcerations?\b[^.!?;]{0,30}\b(?:oral|mouth)\b/gi, 'mouth canker sores oral ulcers inside mouth'],
  [/\bmouth\s+corner\b[^.!?;]{0,20}\b(?:slack|droop)\b|\bunable\s+to\s+smile\b/gi, 'facial weakness paralysis one side face'],
  [/\b(?:roommate|housemate)\s+(?:puffs|smokes)\s+cigarettes\b/gi, 'secondhand cigarette smoke indoor exposure'],
  [/\b(?:heart\s+sack?\s+swelling|pericardial\s+(?:swelling|inflammation))\b/gi, 'pericarditis heart lining inflammation'],
  [/\b(?:carry\s+(?:way\s+)?extra\s+pounds|compared\s+to\s+my\s+height)\b/gi, 'overweight obese high bmi'],
  [/\b(?:throat\s+feels\s+squeezed|cuts?\s+off\s+(?:my\s+)?air)\b/gi, 'choking feeling airway cut off tightness'],
  [/\bsleeping\s+\d+\s+hours\s+leaves?\s+me\s+(?:wiped\s+out|exhausted)\b|\bleaves?\s+me\s+wiped\s+out\b/gi, 'unrefreshing sleep daytime fatigue tired'],
  [/\b(?:weakens?\s+faster\s+the\s+longer|fatigues?\s+with\s+(?:use|holding))\b/gi, 'muscle power drops fatigues faster used'],
  [/\b(?:head\s+cold\s+bug|common\s+cold\s+bug)\b/gi, 'recent viral infection upper airway bug'],
  [/\bdiarrheal(?:\s+stools?)?\b/gi, 'diarrhea loose watery stools'],
  [/\bkidney\s+machine\b/gi, 'dialysis hemodialysis renal machine'],
  [/\bcancer\s+doctor\b/gi, 'oncologist cancer active chemotherapy'],
  [/\bperipheral\s+ankle\s+edema\b|\bankle\s+edema\b/gi, 'swollen puffy ankles edema fluid buildup'],
  [/\bgeneralized\s+myalgia\b|\bmuscle\s+soreness\s+all\s+over\b/gi, 'diffuse muscle aches pain all over myalgia'],
  [/\baphthous\s+(?:oral\s+)?(?:lesions?|ulcers?)\b|\bmucosal\s+ulcerations?\b/gi, 'painful mouth canker sores oral ulcers inside mouth'],
  [/\b(?:polishing\s+off|drinking)\s+heavy\s+liquor\b|\bheavy\s+liquor\b/gi, 'excessive alcohol drinking heavy whiskey habit'],
  [/\b(?:wont|won't|will\s+not|cannot)\s+open\s+mouth\b|\brestriction\s+opening\s+(?:my\s+)?mouth\b/gi, 'unable open mouth lockjaw trismus'],
  [/\b(?:dry\s+cough\s+keeps?\s+hacking|hacking\s+non[\s-]*stop)\b/gi, 'persistent hacking dry cough spells'],
  [/\bthermometer\s+hit\s+(?:10\d|99)\b|\bforehead\s+feels?\s+burning\s+hot\b/gi, 'fever high body temperature'],
  [/\bcannot\s+smell\b[^.!?;]{0,25}\banymore\b/gi, 'completely lost sense of smell anosmia'],
  [/\bscleral?\s+erythema\b/gi, 'red bloodshot eyes ocular redness conjunctivitis'],
  [/\b(?:itchy|itching)\s+(?:in\s+(?:my\s+|both\s+)?)?eyes?\b|\beyes?\s+(?:feel\s+)?itch(?:y|ing)\b|\bocular\s+pruritus\b/gi, 'severe itching in one or both eyes ocular pruritus itchy eyes'],
  [/\b(?:nose\s+streaming|streaming\s+(?:watery|clear)\s+nose|(?:watery|clear)\s+mucus\b[^.!?;]{0,15}\bnose|dripping\s+(?:clear\s+)?nose)\b/gi, 'nasal congestion or clear runny nose rhinorrhea'],
  [/\b(?:acute\s+|painful\s+)?pharyngitis\b/gi, 'sore throat painful swallowing pharyngitis'],
  [/\b(?:marked\s+)?sialorrhea\b|\bprofuse\s+hypersalivation\b/gi, 'excessive saliva producing more saliva drooling hypersalivation'],
  [/\b(?:profuse|abundant|excessive)\s+lacrimation\b/gi, 'excessive tears watery eyes tearing lacrimation'],
  [/\bongoing\s+febrile\s+(?:illness|fever)\b/gi, 'high fever elevated temperature pyrexia'],
  [/\ballergic\s+rhinitis\s+predisposition\b|\b(?:chronic|preexisting)\s+atopic\s+(?:allergy\s+history|predisposition)\b/gi, 'atopy common allergies allergic asthma eczema hayfever'],
  [/\b(?:recurrent|repeated)\s+emesis\b|\bemesis\b/gi, 'repeated vomiting threw up several times emesis'],
  [/\b(?:peripheral\s+)?pedal\s+edema\b/gi, 'swollen puffy ankles feet pedal edema fluid buildup'],
  [/\bnonrestorative\s+sleep\b/gi, 'unrefreshing sleep daytime fatigue tired'],
  [/\b(?:split\s+into\s+double(?:\s+twin)?\s+images?|double\s+twin\s+images?)\b/gi, 'double vision seeing two images diplopia'],
  [/\bprecordial\s+(?:discomfort|pain)\b/gi, 'chest pain chest discomfort precordial'],
  [/\b(?:briskly\s+walking|walking\s+briskly|light\s+exertion)\b/gi, 'physical exertion effort climbing stairs walking briskly'],
  [/\b(?:productive\s+)?purulent\s+expectoration\b/gi, 'cough yellow greenish colored sputum phlegm'],
  [/\b(?:clear|watery|serous)\s+(?:nasal\s+)?rhinorrhea\b|\bclear\s+nasal\s+(?:congestion|discharge|rhinorrhea)\b|\bnasal\s+rhinorrhea\b/gi, 'clear runny nose nasal congestion rhinorrhea'],
  [/\bpulse\s+fluttering\b|\berratic\s+(?:pulse|heart\s*beat|rhythm)\b|\boff\s+rhythm\b/gi, 'irregular erratic heartbeat premature beat extrasystole fluttering pulse'],
  [/\bpurulent\s+(?:green\s+|yellow\s+)?(?:rhinorrhea|nasal\s+(?:secretions?|discharge|mucus))\b/gi, 'yellow green purulent nasal snot mucus'],
  [/\bpost[\s-]tussive\s+(?:emesis|vomit\w*)\b/gi, 'vomiting throwing up after coughing posttussive'],
  [/\bongoing\s+daily\s+tobacco\s+smoking\b|\b(?:daily|everyday)\s+(?:pack[\s-]a[\s-]day\s+)?(?:cigarette\s+)?smoker\b|\bactive\s+daily\s+(?:cigarette\s+)?smoker\b|\bdaily\s+tobacco\s+user\b/gi, 'i smoke cigarettes currently daily active smoker'],
  [/\bpremature\s+(?:postprandial\s+)?satiety\b/gi, 'early satiety premature fullness feeling full quickly sooner than usual'],
  [/\b(?:sustained|elevated\s+febrile)\s+(?:pyrexia|temperature)\b|\bsustained\s+pyrexia\b/gi, 'high fever elevated body temperature fever'],
  [/\blifelong\s+allergy\s+predisposition\b|\ballergy\s+predisposition\b/gi, 'atopy common allergies allergic asthma eczema hayfever'],
  [/\b(?:huffing|breathless|winded)\b[^.!?;]{0,25}\b(?:sitting|resting\s+still(?:\s+on\s+(?:a\s+)?chair)?|at\s+rest)\b/gi, 'significant shortness of breath difficulty breathing resting dyspnea'],
  [/\beyelids?\s+(?:sagging|droop\w*|hanging|heavy)\b|\bsagging\s+eyelids?\b/gi, 'drooping eyelid difficulty opening eye ptosis'],
  [/\b(?:neck|cervical)(?:\s+(?:neck\s+)?musc(?:le|ular))?\s+spasms?\b/gi, 'neck muscle spasms stiff neck torticollis cannot turn head'],
  [/\b(?:worse|worsen\w*|exacerbat\w*|intensif\w*)\s+(?:markedly\s+|noticeably\s+|consistently\s+)?(?:on|during|with)\s+(?:physical\s+)?(?:effort|exertion)\b|\bgets?\s+worse\s+briskly\s+walking\b/gi, 'symptoms worse with physical exertion effort climbing stairs walking relieved resting'],
  [/\b(?:worsen(?:s|ing)?|intensifies)\s+(?:markedly\s+|noticeably\s+)?(?:when\s+lying\s+flat(?:\s+supine)?|in\s+(?:the\s+)?supine\s+position)\b|\bworse\s+lying\s+flat\b/gi, 'symptoms worse when lying flat down relieved sitting up'],
  [/\b(?:worsen(?:s|ing)?|intensifies|flares?)\s+(?:noticeably\s+|deeply\s+|substantially\s+)?(?:during\s+nocturnal\s+hours|overnight|late\s+at\s+night|at\s+night)\b/gi, 'symptoms worse at night nocturnal worsening'],
  [/\b(?:worsen(?:s|ing)?|intensifies|flares?(?:\s+way\s+rougher)?)\s+(?:noticeably\s+|postprandially\s+|right\s+)?(?:after|following)\s+(?:regular\s+)?(?:meals?|food|lunch|dinner|eating)\b/gi, 'symptoms worse after eating meals food postprandial'],
];

function enrichWithClinicalSynonyms(text: string): string {
  const extras: string[] = [];
  for (const [pat, tag] of SYNONYM_BRIDGES) {
    if (pat.test(text)) extras.push(tag);
  }
  return extras.length ? `${text} ${extras.join(' ')}` : text;
}

const INFORMAL_SPELLING_MAP: Array<[RegExp, string]> = [
  [/\bcant\b/g, 'cannot'],
  [/\bdont\b/g, 'do not'],
  [/\bdoesnt\b/g, 'does not'],
  [/\bdidnt\b/g, 'did not'],
  [/\bwont\b/g, 'will not'],
  [/\bisnt\b/g, 'is not'],
  [/\barent\b/g, 'are not'],
  [/\bhavent\b/g, 'have not'],
  [/\bhasnt\b/g, 'has not'],
  [/\bim\b/g, 'i am'],
  [/\bive\b/g, 'i have'],
  [/\btheres\b/g, 'there is'],
  [/\bhav\b/g, 'have'],
  [/\bsymtoms\b/g, 'symptoms'],
  [/\bsymtom\b/g, 'symptom'],
  [/\bexperince\b/g, 'experience'],
  [/\bexperincing\b/g, 'experiencing'],
  [/\bfeelng\b/g, 'feeling'],
  [/\bacheing\b/g, 'aching'],
  [/\bbreth\b/g, 'breath'],
  [/\bbreathng\b/g, 'breathing'],
  [/\bcoughng\b|\bcouhgng\b|\bcoghng\b/g, 'coughing'],
  [/\bvomting\b/g, 'vomiting'],
  [/\btummmy\b/g, 'tummy'],
  [/\bhedd?ache\b/g, 'headache'],
  [/\bfe?vr\b/g, 'fever'],
  [/\bnausia\b/g, 'nausea'],
  [/\bqueesy\b/g, 'queasy'],
  [/\bdiarea\b/g, 'diarrhea'],
  [/\bsweling\b/g, 'swelling'],
  [/\bdizzyness\b/g, 'dizziness'],
  [/\bthrobbng\b/g, 'throbbing'],
];

function normalizeForMl(text: string): string {
  let s = text
    .toLowerCase()
    .replaceAll('\u2019', "'")
    .replace(/[^a-z0-9'\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [pat, rep] of INFORMAL_SPELLING_MAP) {
    s = s.replace(pat, rep);
  }
  return s.replace(/\s+/g, ' ').trim();
}

const PROTECTED_JOINERS: Array<[RegExp, string]> = [
  [/\btugging\s+and\s+pulling\b/i, 'tugging_and_pulling'],
  [/\bnausea\s+and\s+vomiting\b/i, 'nausea_and_vomiting'],
  [/\bpins\s+and\s+needles\b/i, 'pins_and_needles'],
  [/\baids\s+and\s+hiv\b/i, 'aids_and_hiv'],
  [/\bhiv\s+and\s+aids\b/i, 'hiv_and_aids'],
  [/\baches\s+and\s+pains\b/i, 'aches_and_pains'],
  [/\bhot\s+and\s+cold\b/i, 'hot_and_cold'],
  [/\boff\s+and\s+on\b/i, 'off_and_on'],
  [/\bday\s+and\s+night\b/i, 'day_and_night'],
  [/\bfingers\s+and\s+toes\b/i, 'fingers_and_toes'],
  [/\bhands\s+and\s+feet\b/i, 'hands_and_feet'],
  [/\barms\s+and\s+legs\b/i, 'arms_and_legs'],
  [/\bear\s+and\s+nose\b/i, 'ear_and_nose'],
  [/\bneck\s+and\s+shoulder\b/i, 'neck_and_shoulder'],
  [/\bhead\s+and\s+neck\b/i, 'head_and_neck'],
  [/\bbrown\s+and\s+green\b/i, 'brown_and_green'],
  [/\beye\s+and\s+mouth\b/i, 'eye_and_mouth'],
  [/\bnose\s+and\s+throat\b/i, 'nose_and_throat'],
  [/\bpain\s+and\s+fullness\b/i, 'pain_and_fullness'],
  [/\bstools\s+and\s+(?:zero\s+)?gas\b/i, 'stools_and_gas'],
  [/\bintoxication\s+and\s+nausea\b/i, 'intoxication_and_nausea'],
  [/\bparesthesia\s+and\s+diminished\b/i, 'paresthesia_and_diminished'],
  [/\bmuddled\s+thinking\s+and\s+temporal\b/i, 'muddled_thinking_and_temporal'],
  [/\btiredness\s+and\s+overall\s+aching\b/i, 'tiredness_and_overall_aching'],
  [/\bnervousness\s+and\s+anxiety\b/i, 'nervousness_and_anxiety'],
  [/\bworn\s+out\s+and\s+sore\b/i, 'worn_out_and_sore'],
  [/\bmood\s+swings\s+and\s+(?:heightened\s+)?irritability\b/i, 'mood_swings_and_irritability'],
  [/\b(?:early\s+satiety|no\s+appetite)\s+and\s+(?:poor\s+appetite|full\s+after\s+nibbles)\b/i, 'satiety_and_appetite'],
  [/\beyelids\s+and\s+eyeballs\b/i, 'eyelids_and_eyeballs'],
  [/\barm\s+and\s+side\s+of\s+(?:my\s+)?face\b/i, 'arm_and_face'],
  [/\bthroat\s+and\s+chest\b/i, 'throat_and_chest'],
  [/\bexertion\s+and\s+stress\b/i, 'exertion_and_stress'],
  [/\bcoming\s+and\s+going\b/i, 'coming_and_going'],
  [/\bpuffiness\s+and\s+soft[\s-]tissue\s+edema\b/i, 'puffiness_and_edema'],
  [/\b(?:mother|mom|dad|father|brother|sister)\s+and\s+(?:sister|brother|sibling|mom|mother|dad|father)\b/i, 'family_pair'],
  [/\b(?:rigors?\s+and\s+chills|chills\s+and\s+rigors?)\b/i, 'rigors_and_chills'],
  [/\b(?:ankles?\s+and\s+fingers|fingers\s+and\s+ankles?)\b/i, 'ankles_and_fingers'],
  [/\bjaw\s+pain\s+and\s+restriction\s+opening\s+(?:my\s+)?mouth\b/i, 'jaw_pain_and_restriction'],
  [/\b(?:inside\s+)?(?:my\s+)?(?:nose|nostrils?|nasal\s+passages?)\s+and\s+(?:(?:at\s+)?(?:the\s+)?(?:back\s+of\s+(?:my\s+)?|posterior\s+))?throat\b/i, 'nose_and_throat_itch'],
];

const LEVEL1_MULTI_SPLIT_RE = /(?:\s*[.;!?]+\s*|\s*,\s+(?:and\s+also|but|however|though|although|plus|along\s+with|paired\s+with|alongside|coexist(?:s|ed)?\s+with|coexisting\s+with|accompan(?:y|ies|ied\s+by)|(?:concurrently|simultaneously)\s+with|together\s+with|combined\s+with|in\s+addition\s+to|as\s+well\s+as|culminat(?:e|ed|ing)\s+in|ending\s+in|induc(?:e|ed|ing)|associated\s+with)\s+|\s+\b(?:and\s+also|(?<!\bnothing\s+)but|however|(?<!\beven\s+)though|although|plus|along\s+with|paired\s+with|alongside|coexist(?:s|ed)?\s+with|coexisting\s+with|coexist(?:s|ed)?|accompan(?:y|ies|ied\s+by)|(?:concurrently|simultaneously)\s+with|together\s+with|combined\s+with|in\s+addition\s+to|as\s+well\s+as|on\s+top\s+of|besides|culminat(?:e|ed|ing)\s+in|ending\s+in|induc(?:e|ed|ing)|associated\s+with|while(?=\s+(?:i|my|we|he|she|they|the\s+room|room|everything|[^.!?;]{1,45}\b(?:remain|is|are|stay)\w*\s+(?:absent|gone|missing|denied|not\s+present))\b))\b\s+|(?:\s+occurring)?\s+\bin\s+(?=(?:a\s+|an\s+)?(?:active|daily|everyday|heavy|pack[\s-]a[\s-]day|chronic|lifelong)\s+(?:[a-z-]+\s+){0,4}(?:smoker|tobacco|drinker))|(?<=\bsmoker)\s+(?:experiencing|having|with)\s+)/i;
const SUB_CLAUSE_SPLIT_RE = /(?:\s*[.;!?]+\s*|\s*,\s+(?:and\s+|but\s+|however\s+|though\s+|although\s+|nor\s+|plus\s+|along\s+with|paired\s+with|alongside|accompan(?:y|ies|ied\s+by)|(?:concurrently|simultaneously)\s+with|together\s+with|combined\s+with|in\s+addition\s+to|with\s+|as\s+well\s+as\s+)?|\s+\b(?:and\s+also|and|(?<!\bnothing\s+)but|however|(?<!\beven\s+)though|although|nor|plus|along\s+with|paired\s+with|alongside|coexist(?:s|ed)?\s+with|coexisting\s+with|coexist(?:s|ed)?|accompan(?:y|ies|ied\s+by)|(?:concurrently|simultaneously)\s+with|together\s+with|combined\s+with|in\s+addition\s+to|as\s+well\s+as|on\s+top\s+of|besides|culminat(?:e|ed|ing)\s+in|ending\s+in|induc(?:e|ed|ing)|associated\s+with|while(?=\s+(?:i|my|we|he|she|they|the\s+room|room|everything|[^.!?;]{1,45}\b(?:remain|is|are|stay)\w*\s+(?:absent|gone|missing|denied|not\s+present))\b))\b\s+|(?:\s+occurring)?\s+\bin\s+(?=(?:a\s+|an\s+)?(?:active|daily|everyday|heavy|pack[\s-]a[\s-]day|chronic|lifelong)\s+(?:[a-z-]+\s+){0,4}(?:smoker|tobacco|drinker))|(?<=\bsmoker)\s+(?:experiencing|having|with)\s+)/i;

const MUTUALLY_EXCLUSIVE_PAIRS = new Set([
  'E_16|E_81', 'E_23|E_186', 'E_63|E_168', 'E_112|E_202', 'E_162|E_174',
  'E_76|E_82', 'E_43|E_159', 'E_181|E_182', 'E_74|E_170', 'E_53|E_97',
  'E_14|E_53', 'E_0|E_116', 'E_31|E_72', 'E_75|E_128', 'E_157|E_177',
  'E_24|E_26', 'E_9|E_151', 'E_2|E_189', 'E_53|E_144',
]);
const isMutuallyExclusivePair = (a: string, b: string) => {
  const [x, y] = a < b ? [a, b] : [b, a];
  return MUTUALLY_EXCLUSIVE_PAIRS.has(`${x}|${y}`);
};

const SPECIFIC_PAIN_IDS = new Set([
  'E_14', 'E_38', 'E_54', 'E_55', 'E_127', 'E_144', 'E_173', 'E_205', 'E_215', 'E_216', 'E_217', 'E_218', 'E_220', 'E_221',
]);

const MODIFIER_EVIDENCE_IDS = new Set(['E_215', 'E_216', 'E_217', 'E_218', 'E_219', 'E_220', 'E_221']);
const AGGRAVATING_MOD_SPLIT_RE = /^(.+?)\s+((?:(?:that|which)\s+)?(?:get(?:s|ting)?\s+(?:[a-z]+\s+){0,2}worse|flar(?:e|es|ing)\s+(?:up\s+)?(?:[a-z]+\s+){0,2}(?:rougher|worse|stronger)|worsen(?:s|ed|ing)?|exacerbat(?:es?|ed|ing)|intensif(?:y|ies|ied|ying)|worse(?:\s+(?:when|after|following|during|at|late|lying|on|in\s+the\s+supine)))\b.+)$/i;
function normalizeAggravatingTail(modPart: string): string {
  return 'symptoms ' + modPart.replace(/^(?:(?:that|which)\s+)?(?:get(?:s|ting)?\s+(?:[a-z]+\s+){0,2}worse|flar(?:e|es|ing)\s+(?:up\s+)?(?:[a-z]+\s+){0,2}(?:rougher|worse|stronger)|worsen(?:s|ed|ing)?|exacerbat(?:es?|ed|ing)|intensif(?:y|ies|ied|ying)|worse)/i, 'worse');
}

const CARRIER_AND_WRAPPER_STRIP_RE = [
  /^(?:currently|presently|lately|recently|honestly|over the past \w+ (?:hours?|days?|weeks?|months?)|over the last (?:several|few|\d+) (?:hours?|days?|weeks?)|across the course of today|since (?:yesterday|this morning|morning|noon|breakfast|lunch)|all (?:morning|afternoon|evening|day)|at the present time|intermittently throughout today|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|(?:currently\s+)?presenting\s+with|currently reporting|feeling\s+bothersome|bothersome|reporting|noticed(?:\s+bothersome)?|noticing|dealing\s+with|bothered\s+by|suffering(?:\s+from)?|i\s+meant|make\s+that|hey im dealing with|i am experiencing|experiencing|i feel|i have|ive had|i've had|i had|i got|got|noting|patient notes|monitoring|recent onset|symptom profile includes|i definitely do not have|definitely do not have|i definitely dont have|definitely dont have|i never had|never had|completely free of|negative for|i experience zero|i experience|there is zero|i do not have|do not have|denying any|uncertain\s+regarding|i am unsure if|uncertain whether i have|not certain whether|unclear whether|hard to tell if|i doubt or cannot confirm|unsure about|i think maybe|i think|not sure if|not really sure|perhaps|possibly|maybe|zero|no|not|never|neither|nor|without any|without|(?:i\s+)?cannot\s+(?:honestly\s+|truly\s+|really\s+)?(?:claim|say|pretend|assert)(?:\s+that(?:\s+the)?)?|far\s+from\s+(?:being\s+)?(?:free\s+of|over|resolved|gone))\b[,:\s]*/i,
  /[,:\s]*(?:\b(?:please|kindly|kicking in now and then|persisting over recent hours|over recent hours|keeps hanging around|during evaluation|going on since morning|for two days now|bothering me (?:off and on|yesterday)|at all|not really sure|is actually present|applies|is occurring|(?:is|are|remains?)\s+(?:present|documented|active|absent|denied)|present today|presently|right now|yesterday|today|on and off|yet|simultaneously|at the same time)|(?:(?:developed|started|began|present(?:ing)?)\s+)?(?:earlier|this\s+(?:morning|afternoon|evening)|since\s+(?:yesterday(?:\s+(?:morning|afternoon|evening))?|this\s+(?:morning|afternoon|evening)|breakfast|noon|lunch|dinner|last\s+night)|all\s+(?:morning|afternoon|evening|day))|(?:developed|appeared|occurred)\s+(?:together|simultaneously)(?:\s+today)?|(?:still\s+)?(?:has|have|hasn['’]?t|haven['’]?t)\s+(?:not\s+)?(?:yet\s+)?(?:abated|improved|lessened|subsided|resolved|cleared|stopped|gone(?:\s+away)?)(?:\s+(?:yet|today|over recent hours))?|has\s+not\s+(?:appeared|subsided|abated|lessened|improved)|is\s+gone|has\s+resolved)\.?$/i,
];

function stripForClassifier(text: string): string {
  let s = text.trim();
  for (let i = 0; i < 5; i++) {
    const prev = s;
    for (const pat of CARRIER_AND_WRAPPER_STRIP_RE) {
      s = s.replace(pat, '').trim();
    }
    if (s === prev) break;
  }
  s = s
    .replace(/\b(?:i\s+experience\s+zero|there\s+is\s+zero|negative\s+for|completely\s+free\s+of|denying\s+any)\b/gi, ' ')
    .replace(/(?<!\S)zero(?!\s+(?:air|oxygen|appetite|hunger|strength|sensation|farts?|poops?|gas|flatus|stools?|scents|smells|odors|veggies|vegetables|fruits)\b)/gi, ' ');
  return normalizeForMl(s || text);
}

function splitProtectedSubClauses(clauseText: string): string[] {
  let work = clauseText;
  const restores: Array<[string, string]> = [];
  for (const [pat, tok] of PROTECTED_JOINERS) {
    let safety = 0;
    while (safety++ < 4) {
      const m = pat.exec(work);
      if (!m) break;
      const key = `${tok}_${restores.length}`;
      restores.push([key, m[0]]);
      work = work.replace(m[0], key);
    }
  }
  const parts = work.split(SUB_CLAUSE_SPLIT_RE).map(p => p.trim()).filter(Boolean);
  return parts.map(part => {
    let restored = part;
    for (const [tok, orig] of restores) {
      restored = restored.replaceAll(tok, orig);
    }
    return restored;
  });
}

/**
 * Collects all normalized + stripped candidate sub-spans from an input text so
 * initSemanticExtractor or extractWithLocalMlAsync can batch-embed them in one worker call.
 */
export function collectDenseTextsForInput(text: string): string[] {
  const out = new Set<string>();
  const wholeNorm = normalizeForMl(text);
  if (wholeNorm) out.add(wholeNorm);
  const wholeClean = stripForClassifier(text);
  if (wholeClean) out.add(wholeClean);

  const clauses = reportClauses(text);
  for (let i = 0; i < clauses.length; i++) {
    const addSpan = (rawSpan: string) => {
      const sNorm = normalizeForMl(rawSpan);
      const sClean = stripForClassifier(rawSpan);
      if (sNorm) out.add(sNorm);
      if (sClean) out.add(sClean);
    };
    addSpan(clauses[i].quote);
    if (/\binstead\s+of\b/i.test(clauses[i].quote)) {
      const keepPart = clauses[i].quote.split(/\binstead\s+of\b/i)[0]
        .replace(/^(?:(?:actually|wait|sorry|no|my mistake|please)[,\s]+)*(?:i\s+meant|make\s+that|replace\s+(?:it|that)\s+with)\s+/i, '')
        .trim();
      if (keepPart) addSpan(keepPart);
    }
    for (const l1 of clauses[i].quote.split(LEVEL1_MULTI_SPLIT_RE).map(p => p.trim()).filter(Boolean)) {
      addSpan(l1);
      if (/\bwith\b/i.test(l1)) {
        for (const wp of l1.split(/\s+\bwith\b\s+/i).map(p => p.trim()).filter(Boolean)) {
          addSpan(wp);
        }
      }
      const modM = AGGRAVATING_MOD_SPLIT_RE.exec(l1);
      if (modM) {
        addSpan(modM[1]);
        addSpan(normalizeAggravatingTail(modM[2]));
      }
    }
    for (const sub of splitProtectedSubClauses(clauses[i].quote)) {
      addSpan(sub);
      const modM = AGGRAVATING_MOD_SPLIT_RE.exec(sub);
      if (modM) {
        addSpan(modM[1]);
        addSpan(normalizeAggravatingTail(modM[2]));
      }
    }
    const nxt = clauses[i + 1];
    if (nxt && /^\s+(?:and|accompanied\s+by)\s+$/i.test(text.slice(clauses[i].end, nxt.start))) {
      const comb = text.slice(clauses[i].start, nxt.end);
      addSpan(comb);
    }
  }
  return Array.from(out);
}

export async function initSemanticExtractor(sampleTexts: string[] = []): Promise<boolean> {
  const m = loadCompiledModel();
  if (!m || !m.isFusion) return false;
  const allSpans: string[] = [];
  for (const t of sampleTexts) {
    allSpans.push(...collectDenseTextsForInput(t));
  }
  return semanticWorker.embedTexts(allSpans);
}

export async function shutdownSemanticExtractor(): Promise<void> {
  await semanticWorker.shutdown();
}

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}

function dotDense(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/**
 * Computes exact sklearn TfidfVectorizer stacked feature vector:
 *   block 0: word (1,2), sublinear_tf, L2 normalized
 *   block 1: char_wb (3,5), sublinear_tf, L2 normalized
 */
function buildFeatureVector(text: string, m: CompiledClassifier): Map<number, number> {
  const norm = normalizeForMl(text);
  const vec = new Map<number, number>();
  if (!norm) return vec;

  // 1. Word 1-2 n-grams (token_pattern = \b[a-z0-9']+\b)
  const wordTokens = norm.match(/\b[a-z0-9']+\b/g) ?? [];
  const wordTf = new Map<number, number>();
  for (let i = 0; i < wordTokens.length; i++) {
    const idx1 = m.wordVocab.get(wordTokens[i]);
    if (idx1 !== undefined) wordTf.set(idx1, (wordTf.get(idx1) ?? 0) + 1);
    if (i + 1 < wordTokens.length) {
      const idx2 = m.wordVocab.get(`${wordTokens[i]} ${wordTokens[i + 1]}`);
      if (idx2 !== undefined) wordTf.set(idx2, (wordTf.get(idx2) ?? 0) + 1);
    }
  }
  let wordSq = 0;
  const wordScaled: Array<[number, number]> = [];
  for (const [idx, tf] of wordTf) {
    const w = (1 + Math.log(tf)) * m.wordIdf[idx];
    wordScaled.push([idx, w]);
    wordSq += w * w;
  }
  const wordNorm = wordSq > 0 ? Math.sqrt(wordSq) : 1;
  for (const [idx, w] of wordScaled) {
    vec.set(idx, w / wordNorm);
  }

  // 2. char_wb 3-5 n-grams (exact whitespace split with 1 space pad per token)
  const charTokens = norm.split(/\s+/).filter(Boolean);
  const charTf = new Map<number, number>();
  for (const tok of charTokens) {
    const padded = ` ${tok} `;
    for (let n = 3; n <= 5; n++) {
      for (let i = 0; i <= padded.length - n; i++) {
        const g = padded.slice(i, i + n);
        const idx = m.charVocab.get(g);
        if (idx !== undefined) charTf.set(idx, (charTf.get(idx) ?? 0) + 1);
      }
    }
  }
  let charSq = 0;
  const charScaled: Array<[number, number]> = [];
  for (const [idx, tf] of charTf) {
    const w = (1 + Math.log(tf)) * m.charIdf[idx];
    charScaled.push([m.nWord + idx, w]);
    charSq += w * w;
  }
  const charNorm = charSq > 0 ? Math.sqrt(charSq) : 1;
  for (const [idx, w] of charScaled) {
    vec.set(idx, w / charNorm);
  }

  return vec;
}

function scoreClauseWithMl(
  sparseText: string,
  denseText: string,
  m: CompiledClassifier,
  allowed: Set<string>,
  boolSet: Set<string>
) {
  const vec = buildFeatureVector(sparseText, m);
  const denseVec = m.isFusion ? denseCache.get(denseText) ?? denseCache.get(normalizeForMl(sparseText)) : undefined;
  if (!vec.size && !denseVec) {
    return { oosProb: 0, ranked: [] as Array<{ evidence_id: string; prob: number }>, protoTop1: null as { evidence_id: string; cos: number; margin: number } | null };
  }

  let oosDot = m.oosIntercept;
  const classDots = Float64Array.from(m.intercepts);

  for (const [featIdx, xVal] of vec) {
    const ow = m.oosWeights.get(featIdx);
    if (ow !== undefined) oosDot += ow * xVal;
    const postings = m.invertedIndex.get(featIdx);
    if (postings) {
      for (let i = 0; i < postings.length; i++) {
        const { classIdx, w } = postings[i];
        classDots[classIdx] += w * xVal;
      }
    }
  }

  if (denseVec && m.oosDenseWeights && m.classDenseWeights) {
    oosDot += dotDense(denseVec, m.oosDenseWeights);
    for (let i = 0; i < m.labels.length; i++) {
      classDots[i] += dotDense(denseVec, m.classDenseWeights[i]);
    }
  }

  const oosProb = sigmoid(oosDot);
  const ranked: Array<{ evidence_id: string; prob: number }> = [];
  let topProtoId = '';
  let topProtoCos = -1;
  let secondProtoCos = -1;

  for (let i = 0; i < m.labels.length; i++) {
    const eid = m.labels[i];
    if (m.quarantined.has(eid) || !allowed.has(eid) || !boolSet.has(eid)) continue;
    let p = sigmoid(classDots[i]);
    if (denseVec && m.boolPrototypes) {
      const cos = Math.max(0, dotDense(denseVec, m.boolPrototypes[i]));
      if (cos > topProtoCos) {
        secondProtoCos = topProtoCos;
        topProtoCos = cos;
        topProtoId = eid;
      } else if (cos > secondProtoCos) {
        secondProtoCos = cos;
      }
      if (m.protoAlpha > 0) {
        p = (1 - m.protoAlpha) * p + m.protoAlpha * cos;
      }
    }
    if (p >= 0.18) {
      ranked.push({ evidence_id: eid, prob: Number(p.toFixed(4)) });
    }
  }
  ranked.sort((a, b) => b.prob - a.prob);
  const protoTop1 = topProtoId
    ? { evidence_id: topProtoId, cos: Number(topProtoCos.toFixed(4)), margin: Number((topProtoCos - Math.max(0, secondProtoCos)).toFixed(4)) }
    : null;
  return { oosProb: Number(oosProb.toFixed(4)), ranked, protoTop1 };
}

const FAMILY_ANTECEDENT_IDS = new Set([
  'E_142', 'E_165', 'E_17', 'E_25', 'E_26', 'E_28', 'E_29', 'E_86', 'E_99',
  'E_223', 'E_224', 'E_225', 'E_40', 'E_41', 'E_73', 'E_4',
]);
const LIFETIME_HISTORY_ANTECEDENT_IDS = new Set([
  'E_0', 'E_1', 'E_2', 'E_3', 'E_4', 'E_5', 'E_6', 'E_11', 'E_19', 'E_20', 'E_21', 'E_24', 'E_27',
  'E_31', 'E_34', 'E_40', 'E_41', 'E_46', 'E_47', 'E_61', 'E_70', 'E_71', 'E_72', 'E_73', 'E_78', 'E_80', 'E_95',
  'E_98', 'E_99', 'E_101', 'E_104', 'E_105', 'E_106', 'E_107', 'E_109', 'E_110', 'E_113',
  'E_115', 'E_116', 'E_119', 'E_120', 'E_121', 'E_124', 'E_125', 'E_126', 'E_137', 'E_138',
  'E_139', 'E_141', 'E_147', 'E_149', 'E_153', 'E_158', 'E_160', 'E_184', 'E_185', 'E_186',
  'E_187', 'E_189', 'E_191', 'E_196', 'E_197', 'E_226', 'E_227',
]);
const RECENT_EVENT_ANTECEDENT_IDS = new Set(['E_0', 'E_73', 'E_116', 'E_196']);
const EPISODIC_EXPERIENCE_SYMPTOMS = new Set(['E_42', 'E_43', 'E_111', 'E_156', 'E_159', 'E_166', 'E_210', 'E_211']);
const SENTENCE_LEAD_NEG_RE = /^(?:never\s+had|i\s+never\s+had|definitely\s+do\s+not\s+have|i\s+definitely\s+do\s+not\s+have|i\s+do\s+not\s+have|completely\s+free\s+of|negative\s+for|there\s+is\s+zero|without\s+any|denying\s+any)\b/i;
const SENTENCE_LEAD_UNC_RE = /^(?:unsure\s+(?:about|if|whether)|hard\s+to\s+tell\s+(?:if|whether)|unclear\s+(?:if|whether)|not\s+(?:really\s+|quite\s+|totally\s+|100%\s+)?(?:certain|sure)\s+(?:if|whether)|do\s+not\s+know\s+(?:if|whether)|uncertain\s+(?:if|whether)|i\s+doubt\s+or\s+cannot\s+confirm|maybe|perhaps|possibly)\b/i;

const MULTI_CLAUSE_IDIOM_IDS = new Set([
  'E_74', 'E_127', 'E_169', 'E_14', 'E_157', 'E_172', 'E_180', 'E_219', 'E_218', 'E_53',
]);

function applyLeadSentenceScope(
  observations: Proposal['observations'],
  text: string
): Proposal['observations'] {
  const hasContrast = /\b(?:but|however|though|although|whereas|except|actually)\b/i.test(text);
  if (hasContrast) return observations;
  const leadUnc = SENTENCE_LEAD_UNC_RE.test(text.trim());
  const leadNeg = !leadUnc && SENTENCE_LEAD_NEG_RE.test(text.trim());
  if (!leadUnc && !leadNeg) return observations;
  return observations.map(o => {
    if (leadUnc) return { ...o, state: 'unknown' as const, value: null };
    if (leadNeg && o.state === 'confirmed' && o.value === true) {
      return { ...o, state: 'confirmed' as const, value: false };
    }
    return o;
  });
}

/**
 * Async wrapper for live HTTP routes (/natural/extract): ensures ONNX dense embeddings
 * for all sub-spans of the user's message are fetched once before scoring.
 */
export async function extractWithLocalMlAsync(
  text: string,
  vocabulary: NaturalVocabulary,
  pending: Question | null = null,
  prior: string[] = []
) {
  const m = loadCompiledModel();
  const strictSemantic = process.env.MEDASSIST_REQUIRE_SEMANTIC_NLU === '1';
  if (strictSemantic && (!m || !m.isFusion || !verifyEncoderChecksums())) {
    const det = understand(text, vocabulary, pending, prior);
    return {
      ...det,
      proposal: { ...det.proposal, observations: [] },
      complete: false,
      semantic_unavailable: true,
      extraction_method: 'semantic_unavailable.v1' as const,
    };
  }
  if (m?.isFusion) {
    const ok = await semanticWorker.embedTexts(collectDenseTextsForInput(text));
    if (strictSemantic && !ok) {
      const det = understand(text, vocabulary, pending, prior);
      return {
        ...det,
        proposal: { ...det.proposal, observations: [] },
        complete: false,
        semantic_unavailable: true,
        extraction_method: 'semantic_unavailable.v1' as const,
      };
    }
  }
  return extractWithLocalMl(text, vocabulary, pending, prior);
}

/**
 * Hybrid Deterministic + Sparse/Dense Calibrated Supervised Local ML Extractor.
 * Preserves deterministic context/polarity/quarantine/pending/contradiction safeguards.
 */
export function extractWithLocalMl(
  text: string,
  vocabulary: NaturalVocabulary,
  pending: Question | null = null,
  prior: string[] = []
) {
  const det = understand(text, vocabulary, pending, prior);
  const model = loadCompiledModel();
  if (!model || det.proposal.instruction_attempt) {
    return { ...det, extraction_method: 'deterministic.v1' as const };
  }

  // If pending question is explicitly answered (C/M or exact B) or explicitly incompatible, keep deterministic result
  if (pending && det.proposal.observations.some(o => o.evidence_id === pending.evidence_id)) {
    return { ...det, extraction_method: 'deterministic.v1' as const };
  }
  if (pending && pending.data_type !== 'B' && !['valid', 'not_applicable'].includes(det.compatibility.status)) {
    return { ...det, extraction_method: 'deterministic.v1' as const };
  }
  // Keep deterministic retractions / contradictions / Telugu script directly,
  // EXCEPT explicit "X instead of Y" replacements where ML improves recognition of X.
  const hasInsteadReplacement = /\binstead\s+of\b/i.test(text);
  if (
    /[\u0C00-\u0C7F]/.test(text) ||
    /\b(?:jwaram|daggu|tala\s+noppi|kaadu|ledu)\b/i.test(text) ||
    det.proposal.observations.some(o => o.state === 'contradiction') ||
    (!hasInsteadReplacement && det.annotations.some(a => a.context === 'explicit_correction'))
  ) {
    return { ...det, extraction_method: 'deterministic.v1' as const };
  }

  const allowed = new Set(vocabulary.items.map(d => d.evidence_id));
  const boolSet = new Set(vocabulary.items.filter(d => d.data_type === 'B').map(d => d.evidence_id));
  const antecedentSet = new Set(vocabulary.items.filter(d => d.kind === 'antecedent').map(d => d.evidence_id));

  const clauses = reportClauses(text);
  const evidenceMap = new Map<string, Proposal['observations']>();
  let mlUsed = false;
  const mlClarifyPool: Array<{ quote: string; candidates: Array<{ evidence_id: string; label: string; score: number }> }> = [];

  const scoreSubSpan = (rawSpan: string) => {
    const clean = stripForClassifier(rawSpan);
    const enrichedClean = enrichWithClinicalSynonyms(clean);
    if (!clean || PURE_TEMPORAL_PREAMBLE_RE.test(clean) || PURE_TEMPORAL_PREAMBLE_RE.test(rawSpan.trim())) {
      return {
        bestOos: 0,
        bestRanked: [] as Array<{ evidence_id: string; prob: number }>,
        bestProto: null as { evidence_id: string; cos: number; margin: number } | null,
      };
    }
    const s1 = enrichedClean.length >= 2
      ? scoreClauseWithMl(enrichedClean, clean, model, allowed, boolSet)
      : { oosProb: 0, ranked: [] as Array<{ evidence_id: string; prob: number }>, protoTop1: null };
    const normRaw = normalizeForMl(rawSpan);
    const enrichedRaw = enrichWithClinicalSynonyms(normRaw);
    const s2 = clean !== normRaw && enrichedRaw.length >= 2
      ? scoreClauseWithMl(enrichedRaw, normRaw, model, allowed, boolSet)
      : s1;
    const useRaw = s2.oosProb * (s2.ranked[0]?.prob ?? 0) > s1.oosProb * (s1.ranked[0]?.prob ?? 0);
    return {
      bestOos: useRaw ? s2.oosProb : s1.oosProb,
      bestRanked: useRaw ? s2.ranked : s1.ranked,
      bestProto: useRaw ? s2.protoTop1 : s1.protoTop1,
    };
  };

  const isNonSchemaToothOrInsomnia = (eid: string, spanText: string): boolean => {
    if (eid === 'E_53' && /\b(?:broken\s+tooth|toothache|dental\s+caries|molar|cavity|filling)\b/i.test(spanText) && !/\b(?:chest|head|back|stomach|abdomen|joint|jaw|ear|throat)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_206' && /\b(?:dental|tooth|toothache|molar|cavity|filling)\b/i.test(spanText) && !/\b(?:ulcer|canker|blister|sores?|cheek|gums?)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_81' && (!/\b(?:anxiet(?:y|ies)|anxious|panic|worry|nervous|phobi|gad)\b/i.test(spanText) || /\b(?:situational|acute\s+stress)\b/i.test(spanText))) {
      return true;
    }
    if (eid === 'E_103' && /\b(?:halitosis|breath\s+odor|bad\s+breath|stale\s+breath)\b/i.test(spanText) && !/\b(?:smell|scent|olfact|nose)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_173' && /\b(?:stale\s+breath|bad\s+breath|halitosis|mouthwash)\b/i.test(spanText) && !/\b(?:heartburn|acid\s+reflux|burning\s+chest|regurg)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_214' && /\b(?:tinnitus|ear\s+ringing|whin(?:e|ing)\b[^.!?;]{0,20}\bear|buzzing\s+in\s+(?:my\s+)?ear)\b/i.test(spanText) && !/\b(?:ear\s*ache|ear\s+pain|otalgia|hurts?)\b/i.test(spanText)) {
      return true;
    }
    if (
      eid === 'E_67' &&
      /\b(?:insomnia|sleeplessness|unable\s+to\s+fall\s+(?:back\s+)?asleep|waking\s+at\s+\d+\s*(?:am|pm)|wakes?\s+(?:me\s+)?(?:repeatedly\s+)?before\s+dawn)\b/i.test(spanText) &&
      !/\b(?:chok(?:e|ing)|breath(?:less|ing)?|air|gasp(?:ing)?|cough|wheez|suffocat|smother|chest)\b/i.test(spanText)
    ) {
      return true;
    }
    if (
      (eid === 'E_89' || eid === 'E_53') &&
      /\b(?:insomnia|sleeplessness|wide\s+awake\b[^.!?;]{0,20}\b(?:morning|night)|inability\s+to\s+(?:initiate|fall|stay)\b[^.!?;]{0,20}\bsleep|difficulty\s+falling\s+asleep|unable\s+to\s+fall\s+(?:back\s+)?asleep)\b/i.test(spanText) &&
      !/\b(?:fatigu|tired|exhaust|unrefreshed|always\s+beat|drained|aches?|hurts?|sore)\b/i.test(spanText)
    ) {
      return true;
    }
    if (eid === 'E_141' && !/\b(?:period|periods|menstrua\w*|menarche|cycle|menses)\b/i.test(spanText)) {
      return true;
    }
    if (
      eid === 'E_72' &&
      /\b(?:without\s+(?:acute\s+)?flares?|no\s+(?:acute\s+)?(?:copd\s+)?flares?|stable\s+(?:mild\s+)?copd|mild\s+(?:baseline\s+|stable\s+)?copd)\b/i.test(spanText) &&
      !/\b(?:having|experiencing|active|recent)\s+(?:a\s+)?(?:copd\s+)?(?:flare|exacerbation)\b/i.test(spanText)
    ) {
      return true;
    }
    if (eid === 'E_101' && /\bpneumonia\b/i.test(spanText) && !/\basthma\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_177' && /\bsunburn\b/i.test(spanText) && !/\b(?:numb|tingl|pins\s+and\s+needles|lost?\s+(?:sensation|feeling)|paresthesia)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_193' && /\beyelids?\b[^.!?;]{0,25}\btwitch/i.test(spanText) && /\b(?:screen|monitor|glare|laptop|computer|coffee|caffeine)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_148' && /\b(?:motion\s+sickness|carsick|sea\s*sick)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_201' && /\bvomit\w*\s+after\s+cough(?:ing)?\b/i.test(spanText) && !/\bdry\s+cough|hacking|persistent\s+cough\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_158' && /\bdiabet(?:es|ic)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_67' && /\b(?:calf|gastrocnemius|leg)\s+cramps?\b/i.test(spanText) && !/\b(?:breath|chok|suffocat|air|gasp)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_100' && /\b(?:metformin|insulin|diabetes|sugar\s+control|glucose|glipizide)\b/i.test(spanText) && !/\b(?:hormon|estrogen|progest|testosterone|thyroid|contracept)\b/i.test(spanText)) {
      return true;
    }
    if (eid === 'E_175' && /\bvague\s+sensations?\b/i.test(spanText)) {
      return true;
    }
    return false;
  };

  const isQuarantinedSiblingConfusion = (eid: string, spanText: string): boolean => {
    // Quarantined E_123 (general/mild COPD) vs Active E_31 (severe COPD)
    if (
      eid === 'E_31' &&
      /\b(?:copd|chronic obstructive pulmonary)\b/i.test(spanText) &&
      (/\bmild\b/i.test(spanText) || !/\b(?:severe|advanced|exacerbation|steroids?|hospital|er|oxygen|acute|restricts?)\b/i.test(spanText))
    ) {
      return true;
    }
    // Quarantined E_37 (metastatic cancer) vs Active E_34 (active cancer)
    if (eid === 'E_34' && /\b(?:metasta(?:tic|sis|ses)|stage\s*(?:4|iv))\b/i.test(spanText)) {
      return true;
    }
    // Quarantined E_87 (any family asthma) vs Active E_142 (mother asthma)
    if (eid === 'E_142' && /\basthma\b/i.test(spanText) && !/\b(?:mother|mom|mama|maternal)\b/i.test(spanText)) {
      return true;
    }
    return false;
  };

  // Pre-recombine adjacent clauses separated strictly by " and " when merging describes a single unified DDXPlus field
  type ClauseUnit = (typeof clauses)[number];
  const mergedClauses: ClauseUnit[] = [];
  for (let i = 0; i < clauses.length; i++) {
    const cur = clauses[i];
    const nxt = clauses[i + 1];
    const samePolarity = cur.negative === nxt?.negative || !hasNegationCue(nxt?.quote ?? '');
    if (
      nxt &&
      /^\s+and\s+$/i.test(text.slice(cur.end, nxt.start)) &&
      cur.context === nxt.context &&
      !nxt.uncertain &&
      samePolarity &&
      !/^(?:i|my)\b/i.test(nxt.quote.trim())
    ) {
      const combinedText = text.slice(cur.start, nxt.end);
      const sA = scoreSubSpan(cur.quote);
      const sB = scoreSubSpan(nxt.quote);
      const sM = scoreSubSpan(combinedText);
      const winA = sA.bestRanked[0]?.evidence_id;
      const winB = sB.bestRanked[0]?.evidence_id;
      const pA = sA.bestOos >= model.oosThreshold ? (sA.bestRanked[0]?.prob ?? 0) : 0;
      const pB = sB.bestOos >= model.oosThreshold ? (sB.bestRanked[0]?.prob ?? 0) : 0;
      const pM = sM.bestOos >= model.oosThreshold ? (sM.bestRanked[0]?.prob ?? 0) : 0;
      const sameWinner = !!winA && winA === winB;
      const detA = det.proposal.observations.filter(o => cur.quote.includes(o.quote) || o.quote.includes(cur.quote)).map(o => o.evidence_id);
      const detB = det.proposal.observations.filter(o => nxt.quote.includes(o.quote) || o.quote.includes(nxt.quote)).map(o => o.evidence_id);
      const effA = pA >= model.probThreshold && winA ? [winA] : detA;
      const effB = pB >= model.probThreshold && winB ? [winB] : detB;
      const distinctConfidence = (effA.length > 0 && effB.length > 0 && effA.some(id => !effB.includes(id)));
      const shortFragment = cur.quote.trim().split(/\s+/).length <= 3 && !distinctConfidence;
      if (!distinctConfidence && pM >= model.probThreshold && (pA < model.probThreshold || pB < model.probThreshold || sameWinner || (pM >= 0.65 && pM >= Math.max(pA, pB) - 0.03) || shortFragment)) {
        mergedClauses.push({
          ...cur,
          end: nxt.end,
          quote: combinedText,
          negative: cur.negative || nxt.negative,
          uncertain: cur.uncertain || nxt.uncertain,
        });
        i++;
        continue;
      }
    }
    mergedClauses.push(cur);
  }

  const hasContrastInText = /\b(?:but|however|though|although|whereas|except|actually)\b/i.test(text);
  const sentenceLeadNeg = !hasContrastInText && SENTENCE_LEAD_NEG_RE.test(text.trim());
  const sentenceLeadUnc = !hasContrastInText && SENTENCE_LEAD_UNC_RE.test(text.trim());

  let inRetractList = false;
  let sawRetraction = false;
  for (let cIdx = 0; cIdx < mergedClauses.length; cIdx++) {
    const clause = mergedClauses[cIdx];
    const prevC = mergedClauses[cIdx - 1];
    const boundaryBetween = prevC ? text.slice(prevC.end, clause.start) : '';
    if (prevC && /[.!?;]/.test(boundaryBetween)) inRetractList = false;
    if (/\b(?:but|however|although|though|yet)\b/i.test(boundaryBetween) || /^(?:but|however|i\s+(?:still\s+)?(?:have|feel|got))\b/i.test(clause.quote)) {
      inRetractList = false;
    }
    const startsRetractVerb = /^(?:(?:actually|wait|sorry|my mistake|oops|correction|please|kindly|(?:can|could|would)\s+you)[,\s]+){0,4}(?:(?:i\s+)?scratch|(?:i\s+)?take\s+(?:that\s+back|back)|never\s+mind(?:\s+about)?|forget(?:\s+about)?|drop|remove|ignore|cancel|omit|clear(?=\s+(?:that|all|everything|(?:the\s+|my\s+)?[a-z0-9-]+(?:\s+[a-z0-9-]+){0,5}\s+symptom)\b))\b/i.test(clause.quote);
    if (startsRetractVerb) {
      inRetractList = true;
      sawRetraction = true;
      continue;
    }
    if (inRetractList && (!prevC || !/[.!?;]/.test(boundaryBetween))) {
      continue;
    }
    let clauseTextForSplit = clause.quote;
    const insteadDroppedIds = new Set<string>();
    if (/\binstead\s+of\b/i.test(clause.quote)) {
      const [keepPart, ...dropParts] = clause.quote.split(/\binstead\s+of\b/i);
      const dropStr = dropParts.join(' ');
      for (const c of languageConcepts) {
        if (c.pattern.test(dropStr)) insteadDroppedIds.add(c.evidence_id);
      }
      clauseTextForSplit = keepPart
        .replace(/^(?:(?:actually|wait|sorry|no|my mistake|please)[,\s]+)*(?:i\s+meant|make\s+that|replace\s+(?:it|that)\s+with)\s+/i, '')
        .trim();
      sawRetraction = true;
      if (!clauseTextForSplit) continue;
    }
    if (clause.context === 'hypothetical' || clause.context === 'non_asserted' || clause.context === 'suspected_condition') {
      continue;
    }
    if (
      !clause.negative &&
      /\b(?:either\b.+\bor\b|not\s+only\b|rather\s+than\b|(?:unclear|uncertain|not\s+(?:really\s+)?(?:sure|certain)|hard\s+to\s+(?:tell|say))\s+(?:whether|if)\b.+\bor\b)/i.test(clause.quote)
    ) {
      continue;
    }
    // Two-level multi-symptom segmentation:
    // 1) Split on explicit multi-symptom joiners (alongside / plus / ; / .) first.
    // 2) Only split a chunk further on ", / and" if splitting produces multiple distinct high-confidence fields
    //    instead of fragmenting a single cohesive symptom description (e.g. "for acute intoxication and nausea").
    const level1Chunks = clauseTextForSplit.split(LEVEL1_MULTI_SPLIT_RE).map(p => p.trim()).filter(Boolean);
    const subClauses: string[] = [];
    for (const chunk of level1Chunks) {
      let l2Parts = splitProtectedSubClauses(chunk);
      if (l2Parts.length <= 1 && /\bwith\b/i.test(chunk) && !/\bwith\s+(?:blood|clots?|sputum|phlegm|pus|fever\s+free|no|without)\b/i.test(chunk)) {
        const withParts = chunk.split(/\s+\bwith\b\s+/i).map(p => p.trim()).filter(Boolean);
        if (withParts.length >= 2) {
          const wScores = withParts.map(scoreSubSpan);
          const wIds = new Set(
            wScores
              .filter(ss => ss.bestOos >= model.oosThreshold && (ss.bestRanked[0]?.prob ?? 0) >= model.probThreshold)
              .map(ss => ss.bestRanked[0]!.evidence_id)
          );
          if (wIds.size >= withParts.length) {
            l2Parts = withParts;
          }
        }
      }
      if (l2Parts.length <= 1) {
        subClauses.push(chunk);
        continue;
      }
      const wholeScore = scoreSubSpan(chunk);
      const partScores = l2Parts.map(scoreSubSpan);
      const wholeProb = wholeScore.bestOos >= model.oosThreshold ? (wholeScore.bestRanked[0]?.prob ?? 0) : 0;
      const wholeEid = wholeScore.bestRanked[0]?.evidence_id;
      const strongParts = partScores.filter(
        ss => ss.bestOos >= model.oosThreshold && (ss.bestRanked[0]?.prob ?? 0) >= model.probThreshold
      );
      const distinctPartIds = new Set(strongParts.map(ss => ss.bestRanked[0]!.evidence_id));
      const minPartProb = partScores.reduce((m, ss) => Math.min(m, ss.bestOos >= model.oosThreshold ? (ss.bestRanked[0]?.prob ?? 0) : 0), 1);

      const allPartsDistinctStrong = distinctPartIds.size >= l2Parts.length && minPartProb >= model.probThreshold;
      const keepUnified = !allPartsDistinctStrong
        && wholeProb >= model.probThreshold
        && (distinctPartIds.size < l2Parts.length || (wholeEid !== 'E_53' && minPartProb < 0.62) || (wholeProb >= 0.62 && minPartProb < wholeProb - 0.04));
      if (keepUnified) {
        subClauses.push(chunk);
      } else {
        subClauses.push(...l2Parts);
      }
    }

    const clauseNegative =
      clause.negative ||
      sentenceLeadNeg ||
      /^there\s+is\s+(?:zero|no)\b/i.test(clause.quote) ||
      (hasNegationCue(clause.quote) && !uncertaintyCue.test(clause.quote) && !reportsResolution(clause.quote));
    const clauseUncertain = clause.uncertain || sentenceLeadUnc || uncertaintyCue.test(clause.quote);

    for (const sub of subClauses) {
      const subTrim = sub.trim();
      const subClean = stripForClassifier(subTrim);
      if (!subClean || PURE_TEMPORAL_PREAMBLE_RE.test(subClean) || PURE_TEMPORAL_PREAMBLE_RE.test(subTrim)) {
        continue;
      }
      const { bestOos, bestRanked } = scoreSubSpan(sub);

      // Handle combined "<specific symptom> <aggravating/temporal modifier>" clauses cleanly even when blended score sits below probThreshold
      const preModMatch = AGGRAVATING_MOD_SPLIT_RE.exec(subTrim);
      if (preModMatch && clause.context === 'current') {
        const headText = preModMatch[1].trim();
        const tailNorm = normalizeAggravatingTail(preModMatch[2]);
        const hScore = scoreSubSpan(headText);
        const tScore = scoreSubSpan(tailNorm);
        let hPick = hScore.bestRanked[0];
        let hStrong = Boolean(hPick && hScore.bestOos >= model.oosThreshold && hPick.prob >= Math.max(model.probThreshold - 0.04, 0.48));
        let tPick = tScore.bestRanked[0];
        let tStrong = Boolean(tPick && tScore.bestOos >= model.oosThreshold && tPick.prob >= Math.max(model.probThreshold - 0.04, 0.48) && MODIFIER_EVIDENCE_IDS.has(tPick.evidence_id));
        if (!tStrong) {
          const tailDet = applyLeadSentenceScope(det.proposal.observations, tailNorm).find(o => MODIFIER_EVIDENCE_IDS.has(o.evidence_id));
          if (tailDet) {
            tPick = { evidence_id: tailDet.evidence_id, prob: model.probThreshold };
            tStrong = true;
          }
        }
        if (!hStrong && /\b(?:chest\s+(?:pain|ache|discomfort))\b[^.!?;]{0,25}\b(?:rest|resting|sitting\s+still)\b/i.test(headText)) {
          hPick = { evidence_id: 'E_14', prob: model.probThreshold };
          hStrong = true;
        }
        const rawModQuote = text.includes(clause.quote) ? clause.quote : text;
        const subNegativeMod = clauseNegative || (hasNegationCue(sub) && !uncertaintyCue.test(sub));
        const subUncertainMod = clauseUncertain || uncertaintyCue.test(sub);
        const blockChestAtRest = hPick?.evidence_id === 'E_14' && !/\b(?:rest|resting|sitting\s+still|lying\s+still|at\s+rest)\b/i.test(headText);
        if (
          hStrong && hPick && !blockChestAtRest &&
          hPick.evidence_id !== 'E_53' &&
          !MODIFIER_EVIDENCE_IDS.has(hPick.evidence_id) &&
          !/^(?:symptoms?|discomfort|pain|it|everything|stomach\s+symptoms?)$/i.test(headText) &&
          tStrong && tPick && MODIFIER_EVIDENCE_IDS.has(tPick.evidence_id) &&
          tPick.evidence_id !== hPick.evidence_id &&
          !isMutuallyExclusivePair(hPick.evidence_id, tPick.evidence_id) &&
          !insteadDroppedIds.has(hPick.evidence_id) &&
          !insteadDroppedIds.has(tPick.evidence_id) &&
          !model.quarantined.has(hPick.evidence_id) &&
          !model.quarantined.has(tPick.evidence_id) &&
          !isNonSchemaToothOrInsomnia(hPick.evidence_id, sub) &&
          !isNonSchemaToothOrInsomnia(tPick.evidence_id, sub)
        ) {
          if (!evidenceMap.has(hPick.evidence_id)) {
            evidenceMap.set(hPick.evidence_id, [{
              evidence_id: hPick.evidence_id,
              quote: rawModQuote,
              state: subUncertainMod ? ('unknown' as const) : ('confirmed' as const),
              value: subUncertainMod ? null : !subNegativeMod,
            }]);
          }
          if (!evidenceMap.has(tPick.evidence_id)) {
            evidenceMap.set(tPick.evidence_id, [{
              evidence_id: tPick.evidence_id,
              quote: rawModQuote,
              state: subUncertainMod ? ('unknown' as const) : ('confirmed' as const),
              value: subUncertainMod ? null : !subNegativeMod,
            }]);
          }
          mlUsed = true;
          continue;
        }
      }

      if (bestRanked.length && bestOos >= 0.28 && bestRanked[0].prob >= 0.25 && bestRanked[0].prob < model.probThreshold) {
        mlClarifyPool.push({
          quote: sub,
          candidates: bestRanked.slice(0, 2).map(r => {
            const c = languageConcepts.find(x => x.evidence_id === r.evidence_id);
            const vItem = vocabulary.items.find(x => x.evidence_id === r.evidence_id);
            return {
              evidence_id: r.evidence_id,
              label: c?.canonical ?? vItem?.question_en ?? r.evidence_id,
              score: r.prob,
            };
          }),
        });
      }

      if (bestRanked.length && bestOos >= model.oosThreshold && bestRanked[0].prob >= model.probThreshold) {
        let pick = bestRanked[0];
        if (
          pick.evidence_id === 'E_16' &&
          /\b(?:chronic\s+anxiety|generalized\s+anxiety(?:\s+disorder)?|gad|managed\s+for\s+(?:chronic\s+)?anxiety|anxiety\s+(?:disorder|year\s+after\s+year|for\s+years)|longstanding\s+(?:chronic\s+)?anxiety)\b/i.test(sub) &&
          !model.quarantined.has('E_81')
        ) {
          pick = { evidence_id: 'E_81', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_23' &&
          /\b(?:diagnosed|confirmed|got)\b[^.!?;]{0,20}\b(?:osa|sleep\s+apnea)\b/i.test(sub) &&
          !model.quarantined.has('E_186')
        ) {
          pick = { evidence_id: 'E_186', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_168' &&
          /\b(?:talking|speaking|words|articulat(?:e|ing)|slur(?:red|ring)?)\b/i.test(sub) &&
          !model.quarantined.has('E_63')
        ) {
          pick = { evidence_id: 'E_63', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_193' &&
          /\b(?:neck|cervical|torticollis|turn(?:ing)?\s+(?:my\s+)?head)\b/i.test(sub) &&
          !/\b(?:face|facial|eyelid|cheek|jaw|mouth|arms?|legs?|limbs?|body|trunk|generalized)\b/i.test(sub) &&
          !model.quarantined.has('E_192')
        ) {
          pick = { evidence_id: 'E_192', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_181' &&
          /\b(?:purulent|mucopurulent|yellow(?:ish)?|green(?:ish)?|pus)\b/i.test(sub) &&
          !model.quarantined.has('E_182')
        ) {
          pick = { evidence_id: 'E_182', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_222' &&
          /\b(?:i\s+(?:am\s+)?smok|my\s+smoking|ongoing\s+daily\s+tobacco\s+smoking|active\s+daily\s+(?:cigarette\s+)?smoker|pack[\s-]a[\s-]day)\b/i.test(sub) &&
          !/\b(?:roommate|housemate|partner|spouse|secondhand|passive|around\s+smokers?|household\s+member)\b/i.test(sub) &&
          !model.quarantined.has('E_79')
        ) {
          pick = { evidence_id: 'E_79', prob: pick.prob };
        }
        if (
          (pick.evidence_id === 'E_211' || pick.evidence_id === 'E_201') &&
          evidenceMap.has('E_203') &&
          (/\b(?:culminat|ending\s+in|induc|after\s+cough|post[\s-]tuss)\b/i.test(clause.quote) ||
            (pick.evidence_id === 'E_201' && /\b(?:emesis|vomit|throw\w*\s+up|puk)\b/i.test(sub))) &&
          !model.quarantined.has('E_166')
        ) {
          pick = { evidence_id: 'E_166', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_166' &&
          !/\b(?:cough|tuss|pertussis|whoop)/i.test(text) &&
          /\b(?:vomit|emesis|puk|threw\s+up|throw\s+up)\b/i.test(sub) &&
          !model.quarantined.has('E_211')
        ) {
          pick = { evidence_id: 'E_211', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_174' &&
          !/\b(?:appetite|hunger|eating|food|full)\b/i.test(sub) &&
          !/\b(?:appetite|hunger)\b/i.test(clause.quote) &&
          /\b(?:weight|pounds?|kg|slimmed)\b/i.test(sub) &&
          !model.quarantined.has('E_162')
        ) {
          pick = { evidence_id: 'E_162', prob: pick.prob };
        }
        if (insteadDroppedIds.has(pick.evidence_id)) {
          continue;
        }
        if (
          pick.evidence_id === 'E_112' &&
          /\bwhoop(?:ing)?\b/i.test(sub) &&
          !model.quarantined.has('E_202')
        ) {
          pick = { evidence_id: 'E_202', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_14' &&
          /\b(?:worsen\w*|worse|intensif\w*|exacerbat\w*)\b[^.!?;]{0,30}\bdeep\s+breath/i.test(sub) &&
          !/\b(?:rest|resting|sitting\s+still|lying\s+still|at\s+rest)\b/i.test(sub) &&
          !model.quarantined.has('E_220')
        ) {
          pick = { evidence_id: 'E_220', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_169' &&
          /\beyes?\b/i.test(sub) &&
          !/\b(?:nose|nostril|throat)\b/i.test(sub) &&
          !model.quarantined.has('E_170')
        ) {
          pick = { evidence_id: 'E_170', prob: pick.prob };
        }
        if (
          pick.evidence_id === 'E_173' &&
          /\bburning\s+up\b/i.test(sub) &&
          !/\b(?:heartburn|acid|reflux|chest|stomach|esophag|substernal)\b/i.test(sub) &&
          !model.quarantined.has('E_91')
        ) {
          if (/\bfe?vr\b|\bfever\b|\btemp\b/i.test(sub)) {
            pick = { evidence_id: 'E_91', prob: pick.prob };
          } else {
            continue;
          }
        }
        if (
          model.quarantined.has(pick.evidence_id) ||
          isQuarantinedSiblingConfusion(pick.evidence_id, sub) ||
          isQuarantinedSiblingConfusion(pick.evidence_id, clause.quote) ||
          isNonSchemaToothOrInsomnia(pick.evidence_id, sub) ||
          isNonSchemaToothOrInsomnia(pick.evidence_id, text)
        ) {
          continue;
        }
        const subNegative = clauseNegative || (hasNegationCue(sub) && !uncertaintyCue.test(sub));
        const subUncertain = clauseUncertain || uncertaintyCue.test(sub);
        const isAntecedent = antecedentSet.has(pick.evidence_id);
        const isLifetime = isAntecedent || LIFETIME_HISTORY_ANTECEDENT_IDS.has(pick.evidence_id);
        const remoteHistoryCue = /\b(?:childhood|adolescence|years?\s+(?:ago|back|earlier)|decades?\s+(?:ago|back|earlier)|winters?\s+ago|summers?\s+ago|months?\s+ago|last\s+(?:year|winter|summer|month)|long\s+ago|used\s+to|formerly|past\s+(?:medical\s+)?history)\b/i.test(clause.quote)
          || (clause.context === 'historical_or_resolved' && /\b(?:in\s+childhood|resolved\s+(?:years?\s+back|long\s+ago)|completely\s+over|fully\s+recovered|cleared\s+up|last\s+year|formerly)\b/i.test(text));
        const isEpisodic = EPISODIC_EXPERIENCE_SYMPTOMS.has(pick.evidence_id) && !remoteHistoryCue && !reportsResolution(clause.quote);
        const allowsHistory =
          clause.context === 'historical_or_resolved' &&
          (isEpisodic ||
            (isAntecedent && !(RECENT_EVENT_ANTECEDENT_IDS.has(pick.evidence_id) && remoteHistoryCue)) ||
            (isLifetime && (subNegative || (!reportsResolution(clause.quote) && !remoteHistoryCue))));
        const allowsFamily =
          clause.context === 'other_person' &&
          (FAMILY_ANTECEDENT_IDS.has(pick.evidence_id) || (isAntecedent && /\bfamil|relative/i.test(sub)));
        if (clause.context !== 'current' && !allowsHistory && !allowsFamily) {
          continue;
        }
        const rawQuote = text.includes(clause.quote)
          ? (subNegative && clause.negationStart !== null ? text.slice(clause.negationStart, clause.end) : clause.quote)
          : text;
        const obs = {
          evidence_id: pick.evidence_id,
          quote: rawQuote,
          state: subUncertain ? ('unknown' as const) : ('confirmed' as const),
          value: subUncertain ? null : !subNegative,
        };
        evidenceMap.set(pick.evidence_id, [...(evidenceMap.get(pick.evidence_id) ?? []), obs]);
        mlUsed = true;
        // Conservative multi-label Top-2 ONLY when single sub-clause explicitly links two actions/triggers AND secondary confidence is high (>= 0.66)
        const second = bestRanked[1];
        const hasInternalLink = /\b(?:worsens?\s+(?:following|after)|after\s+(?:meals?|eating)|induce[sd]?|culminat(?:e|ed|ing)\s+in|plus|along\s+with|accompanied\s+by|together\s+with)\b/i.test(sub);
        if (
          second &&
          hasInternalLink &&
          second.evidence_id !== pick.evidence_id &&
          second.prob >= Math.max(model.probThreshold + 0.10, 0.64) &&
          !isMutuallyExclusivePair(pick.evidence_id, second.evidence_id) &&
          !model.quarantined.has(second.evidence_id) &&
          !isQuarantinedSiblingConfusion(second.evidence_id, sub) &&
          !isQuarantinedSiblingConfusion(second.evidence_id, clause.quote) &&
          !isNonSchemaToothOrInsomnia(second.evidence_id, sub) &&
          !isNonSchemaToothOrInsomnia(second.evidence_id, text)
        ) {
          const secondObs = {
            evidence_id: second.evidence_id,
            quote: rawQuote,
            state: subUncertain ? ('unknown' as const) : ('confirmed' as const),
            value: subUncertain ? null : !subNegative,
          };
          evidenceMap.set(second.evidence_id, [...(evidenceMap.get(second.evidence_id) ?? []), secondObs]);
        }
        continue;
      }

      const STRICT_OOS_GUARDED_IDS = new Set(['E_53', 'E_38', 'E_129', 'E_193', 'E_67', 'E_175']);
      const subHasDetAnchor = applyLeadSentenceScope(det.proposal.observations, text).some(
        detObs => !model.quarantined.has(detObs.evidence_id)
          && !STRICT_OOS_GUARDED_IDS.has(detObs.evidence_id)
          && !isNonSchemaToothOrInsomnia(detObs.evidence_id, text)
          && (sub.includes(detObs.quote) || detObs.quote.includes(sub) || MULTI_CLAUSE_IDIOM_IDS.has(detObs.evidence_id))
      );
      if (bestOos > 0 && bestOos < model.oosThreshold && !subHasDetAnchor) {
        continue;
      }

      for (const detObs of applyLeadSentenceScope(det.proposal.observations, text)) {
        if (
          model.quarantined.has(detObs.evidence_id) ||
          isQuarantinedSiblingConfusion(detObs.evidence_id, text) ||
          isNonSchemaToothOrInsomnia(detObs.evidence_id, text)
        ) {
          continue;
        }
        if (detObs.evidence_id === 'E_53' && Array.from(evidenceMap.keys()).some(eid => SPECIFIC_PAIN_IDS.has(eid))) {
          continue;
        }
        if (sub.includes(detObs.quote) || detObs.quote.includes(sub) || MULTI_CLAUSE_IDIOM_IDS.has(detObs.evidence_id)) {
          if (!evidenceMap.has(detObs.evidence_id)) {
            evidenceMap.set(detObs.evidence_id, [detObs]);
          }
        }
      }
    }
  }

  // Filter contrast-only negatives inside single-symptom descriptions (e.g., "nausea without vomiting", "dizziness without fainting")
  if (evidenceMap.has('E_148') && evidenceMap.has('E_166')) {
    if (/\bwithout\s+(?:actual\s+)?vomiting(?:\s+yet)?\b/i.test(text) && !/\b(?:and|plus|alongside)\s+(?:also\s+)?vomit/i.test(text)) {
      evidenceMap.delete('E_166');
    }
  }
  if (evidenceMap.has('E_75') && evidenceMap.has('E_65') && /\bwithout\s+(?:any\s+)?swallowed\s+object\b/i.test(text)) {
    evidenceMap.delete('E_65');
  }
  if (evidenceMap.has('E_76') && evidenceMap.has('E_159')) {
    if (/\bwithout\s+(?:fainting|passing\s+out|losing\s+consciousness)\b/i.test(text)) {
      evidenceMap.delete('E_159');
    }
  }
  if (evidenceMap.has('E_53') && (evidenceMap.has('E_99') || Array.from(evidenceMap.keys()).some(eid => SPECIFIC_PAIN_IDS.has(eid)))) {
    const pClaims = evidenceMap.get('E_53')!;
    const migraineFamilyOnly = evidenceMap.has('E_99')
      && /\b(?:family\s+history|mother|father|parent|sibling|sister|brother)\b[^.!?;]{0,35}\bmigraine/i.test(text)
      && /\b(?:pain|ache|hurts?|headache)\b/i.test(pClaims[0]?.quote ?? '');
    if ((evidenceMap.has('E_99') && !migraineFamilyOnly) || pClaims.every(c => !/\band\s+(?:general\s+)?pain\b/i.test(text))) {
      if (Array.from(evidenceMap.keys()).some(eid => SPECIFIC_PAIN_IDS.has(eid)) || !migraineFamilyOnly) {
        evidenceMap.delete('E_53');
      }
    }
  }

  if (evidenceMap.has('E_162') && evidenceMap.has('E_174')) {
    const c162 = evidenceMap.get('E_162')!;
    const c174 = evidenceMap.get('E_174')!;
    if (/\b(?:appetite|eating|hungry)\b/i.test(text) && c162.every(c => c.state === c174[0].state && c.value === c174[0].value)) {
      evidenceMap.delete('E_162');
    }
  }
  if (evidenceMap.size === 2 && evidenceMap.has('E_162') && evidenceMap.has('E_32')) {
    const c162 = evidenceMap.get('E_162')!;
    const c32 = evidenceMap.get('E_32')!;
    if (c162.every(c => c.state === c32[0].state && c.value === c32[0].value)) {
      evidenceMap.delete('E_162');
      evidenceMap.delete('E_32');
      evidenceMap.set('E_174', [{
        evidence_id: 'E_174',
        quote: text,
        state: c32[0].state,
        value: c32[0].value,
      }]);
    }
  }

  if (evidenceMap.has('E_174')) {
    const c174 = evidenceMap.get('E_174')![0];
    if (evidenceMap.has('E_32') && evidenceMap.get('E_32')![0].value === c174.value && evidenceMap.get('E_32')![0].state === c174.state) {
      evidenceMap.delete('E_32');
    }
    if (evidenceMap.has('E_162') && evidenceMap.get('E_162')![0].value === c174.value && evidenceMap.get('E_162')![0].state === c174.state) {
      evidenceMap.delete('E_162');
    }
  }
  if (evidenceMap.has('E_157') && /\b(?:mouth|lips)\b/i.test(text) && /\b(?:arms?|legs?|hands?|feet|extremities)\b/i.test(text)) {
    const c157 = evidenceMap.get('E_157')![0];
    for (const redId of ['E_177', 'E_84']) {
      if (evidenceMap.has(redId) && evidenceMap.get(redId)![0].value === c157.value && evidenceMap.get(redId)![0].state === c157.state) {
        evidenceMap.delete(redId);
      }
    }
  }
  if (evidenceMap.has('E_125') && !/\b(?:diagnosed|history|ulcer|gerd|condition|past|years?)\b/i.test(text) && /\bacid(?:ic)?\s+(?:reflux|heartburn)\b/i.test(text)) {
    const c125 = evidenceMap.get('E_125')!;
    evidenceMap.delete('E_125');
    if (!evidenceMap.has('E_173')) evidenceMap.set('E_173', c125.map(c => ({ ...c, evidence_id: 'E_173' })));
  }

  // Merge deterministic observations ONLY when ML found nothing at all and OOS wasn't confidently negative
  if (!evidenceMap.size && !sawRetraction && det.proposal.observations.length) {
    const detNorm = normalizeForMl(text);
    const wholeScore = scoreClauseWithMl(enrichWithClinicalSynonyms(detNorm), detNorm, model, allowed, boolSet);
    if (wholeScore.oosProb >= model.oosThreshold) {
      for (const detObs of applyLeadSentenceScope(det.proposal.observations, text)) {
        const fixedId =
          detObs.evidence_id === 'E_16' &&
          /\b(?:chronic\s+anxiety|generalized\s+anxiety(?:\s+disorder)?|gad|managed\s+for\s+(?:chronic\s+)?anxiety|anxiety\s+(?:disorder|year\s+after\s+year|for\s+years)|longstanding\s+(?:chronic\s+)?anxiety)\b/i.test(text) &&
          !model.quarantined.has('E_81')
            ? 'E_81'
            : detObs.evidence_id === 'E_193' &&
              /\b(?:neck|cervical|torticollis|turn(?:ing)?\s+(?:my\s+)?head)\b/i.test(text) &&
              !/\b(?:face|facial|eyelid|cheek|jaw|mouth|arms?|legs?|limbs?|body|trunk|generalized)\b/i.test(text) &&
              !model.quarantined.has('E_192')
            ? 'E_192'
            : detObs.evidence_id;
        if (
          model.quarantined.has(fixedId) ||
          isQuarantinedSiblingConfusion(fixedId, text) ||
          isNonSchemaToothOrInsomnia(fixedId, text)
        ) {
          continue;
        }
        evidenceMap.set(fixedId, [{ ...detObs, evidence_id: fixedId }]);
      }
    }
  }

  const rawMergedObs: Proposal['observations'] = [];
  for (const [eid, claims] of evidenceMap) {
    const states = new Set(claims.map(c => JSON.stringify([c.state, c.value])));
    if (states.size > 1) {
      rawMergedObs.push({ evidence_id: eid, state: 'contradiction', value: null, quote: text });
    } else {
      rawMergedObs.push(claims[0]);
    }
  }
  const mergedObs = applyLeadSentenceScope(rawMergedObs, text);

  const claimedQuotes = new Set(mergedObs.map(o => o.quote));
  const mergedUnmapped = det.proposal.unmapped
    .filter(u => !claimedQuotes.has(u.quote) && !mergedObs.some(o => o.quote.includes(u.quote)))
    .slice(0, 20);

  const candidateProposal: Proposal = {
    schema_version: 'medassist.natural-extraction.v1',
    observations: mergedObs.slice(0, 8),
    unmapped: mergedUnmapped,
    instruction_attempt: false,
  };

  const validated = readProposal(candidateProposal, text, vocabulary, pending, undefined, {
    allowCalibratedMl: true,
    allowNaturalPendingValues: true,
  });

  if (!validated) {
    return { ...det, extraction_method: 'deterministic.v1' as const };
  }

  const finalClarify = validated.observations.length
    ? det.clarification_candidates
    : mlClarifyPool.length
    ? mlClarifyPool
    : det.clarification_candidates;

  return {
    ...det,
    proposal: validated,
    complete: validated.observations.length > 0 || det.complete,
    validation_failed: false,
    clarification_candidates: finalClarify,
    extraction_method: mlUsed ? ('local_ml_calibrated.v1' as const) : ('deterministic.v1' as const),
  };
}
