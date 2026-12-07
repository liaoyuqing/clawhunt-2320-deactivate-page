import type {
  DeactivateRecord,
  DeactivateRequest,
  DeactivateSubmitResult,
  PrecheckResult,
  WithdrawResult,
} from '../utils/types';
import {
  mockGetDeactivate,
  mockPrecheck,
  mockSubmitDeactivate,
  mockWithdraw,
} from '../mock/api';

/**
 * 注销页接口服务层（当前由 mock 承接）。
 *
 * 对接点：后端就绪后把下面四个函数的函数体换成 wx.request，页面与组件无需改动。
 *   GET  /api/mini/me/deactivate              -> fetchDeactivateRecord
 *   GET  /api/mini/me/deactivate/precheck     -> fetchPrecheck
 *   POST /api/mini/me/deactivate              -> submitDeactivate
 *   POST /api/mini/me/deactivate/withdraw     -> withdrawDeactivate
 */

const READ_LATENCY_MS = 200;
const SUBMIT_LATENCY_MS = 480;

/** 本次运行真正发出的提交请求（提交后供页面与取证日志回读） */
let lastRequest: DeactivateRequest | null = null;
let submitCount = 0;

function delay<T>(value: T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export function fetchDeactivateRecord(state = 'none'): Promise<DeactivateRecord> {
  try {
    return delay(mockGetDeactivate(state), READ_LATENCY_MS);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function fetchPrecheck(scenario?: string): Promise<PrecheckResult> {
  try {
    return delay(mockPrecheck(scenario), READ_LATENCY_MS);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function submitDeactivate(payload: DeactivateRequest): Promise<DeactivateSubmitResult> {
  submitCount += 1;
  lastRequest = payload;
  try {
    return delay(mockSubmitDeactivate(payload), SUBMIT_LATENCY_MS);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function withdrawDeactivate(applicationId: string): Promise<WithdrawResult> {
  try {
    return delay(mockWithdraw(applicationId), SUBMIT_LATENCY_MS);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function getLastSubmitRequest(): DeactivateRequest | null {
  return lastRequest;
}

export function getSubmitCount(): number {
  return submitCount;
}

export function resetSubmitTrace(): void {
  lastRequest = null;
  submitCount = 0;
}
