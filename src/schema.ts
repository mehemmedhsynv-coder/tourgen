import { z } from 'zod';
import { isDynamicPage } from './page';

/** Addım növləri. */
export const STEP_ACTIONS = ['click', 'input', 'select', 'upload', 'navigate', 'info'] as const;
export type StepAction = (typeof STEP_ACTIONS)[number];

const text = z.string().trim().min(1, 'boş ola bilməz');
const selector = z.string().trim().min(1, 'CSS selector boş ola bilməz');
const page = z
  .string()
  .trim()
  .regex(/^\//, 'səhifə yolu "/" ilə başlamalıdır, məsələn "/dashboard"');
const nth = z.number().int('tam ədəd olmalıdır').min(0, '0 və ya daha böyük olmalıdır');

const common = {
  /** Tooltip-də göstərilən izah. */
  text,
  /** Tooltip başlığı (opsional). */
  title: text.optional(),
  /** Element tapılmasa addım avtomatik keçilir. */
  optional: z.boolean().optional(),
  /** Bu addım üçün gözləmə müddəti (ms). Default: komponentin `timeoutMs` prop-u. */
  timeoutMs: z.number().int().positive().optional(),
};

const withTarget = {
  ...common,
  /** CSS selector, məsələn "[data-tour='save']". */
  target: selector,
  /** Selector bir neçə elementə uyğun gəlirsə, hansının işıqlanacağı (0-dan). */
  nth: nth.optional(),
};

export const clickStepSchema = z.strictObject({ action: z.literal('click'), ...withTarget });
export const inputStepSchema = z.strictObject({ action: z.literal('input'), ...withTarget });
export const selectStepSchema = z.strictObject({ action: z.literal('select'), ...withTarget });
export const uploadStepSchema = z.strictObject({ action: z.literal('upload'), ...withTarget });

export const navigateStepSchema = z.strictObject({
  action: z.literal('navigate'),
  ...common,
  /** Keçilməli səhifə. Dinamik seqment: "/users/[id]" və ya "/users/:id". */
  page,
  /** İşıqlanacaq link (opsional). Yoxdursa tooltip-də "Keçid et" düyməsi çıxır. */
  target: selector.optional(),
  nth: nth.optional(),
});

export const infoStepSchema = z.strictObject({
  action: z.literal('info'),
  ...common,
  /** İşıqlanacaq element (opsional). Yoxdursa mətn ekranın ortasında göstərilir. */
  target: selector.optional(),
  nth: nth.optional(),
});

export const stepSchema = z.discriminatedUnion(
  'action',
  [
    clickStepSchema,
    inputStepSchema,
    selectStepSchema,
    uploadStepSchema,
    navigateStepSchema,
    infoStepSchema,
  ],
  { error: () => `"action" bunlardan biri olmalıdır: ${STEP_ACTIONS.join(' | ')}` },
);

export const flowSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]+$/, 'yalnız hərf, rəqəm, ".", "_" və "-" ola bilər'),
  name: text,
  description: text.optional(),
  /** Flow bu səhifədən başlayır. Cari səhifə fərqlidirsə, əvvəl ora yönləndirilir. */
  startPage: page
    .refine((p) => !isDynamicPage(p), 'startPage konkret yol olmalıdır ("[id]", ":id", "*" olmaz) – ora yönləndirilir')
    .optional(),
  steps: z.array(stepSchema).min(1, 'ən azı bir addım olmalıdır'),
});

export type Step = z.infer<typeof stepSchema>;
export type ClickStep = z.infer<typeof clickStepSchema>;
export type InputStep = z.infer<typeof inputStepSchema>;
export type SelectStep = z.infer<typeof selectStepSchema>;
export type UploadStep = z.infer<typeof uploadStepSchema>;
export type NavigateStep = z.infer<typeof navigateStepSchema>;
export type InfoStep = z.infer<typeof infoStepSchema>;
export type Flow = z.infer<typeof flowSchema>;
/** JSON-dan gələn, hələ validasiya olunmamış flow (`z.input`). */
export type FlowInput = z.input<typeof flowSchema>;

