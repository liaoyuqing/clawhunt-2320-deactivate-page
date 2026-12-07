/**
 * 虚构的测试数据：会员「林舟」、所属虚拟会员空间「云栖会员空间」、虚拟企业「杭州云栖示例科技有限公司」。
 * 所有姓名、企业、编号、时间均为构造值，不对应任何真实个人或企业。
 */

import type { DeactivateRecord, PrecheckResult, ReasonOption } from '../utils/types';

export const MOCK_MEMBER = {
  member_id: 'MB-2026-0417',
  nickname: '林舟',
  org_name: '云栖会员空间',
  company_name: '杭州云栖示例科技有限公司',
  is_enterprise_admin: true,
};

export const NOTICE_CONSEQUENCES: { title: string; detail: string }[] = [
  { title: '无法再登录', detail: '注销完成后，本微信账号将无法登录会员空间平台小程序与工作台。' },
  { title: '报名记录匿名化', detail: '已提交的活动报名、课程报名记录会移除你的姓名与联系方式，仅保留人数统计。' },
  { title: '航海日志与点赞删除', detail: '你发布的航海日志、评论与点赞会被一并删除，其他会员将看不到这些内容。' },
  { title: '订阅消息停止', detail: '与账号相关的服务通知、活动提醒、审核结果订阅消息会全部停止发送。' },
  { title: '不可恢复', detail: '注销完成后账号与资料不可恢复，重新注册也不会找回历史数据与会员权益。' },
];

export const COOLING_OFF_DAYS = 15;

/**
 * 「注销进度」订阅消息模板 id 的 mock 值（虚构字符串，非真实模板）。
 * 真实 id 由「订阅消息」工单下发后用 configureSubscribeTmplIds 注入。
 */
export const MOCK_SUBSCRIBE_TMPL_ID = 'mock-deactivate-progress-tmpl';

/** 未滚到底时的提示：须知正文长度足够撑出滚动条 */
export const NOTICE_FOOTER =
  '以上后果由会员空间平台在注销流程中统一执行。若你仅希望暂停使用，可先在「设置 - 消息偏好」中关闭通知，不必注销账号。';

/** 三种状态视图的 mock 状态；页面通过 query 的 state 参数选择，入口 我的 → 设置 → 隐私与注销 默认 none */
export const MOCK_RECORDS: Record<string, DeactivateRecord> = {
  none: { status: 'none' },
  submitted: {
    status: 'submitted',
    application_id: 'DA-2026-0917',
    applied_at: '2026-12-07T09:12:00+08:00',
    cooling_off_days: 15,
    expected_complete_at: '2026-12-22T09:12:00+08:00',
  },
  processing: {
    status: 'processing',
    application_id: 'DA-2026-0836',
    applied_at: '2026-11-20T10:04:00+08:00',
    cooling_off_days: 15,
    expected_complete_at: '2026-12-05T10:04:00+08:00',
  },
  rejected: {
    status: 'rejected',
    application_id: 'DA-2026-0729',
    applied_at: '2026-11-02T14:26:00+08:00',
    cooling_off_days: 15,
    expected_complete_at: '2026-11-17T14:26:00+08:00',
    reviewed_at: '2026-11-06T11:40:00+08:00',
    reject_reason: '检测到该账号仍是「杭州云栖示例科技有限公司」的企业管理员，需先在工作台完成管理员移交后再提交注销。',
  },
};

/** 前置检查 mock：演示态默认返回三项阻断 + 两条提醒 */
export const MOCK_PRECHECK: PrecheckResult = {
  checked_at: '2026-12-07T09:12:00+08:00',
  pass: false,
  blockers: [
    {
      code: 'open_signups',
      title: '有未结束的活动报名',
      detail: '报名仍在进行中的活动需要先取消，否则退出后主办方无法联系到你。',
      count: 3,
      action_text: '去处理',
    },
    {
      code: 'open_consults',
      title: '有未关闭的咨询',
      detail: '与管家团队的咨询会话仍在进行，建议先结案再注销。',
      count: 1,
      action_text: '去处理',
    },
    {
      code: 'org_admin',
      title: '企业管理员身份未移交',
      detail: '你是企业的管理员，注销前需要把管理员权限移交给其他成员。',
      action_text: '转人工',
    },
  ],
  warnings: [
    {
      code: 'pending_orders',
      title: '有 1 笔服务订单待确认',
      detail: '订单将在 7 天后自动完成，不影响本次注销。',
    },
    {
      code: 'unread_notice',
      title: '有 2 条未读系统通知',
      detail: '注销后这些通知将无法查看，建议先阅读。',
    },
  ],
};

/** 前置检查全部处理完成后的 mock 结果（截图「即将可提交」态时用） */
export const MOCK_PRECHECK_CLEAR: PrecheckResult = {
  checked_at: '2026-12-07T09:20:00+08:00',
  pass: true,
  blockers: [],
  warnings: MOCK_PRECHECK.warnings,
};

export const MOCK_REASONS: ReasonOption[] = [
  { value: 'no_longer_use', label: '不再使用', hint: '已有其他替代方式' },
  { value: 'duplicate_account', label: '账号重复', hint: '同一手机号或微信存在多个账号' },
  { value: 'privacy_concern', label: '隐私顾虑', hint: '不希望继续保留个人资料' },
  { value: 'other', label: '其他', hint: '请在下方补充说明' },
];

/** 撤回后的 mock 返回：恢复为 none，页面回到三步流程入口 */
export const MOCK_WITHDRAWN: DeactivateRecord = { status: 'none' };
