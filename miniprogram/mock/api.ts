/**
 * 本地 mock 接口实现。契约与真实后端一致，服务层只负责换实现。
 */

import type {
  DeactivateRecord,
  DeactivateRequest,
  DeactivateSubmitResult,
  PrecheckResult,
  WithdrawResult,
} from '../utils/types';
import { MOCK_PRECHECK, MOCK_RECORDS, MOCK_WITHDRAWN } from './deactivate-data';

export class MockApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** 提交后 mock 服务端算出的完成时间：提交时间 + 冷静期天数 */
export function expectedCompleteAt(submittedAt: string, coolingOffDays: number): string {
  const start = Date.parse(submittedAt);
  if (!Number.isFinite(start)) {
    throw new MockApiError(400, '提交时间格式不正确');
  }
  return new Date(start + coolingOffDays * 24 * 60 * 60 * 1000).toISOString();
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** GET /api/mini/me/deactivate —— 再次进入页面时按状态直接渲染 */
export function mockGetDeactivate(state: string): DeactivateRecord {
  const record = MOCK_RECORDS[state] || MOCK_RECORDS.none;
  return clone(record);
}

/** GET /api/mini/me/deactivate/precheck —— 逐项返回 blockers / warnings */
export function mockPrecheck(scenario?: string): PrecheckResult {
  if (scenario === 'clear') {
    return clone({ ...MOCK_PRECHECK, blockers: [], pass: true });
  }
  return clone(MOCK_PRECHECK);
}

/** POST /api/mini/me/deactivate —— 校验短语与新 code，返回 submitted 状态 */
export function mockSubmitDeactivate(payload: DeactivateRequest): DeactivateSubmitResult {
  if (!payload.login_code) {
    throw new MockApiError(401, '缺少登录凭证，请重新进入小程序');
  }
  if (payload.confirm_phrase !== '确认注销') {
    throw new MockApiError(422, '确认短语不匹配');
  }
  if (!payload.reason) {
    throw new MockApiError(422, '未选择注销原因');
  }
  const record: DeactivateRecord = {
    status: 'submitted',
    application_id: 'DA-2026-0921',
    applied_at: payload.submitted_at,
    cooling_off_days: payload.cooling_off_days,
    expected_complete_at: expectedCompleteAt(payload.submitted_at, payload.cooling_off_days),
  };
  return { ok: true, record, request: payload };
}

/** POST /api/mini/me/deactivate/withdraw —— 撤回后回到 none */
export function mockWithdraw(applicationId: string): WithdrawResult {
  if (!applicationId) {
    throw new MockApiError(400, '缺少申请单号');
  }
  return { ok: true, record: clone(MOCK_WITHDRAWN) };
}
