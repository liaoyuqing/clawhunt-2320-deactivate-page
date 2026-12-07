import type { DeactivateRecord, DeactivateReason, PrecheckResult } from '../../../utils/types';
import { canProceedNotice, noticeGateView, reachedBottom, type ScrollMetrics } from '../../../utils/notice-gate';
import {
  blockerAction,
  canEnterConfirm,
  precheckGateView,
  toBlockerViews,
  type BlockerViewModel,
  type PrecheckGateView,
} from '../../../utils/precheck';
import { confirmGateView, createClientRequestId, reasonReady } from '../../../utils/confirm-gate';
import {
  STEPS,
  runWithdraw,
  stepIndex,
  submitDeactivate,
  type StepKey,
  type SubmitOutcome,
} from '../../../utils/deactivate-flow';
import { toStatusView, WITHDRAW_CONFIRM, type StatusView } from '../../../utils/status-view';
import {
  NOTICE_READY_HINT,
  NOTICE_UNREAD_HINT,
} from '../../../utils/notice-gate';
import {
  COOLING_OFF_DAYS as MOCK_COOLING,
  MOCK_MEMBER,
  MOCK_REASONS,
  NOTICE_CONSEQUENCES,
  NOTICE_FOOTER,
} from '../../../mock/deactivate-data';
import {
  fetchDeactivateRecord,
  fetchPrecheck,
  getLastSubmitRequest,
  submitDeactivate as submitDeactivateApi,
  withdrawDeactivate,
} from '../../../services/deactivate-api';
import { requestDeactivateSubscribe, wxLogin } from '../../../services/wx-sdk';

const NOTICE_TEXTS = {
  detail:
    '注销生效后，你将无法使用本微信账号登录会员空间平台小程序与工作台，已绑定企业、报名、咨询会话与会员权益都会随账号一并关闭。若你在其他地方仍保留会员身份，请先用同一手机号完成账号合并，避免资料重复。',
  cooling:
    '提交申请后进入 15 天冷静期。冷静期内账号仍可正常使用，你可随时在「隐私与注销」页面查看剩余天数并撤回申请。冷静期结束的次日开始清除资料，清除约需 1 个工作日。',
  data:
    '报名记录会移除姓名与联系方式后保留统计口径；航海日志、评论与点赞会被删除；与管家团队的咨询记录按合规要求保留法定期限后销毁。企业侧的管理员身份需要先在工作台完成移交，否则无法注销。',
  withdraw:
    '冷静期内撤回后，本次注销申请作废，账号与权益原样恢复，历史记录不受影响。撤回不限制次数，但每次重新提交都会重新计算 15 天冷静期。',
};

const SUBSCRIBE_LABEL: Record<string, string> = {
  none: '未请求',
  accept: '已同意接收注销进度',
  reject: '已拒绝，可在设置中重新开启',
  skipped: '模板未配置，本次跳过',
  error: '授权失败，可稍后重试',
};

