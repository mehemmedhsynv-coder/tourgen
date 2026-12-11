// Əsas giriş. tsup bu faylın çıxışına 'use client' əlavə edir.
export { TourGen } from './TourGen';
export type { TourGenProps } from './types';
export { defaultTexts } from './texts';
export type { TourGenTexts } from './texts';
export type { TourGenRouter } from './router';
export type { PanelPosition } from './ui/Panel';
export { matchPage } from './page';

// Validasiya. Server Component-də istifadə üçün: import { parseFlows } from 'tourgen/schema'
export {
  parseFlows,
  validateFlows,
  formatFlowError,
  flowSchema,
  stepSchema,
  STEP_ACTIONS,
} from './schema';
export type {
  Flow,
  FlowInput,
  Step,
  StepAction,
  ClickStep,
  InputStep,
  SelectStep,
  UploadStep,
  NavigateStep,
  InfoStep,
  FlowValidationError,
  ValidateFlowsResult,
  ParseFlowsOptions,
} from './schema';
