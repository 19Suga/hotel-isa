export interface RpcErrorPayload {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
  status?: number;
}

export class SupabaseRequestError extends Error {
  readonly code?: string;
  readonly details?: string | null;
  readonly hint?: string | null;
  readonly status?: number;
  readonly originalError: unknown;

  constructor(error: RpcErrorPayload) {
    super(error.message);
    this.name = 'SupabaseRequestError';
    this.code = error.code;
    this.details = error.details;
    this.hint = error.hint;
    this.status = error.status;
    this.originalError = error;
  }
}

export const isRpcAuthorizationError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === '42501';

export const rpcFailureMessage = (error: unknown, fallback: string): string =>
  isRpcAuthorizationError(error)
    ? 'Tu sesión no está autorizada para consultar esta información.'
    : fallback;