export interface FlowValidationError {
  /** Massivdəki indeks. */
  index: number;
  /** Flow-un id-si (oxuna bilirsə). */
  flowId: string | undefined;
  /** Məsələn "steps[3].target". */
  path: string;
  message: string;
}

export interface ValidateFlowsResult {
  /** Yalnız səhvsiz flow-lar. */
  flows: Flow[];
  errors: FlowValidationError[];
}

function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const key of path) {
    if (typeof key === 'number') out += `[${key}]`;
    else out += out ? `.${String(key)}` : String(key);
  }
  return out || '(kök)';
}

function readId(raw: unknown): string | undefined {
  if (typeof raw === 'object' && raw !== null && 'id' in raw) {
    const id: unknown = raw.id;
    if (typeof id === 'string') return id;
  }
  return undefined;
}

/**
 * Selector-un sintaksisini yoxlayır. Yalnız brauzerdə (document olanda) işləyir;
 * serverdə həmişə `true` qaytarır.
 */
function isValidSelector(sel: string): boolean {
  if (typeof document === 'undefined') return true;
  try {
    document.createDocumentFragment().querySelector(sel);
    return true;
  } catch {
    return false;
  }
}

/** Flow-ları validasiya edir, səhvləri ayrıca qaytarır. Heç vaxt exception atmır. */
export function validateFlows(input: unknown): ValidateFlowsResult {
  const errors: FlowValidationError[] = [];
  const flows: Flow[] = [];

  if (!Array.isArray(input)) {
    errors.push({
      index: -1,
      flowId: undefined,
      path: '(kök)',
      message: 'flows massiv olmalıdır, məsələn [{ id, name, steps }]',
    });
    return { flows, errors };
  }

  const seenIds = new Set<string>();

  input.forEach((raw: unknown, index) => {
    const flowId = readId(raw);
    const result = flowSchema.safeParse(raw);

    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({ index, flowId, path: formatPath(issue.path), message: issue.message });
      }
      return;
    }

    const flow = result.data;
    const own: FlowValidationError[] = [];

    if (seenIds.has(flow.id)) {
      own.push({ index, flowId, path: 'id', message: `"${flow.id}" id-si təkrarlanır` });
    }

    flow.steps.forEach((step, i) => {
      if (step.target !== undefined && !isValidSelector(step.target)) {
        own.push({
          index,
          flowId,
          path: `steps[${i}].target`,
          message: `yanlış CSS selector: ${step.target}`,
        });
      }
    });

    if (own.length > 0) {
      errors.push(...own);
      return;
    }

    seenIds.add(flow.id);
    flows.push(flow);
  });

  return { flows, errors };
}

/** Səhvi oxunaqlı sətrə çevirir: `[tourgen] flows[2] ("cancel-result") steps[3].target: ...` */
export function formatFlowError(e: FlowValidationError): string {
  const where = e.index >= 0 ? `flows[${e.index}]` : 'flows';
  const id = e.flowId ? ` ("${e.flowId}")` : '';
  return `[tourgen] ${where}${id} ${e.path}: ${e.message}`;
}

export interface ParseFlowsOptions {
  /** Default: console.error. */
  onError?: (message: string, error: FlowValidationError) => void;
}

/**
 * Flow-ları validasiya edir, səhvləri konsola yazır və yalnız düzgün flow-ları qaytarır.
 * Səhv flow atılır, qalanları işləməyə davam edir.
 */
export function parseFlows(input: unknown, options: ParseFlowsOptions = {}): Flow[] {
  const { flows, errors } = validateFlows(input);
  const report =
    options.onError ??
    ((message: string) => {
      console.error(message);
    });
  for (const e of errors) report(formatFlowError(e), e);
  return flows;
}