Page({
  data: {
    loading: true,
    mode: 'form' as 'form' | 'status',
    step: 'notice' as StepKey,
    stepIndex: 1,
    member: MOCK_MEMBER,
    coolingDays: MOCK_COOLING,
    consequences: NOTICE_CONSEQUENCES,
    noticeFooter: NOTICE_FOOTER,
    noticeTexts: NOTICE_TEXTS,
    noticeRead: false,
    noticeHint: NOTICE_UNREAD_HINT,
    noticeMetrics: { scrollTop: 0, scrollHeight: 0, viewportHeight: 0 } as ScrollMetrics,
    precheckLoading: false,
    precheckError: '',
    precheck: null as PrecheckResult | null,
    blockerViews: [] as BlockerViewModel[],
    warningViews: [] as { code: string; title: string; detail: string }[],
    checkedAt: '',
    canEnterConfirm: false,
    precheckReason: '',
    reasons: MOCK_REASONS,
    reason: '' as DeactivateReason | '',
    reasonText: '',
    phrase: '',
    phraseError: '',
    confirmHint: '',
    canSubmit: false,
    submitting: false,
    subscribeState: 'none',
    subscribeLabel: SUBSCRIBE_LABEL.none,
    statusView: {} as StatusView,
    record: null as DeactivateRecord | null,
  },

  /** 页面级缓存：须知正文的可视区高度由 scroll-view 尺寸决定 */
  noticeViewport: 360,

  onLoad(options: Record<string, string | undefined>) {
    const state = options.state || 'none';
    const initialStep = (options.step as StepKey) || 'notice';
    this.setData({
      step: initialStep,
      stepIndex: stepIndex(initialStep),
      noticeMetrics: { scrollTop: 0, scrollHeight: 0, viewportHeight: this.noticeViewport },
    });
    this.loadRecord(state);
  },

  onReady() {
    this.measureNotice();
  },

  /** 量一次须知滚动区高度，供底部判定使用（页面持有 scroll-view，能直接测到） */
  measureNotice() {
    wx.createSelectorQuery()
      .select('#notice-scroll')
      .boundingClientRect((rect) => {
        const height = rect && typeof rect.height === 'number' ? rect.height : 0;
        if (height > 0) {
          this.noticeViewport = height;
          this.setData({ noticeMetrics: { ...this.data.noticeMetrics, viewportHeight: height } });
        }
      })
      .exec();
  },

  loadRecord(state: string) {
    this.setData({ loading: true });
    fetchDeactivateRecord(state)
      .then((record) => {
        const statusView = toStatusView({ record, now: new Date().toISOString() });
        this.setData({
          loading: false,
          record,
          statusView,
          mode: statusView.mode,
          step: statusView.mode === 'form' ? this.data.step : this.data.step,
        });
        if (statusView.mode === 'form' && this.data.step === 'precheck') {
          this.loadPrecheck();
        }
      })
      .catch(() => {
        this.setData({ loading: false, mode: 'form' });
        wx.showToast({ title: '注销状态加载失败，请重试', icon: 'none' });
      });
  },

  loadPrecheck() {
    this.setData({ precheckLoading: true, precheckError: '' });
    fetchPrecheck()
      .then((precheck) => {
        const gate = this.applyPrecheck(precheck, '');
        this.setData({
          precheck,
          precheckLoading: false,
          blockerViews: toBlockerViews(precheck),
          warningViews: precheck.warnings.slice(),
          checkedAt: precheck.checked_at,
          canEnterConfirm: gate.canNext,
          precheckReason: gate.reason,
        });
      })
      .catch((error: Error) => {
        const gate = this.applyPrecheck(null, error.message || '检查失败');
        this.setData({
          precheckLoading: false,
          precheckError: error.message || '检查失败',
          blockerViews: [],
          warningViews: [],
          canEnterConfirm: gate.canNext,
          precheckReason: gate.reason,
        });
      });
  },

  applyPrecheck(precheck: PrecheckResult | null, error: string): PrecheckGateView {
    return precheckGateView({ loading: false, precheck, error });
  },

  /** scroll-view 上抛的滚动尺寸，补上本页实测的可视区高度后判定是否读到底 */
  onNoticeScroll(event: WechatMiniprogram.CustomEvent) {
    const detail = (event.detail || {}) as Partial<ScrollMetrics>;
    const viewportHeight = Number(detail.viewportHeight || this.noticeViewport);
    const noticeMetrics: ScrollMetrics = {
      scrollTop: Number(detail.scrollTop || 0),
      scrollHeight: Number(detail.scrollHeight || 0),
      viewportHeight,
    };
    if (!(noticeMetrics.scrollHeight > 0)) {
      // 原生 scroll 事件不携带内容总高，补一次滚动区高度测量再判定
      wx.createSelectorQuery()
        .select('#notice-scroll')
        .scrollOffset((res) => {
          const scrollHeight = res && typeof res.scrollHeight === 'number' ? res.scrollHeight : 0;
          const merged = { ...noticeMetrics, scrollHeight };
          this.applyNoticeMetrics(merged);
        })
        .exec();
      return;
    }
    this.applyNoticeMetrics(noticeMetrics);
  },

  applyNoticeMetrics(noticeMetrics: ScrollMetrics) {
    const noticeRead = this.data.noticeRead || reachedBottom(noticeMetrics);
    const view = noticeGateView({ reachedBottom: noticeRead });
    this.setData({ noticeMetrics, noticeRead, noticeHint: view.hint });
  },

  /** scroll-view 原生触底：作为滚动尺寸判定之外的兜底信号 */
  onNoticeLower() {
    const noticeRead = true;
    const view = noticeGateView({ reachedBottom: noticeRead });
    this.setData({ noticeRead, noticeHint: view.hint });
  },

  onNoticeNext() {
    if (!canProceedNotice({ reachedBottom: this.data.noticeRead })) {
      this.setData({ noticeHint: noticeGateView({ reachedBottom: false }).hint });
      wx.showToast({ title: NOTICE_UNREAD_HINT, icon: 'none' });
      return;
    }
    this.setData({ step: 'precheck', stepIndex: stepIndex('precheck'), noticeHint: NOTICE_READY_HINT });
    this.loadPrecheck();
  },

  onPrecheckBack() {
    this.setData({ step: 'notice', stepIndex: stepIndex('notice') });
  },

  onPrecheckNext() {
    if (!canEnterConfirm({ loading: this.data.precheckLoading, precheck: this.data.precheck, error: this.data.precheckError })) {
      wx.showToast({ title: this.data.precheckReason || '还有阻断项未处理', icon: 'none' });
      return;
    }
    this.setData({ step: 'confirm', stepIndex: stepIndex('confirm') });
  },

  /** AC2：每个「去处理」都按 blockerAction() 给出的目标路由跳转 */
  onBlockerHandle(event: WechatMiniprogram.CustomEvent) {
    const code = String((event.detail as { code?: string }).code || '');
    const blocker = this.data.precheck ? this.data.precheck.blockers.find((item) => item.code === code) : null;
    if (!blocker) return;
    const action = blockerAction(blocker);
    if (action.type === 'contact') {
      wx.showModal({
        title: '移交企业管理员',
        content: '请联系管家团队在工作台移交管理员，移交完成后返回本页重新检查。',
        confirmText: '转人工',
        cancelText: '稍后处理',
        success: (res) => {
          if (res.confirm) wx.navigateTo({ url: action.url });
        },
      });
      return;
    }
    wx.navigateTo({ url: action.url });
  },

  onConfirmBack() {
    this.setData({ step: 'precheck', stepIndex: stepIndex('precheck') });
  },

  onReasonChange(event: WechatMiniprogram.CustomEvent) {
    this.setData({ reason: String((event.detail as { value?: string }).value || '') as DeactivateReason });
    this.refreshConfirmGate();
  },

  onReasonTextChange(event: WechatMiniprogram.CustomEvent) {
    this.setData({ reasonText: String((event.detail as { value?: string }).value || '') });
    this.refreshConfirmGate();
  },

  onPhraseChange(event: WechatMiniprogram.CustomEvent) {
    this.setData({ phrase: String((event.detail as { value?: string }).value || '') });
    this.refreshConfirmGate();
  },

  refreshConfirmGate() {
    const gate = confirmGateView({
      phrase: this.data.phrase,
      reason: this.data.reason || null,
      reasonText: this.data.reasonText,
      submitting: this.data.submitting,
    });
    this.setData({
      canSubmit: gate.canSubmit,
      phraseError: gate.phraseError,
      confirmHint: gate.hint,
    });
  },

  async onSubmit() {
    if (this.data.submitting) return;
    const gate = confirmGateView({
      phrase: this.data.phrase,
      reason: this.data.reason || null,
      reasonText: this.data.reasonText,
      submitting: false,
    });
    if (!gate.canSubmit || !this.data.reason || !reasonReady({ reason: this.data.reason, reasonText: this.data.reasonText })) {
      wx.showToast({ title: gate.hint || '请先完成确认', icon: 'none' });
      this.refreshConfirmGate();
      return;
    }
    this.setData({ submitting: true, confirmHint: '正在获取登录凭证并提交…' });
    const outcome = await submitDeactivate(
      {
        login: () => wxLogin(),
        subscribe: () => requestDeactivateSubscribe(),
        submit: (payload) => submitDeactivateApi(payload),
        now: () => new Date().toISOString(),
        requestId: () => createClientRequestId(),
        coolingOffDays: this.data.coolingDays,
        version: '1.0.0',
      },
      { phrase: this.data.phrase, reason: this.data.reason as DeactivateReason, reasonText: this.data.reasonText }
    );
    this.applySubmitOutcome(outcome);
  },

  applySubmitOutcome(outcome: SubmitOutcome) {
    if (outcome.kind === 'ok') {
      const statusView = toStatusView({ record: outcome.result.record, now: new Date().toISOString() });
      this.setData({
        submitting: false,
        mode: 'status',
        record: outcome.result.record,
        statusView,
        subscribeState: outcome.subscribe,
        subscribeLabel: SUBSCRIBE_LABEL[outcome.subscribe] || SUBSCRIBE_LABEL.none,
        phrase: '',
        reason: '',
        reasonText: '',
        canSubmit: false,
      });
      const sent = getLastSubmitRequest();
      // 取证：把真正发出的请求体与授权结果留在页面 data，截图与日志可回读
      this.setData({
        lastRequest: sent
          ? {
              login_code_present: Boolean(sent.login_code),
              login_code_length: sent.login_code.length,
              reason: sent.reason,
              subscribe: sent.subscribe,
              client_request_id: sent.client_request_id,
              submitted_at: sent.submitted_at,
            }
          : null,
      } as Record<string, unknown>);
      wx.showToast({ title: '注销申请已提交', icon: 'success' });
      return;
    }

    this.setData({ submitting: false });
    if (outcome.kind === 'blocked') {
      this.setData({ phraseError: outcome.field === 'phrase' ? outcome.message : this.data.phraseError });
      wx.showToast({ title: outcome.message, icon: 'none' });
      return;
    }
    this.setData({ confirmHint: outcome.message });
    wx.showToast({ title: outcome.message, icon: 'none' });
  },

  /** 撤回：二次确认与撤回接口都交给 runWithdraw 编排，页面只按返回值提示 */
  onWithdraw() {
    const applicationId = (this.data.record && this.data.record.application_id) || '';
    runWithdraw(
      {
        confirm: () =>
          new Promise<boolean>((resolve) => {
            wx.showModal({
              title: WITHDRAW_CONFIRM.title,
              content: WITHDRAW_CONFIRM.content,
              confirmText: WITHDRAW_CONFIRM.confirmText,
              cancelText: WITHDRAW_CONFIRM.cancelText,
              confirmColor: '#d54941',
              success: (res) => resolve(Boolean(res.confirm)),
              fail: () => resolve(false),
            });
          }),
        withdraw: withdrawDeactivate,
      },
      applicationId,
    ).then((outcome) => {
      // 取证：留存本次撤回的编排结果，截图与日志可回读
      this.setData({ lastWithdraw: { outcome, application_id: applicationId } } as Record<string, unknown>);
      if (outcome === 'cancelled') {
        wx.showToast({ title: '已取消撤回', icon: 'none' });
        return;
      }
      if (outcome === 'failed') {
        wx.showToast({ title: '撤回失败，请重试', icon: 'none' });
        return;
      }
      const record = { status: 'none' as const };
      const statusView = toStatusView({ record, now: new Date().toISOString() });
      this.setData({
        mode: statusView.mode,
        record,
        statusView,
        step: 'notice',
        stepIndex: 1,
        noticeRead: false,
        noticeHint: NOTICE_UNREAD_HINT,
        phrase: '',
        canSubmit: false,
      });
      wx.showToast({ title: '已撤回注销申请', icon: 'success' });
    });
  },

  onReapply() {
    this.setData({
      mode: 'form',
      step: 'notice',
      stepIndex: 1,
      noticeRead: false,
      noticeHint: NOTICE_UNREAD_HINT,
      phrase: '',
      reason: '',
      reasonText: '',
      canSubmit: false,
    });
  },

  onContactService() {
    wx.navigateTo({ url: '/pages/me/service/service' });
  },

  noop() {
    // 占位：阻止父级点击穿透
  },
});

/** 三步流程的步骤标题，供页面标题或日志对齐使用 */
export const STEP_TITLES = STEPS.map((s) => s.index + '. ' + s.title);
