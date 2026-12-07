/**
 * 注销申请页的域模型。
 * 与后端契约一一对应，mock 数据与真实接口共用同一套类型。
 */

/** 注销单在服务端的状态；none 表示尚未提交（走三步流程） */
export type DeactivateStatus = 'none' | 'submitted' | 'processing' | 'rejected';

export interface DeactivateRecord {
  status: DeactivateStatus;
  /** 注销申请单号，none 时为空 */
  application_id?: string;
  /** 提交时间，ISO 8601 */
  applied_at?: string;
  /** 冷静期天数，契约固定 15，服务端可下发覆盖 */
  cooling_off_days?: number;
  /** 冷静期结束（预计完成）时间，ISO 8601 */
  expected_complete_at?: string;
  /** rejected 时的审核不通过原因 */
  reject_reason?: string;
  /** rejected 时的审核时间，ISO 8601 */
  reviewed_at?: string;
}

/** 前置检查里会阻断注销的事项 */
export type BlockerCode = 'open_signups' | 'open_consults' | 'org_admin';

/** 前置检查里只提示、不阻断的事项 */
export type WarningCode = 'pending_orders' | 'unread_notice' | 'bound_enterprise_contact';

export interface PrecheckBlocker {
  code: BlockerCode;
  title: string;
  detail: string;
  /** 待处理数量，用于把「3 场活动未结束」写进标题 */
  count?: number;
  /** 按钮文案，例如「去处理」「联系管家团队」 */
  action_text: string;
}

export interface PrecheckWarning {
  code: WarningCode;
  title: string;
  detail: string;
}

export interface PrecheckResult {
  /** 逐项检查时间，ISO 8601 */
  checked_at: string;
  blockers: PrecheckBlocker[];
  warnings: PrecheckWarning[];
  /** 服务端给出的阻断结论，前端仍以 blockers 长度为准做二次校验 */
  pass: boolean;
}

export type DeactivateReason = 'no_longer_use' | 'duplicate_account' | 'privacy_concern' | 'other';

export interface ReasonOption {
  value: DeactivateReason;
  label: string;
  /** 选项后的括号说明 */
  hint?: string;
}

export type SubscribeState = 'accept' | 'reject' | 'skipped' | 'error';

/** POST /api/mini/me/deactivate 的请求体 */
export interface DeactivateRequest {
  client_request_id: string;
  reason: DeactivateReason;
  /** 选择「其他」时的补充说明 */
  reason_text: string;
  confirm_phrase: string;
  /** 点击提交时用 wx.login 现取的 code，服务端换取 openid 校验归属 */
  login_code: string;
  /** 「注销进度」订阅消息授权结果 */
  subscribe: SubscribeState;
  cooling_off_days: number;
  submitted_at: string;
  client: {
    channel: 'wechat-miniprogram';
    version: string;
  };
}

export interface DeactivateSubmitResult {
  ok: true;
  record: DeactivateRecord;
  /** 本次真正发出的请求，便于页面与取证日志回读 */
  request: DeactivateRequest;
}

export interface WithdrawResult {
  ok: true;
  record: DeactivateRecord;
}

/** 「去处理」动作的落地方式 */
export type BlockerAction =
  | { type: 'navigate'; url: string; label: string }
  | { type: 'contact'; channel: 'steward'; url: string; label: string };
