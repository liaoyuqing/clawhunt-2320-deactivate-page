import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CONSULTS_ROUTE,
  SERVICE_ROUTE,
  SIGNUPS_ROUTE,
  STEWARD_NOTICE,
  blockerAction,
  canEnterConfirm,
  normalizeRoute,
  precheckGateView,
  toBlockerViews,
  toPagePath,
} from '../miniprogram/utils/precheck';
import {
  MOCK_PRECHECK,
  MOCK_PRECHECK_CLEAR,
} from '../miniprogram/mock/deactivate-data';
import type { PrecheckBlocker } from '../miniprogram/utils/types';

const appPages: string[] = JSON.parse(
  readFileSync(new URL('../miniprogram/app.json', import.meta.url), 'utf8')
).pages;

function blocker(code: PrecheckBlocker['code']): PrecheckBlocker {
  return {
    code,
    title: '示例阻断项',
    detail: '示例说明',
    action_text: code === 'org_admin' ? '转人工' : '去处理',
  };
}

/**
 * AC2：存在 blockers 时无法进入第三步，且每个「去处理」的跳转路径正确。
 */
describe('AC2 前置检查阻断与「去处理」路径', () => {
  it('AC2-a 存在 blockers 时不能进入第三步', () => {
    const gate = precheckGateView({ loading: false, precheck: MOCK_PRECHECK, error: '' });
    expect(MOCK_PRECHECK.blockers.length).toBeGreaterThan(0);
    expect(gate.canNext).toBe(false);
    expect(gate.blockerCount).toBe(3);
    expect(gate.reason).toBe('还有 3 项需要处理');
    expect(canEnterConfirm({ loading: false, precheck: MOCK_PRECHECK, error: '' })).toBe(false);
  });

  it('AC2-b blockers 清零后才允许进入第三步', () => {
    const gate = precheckGateView({ loading: false, precheck: MOCK_PRECHECK_CLEAR, error: '' });
    expect(gate.canNext).toBe(true);
    expect(gate.blockerCount).toBe(0);
    expect(gate.warningCount).toBe(2);
    expect(gate.reason).toBe('条件已满足，仍有 2 条提醒');
  });

  it('AC2-c 加载中或检查失败时一律不放行', () => {
    expect(precheckGateView({ loading: true, precheck: null, error: '' }).canNext).toBe(false);
    expect(precheckGateView({ loading: false, precheck: null, error: '' }).canNext).toBe(false);
    const failed = precheckGateView({ loading: false, precheck: null, error: '网络超时' });
    expect(failed.canNext).toBe(false);
    expect(failed.reason).toBe('检查未完成：网络超时');
  });

  it('AC2-d 未结束报名 → /pages/me/signups/signups', () => {
    const action = blockerAction(blocker('open_signups'));
    expect(action.type).toBe('navigate');
    expect(action.url).toBe('/pages/me/signups/signups');
    expect(action.url).toBe(normalizeRoute(SIGNUPS_ROUTE));
    expect(action.label).toBe('去处理');
  });

  it('AC2-e 未关闭咨询 → /pages/me/consults/consults', () => {
    const action = blockerAction(blocker('open_consults'));
    expect(action.type).toBe('navigate');
    expect(action.url).toBe('/pages/me/consults/consults');
    expect(action.label).toBe('去处理');
  });

  it('AC2-f 企业管理员 → 转人工入口 /pages/me/service/service 并带移交说明', () => {
    const action = blockerAction(blocker('org_admin'));
    expect(action.type).toBe('contact');
    if (action.type === 'contact') {
      expect(action.channel).toBe('steward');
    }
    expect(action.url).toBe('/pages/me/service/service');
    expect(action.label).toBe('转人工');
    expect(STEWARD_NOTICE).toBe('请联系管家团队在工作台移交管理员');

    const views = toBlockerViews(MOCK_PRECHECK);
    const orgAdmin = views.find((v) => v.code === 'org_admin');
    expect(orgAdmin).toBeDefined();
    expect(orgAdmin?.notice).toBe(STEWARD_NOTICE);
    expect(orgAdmin?.route).toBe('/pages/me/service/service');
  });

  it('AC2-g 三个跳转目标都在 app.json 的 pages 里真实存在', () => {
    for (const route of [SIGNUPS_ROUTE, CONSULTS_ROUTE, SERVICE_ROUTE]) {
      expect(appPages).toContain(toPagePath(route));
    }
  });

  it('AC2-h 视图模型把待处理数量写进标题，warnings 全量保留', () => {
    const views = toBlockerViews(MOCK_PRECHECK);
    expect(views).toHaveLength(3);
    expect(views[0].title.startsWith('3 项待处理')).toBe(true);
    expect(views[1].title.startsWith('1 项待处理')).toBe(true);
    expect(MOCK_PRECHECK.warnings).toHaveLength(2);
  });
});
