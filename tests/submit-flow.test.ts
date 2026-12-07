import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { submitDeactivate, precheckSubmit, type FlowDeps } from '../miniprogram/utils/deactivate-flow';
import type { DeactivateRequest } from '../miniprogram/utils/types';
import { expectedCompleteAt } from '../miniprogram/mock/api';
import { mockSubmitDeactivate } from '../miniprogram/mock/api';
import { configureSubscribeTmplIds, requestDeactivateSubscribe, wxLogin } from '../miniprogram/services/wx-sdk';
import { MOCK_SUBSCRIBE_TMPL_ID } from '../miniprogram/mock/deactivate-data';

const NOW = '2026-12-07T01:12:00.000Z';

function recordFrom(payload: DeactivateRequest) {
  return mockSubmitDeactivate(payload);
}

interface MockWxCalls {
  login: number;
  subscribe: number;
  subscribeIds: string[][];
}

function installMockWx(options: { code?: string; loginFail?: boolean; subscribeResult?: 'accept' | 'reject' } = {}): MockWxCalls {
  const calls: MockWxCalls = { login: 0, subscribe: 0, subscribeIds: [] };
  const wx = {
    login(opts: { success?: (res: { code: string }) => void; fail?: (err: unknown) => void }) {
      calls.login += 1;
      if (options.loginFail) {
        opts.fail?.({ errMsg: 'login:fail mock' });
        return;
      }
      opts.success?.({ code: options.code ?? '081Kq7Ga1xMockLoginCode' });
    },
    requestSubscribeMessage(opts: {
      tmplIds: string[];
      success?: (res: Record<string, string>) => void;
      fail?: (err: unknown) => void;
    }) {
      calls.subscribe += 1;
      calls.subscribeIds.push(opts.tmplIds.slice());
      const ids: Record<string, string> = {};
      for (const id of opts.tmplIds) ids[id] = options.subscribeResult ?? 'accept';
      opts.success?.(ids);
    },
  };
  vi.stubGlobal('wx', wx);
  return calls;
}

function deps(overrides: Partial<FlowDeps> = {}): FlowDeps {
  return {
    login: () => wxLogin(),
    subscribe: () => requestDeactivateSubscribe(),
    submit: (payload) => Promise.resolve(recordFrom(payload)),
    now: () => NOW,
    requestId: () => 'deact-test-0001',
    coolingOffDays: 15,
    version: '1.0.0',
    ...overrides,
  };
}

/**
 * AC4：提交请求体包含新获取的 wx.login code（单元测试 mock wx API），
 * 且点击提交时向「注销进度」订阅消息发起授权。
 */
describe('AC4 提交时获取新登录 code 并请求注销进度订阅', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    configureSubscribeTmplIds([MOCK_SUBSCRIBE_TMPL_ID]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    configureSubscribeTmplIds([]);
  });

  it('AC4-a 提交请求体带 wx.login 新 code、选中原因与订阅授权结果', async () => {
    const calls = installMockWx({ code: '081Kq7Ga1xNewLoginCode', subscribeResult: 'accept' });
    const sent: DeactivateRequest[] = [];

    const outcome = await submitDeactivate(
      deps({
        submit: (payload) => {
          sent.push(payload);
          return Promise.resolve(recordFrom(payload));
        },
      }),
      { phrase: '确认注销', reason: 'privacy_concern', reasonText: '' }
    );

    expect(outcome.kind).toBe('ok');
    expect(calls.login).toBe(1);
    expect(sent).toHaveLength(1);
    const payload = sent[0];
    expect(payload.login_code).toBe('081Kq7Ga1xNewLoginCode');
    expect(payload.reason).toBe('privacy_concern');
    expect(payload.confirm_phrase).toBe('确认注销');
    expect(payload.subscribe).toBe('accept');
    expect(payload.cooling_off_days).toBe(15);
    expect(payload.submitted_at).toBe(NOW);
    expect(payload.client.channel).toBe('wechat-miniprogram');
    if (outcome.kind === 'ok') {
      expect(outcome.loginCode).toBe('081Kq7Ga1xNewLoginCode');
      expect(outcome.subscribe).toBe('accept');
      expect(outcome.result.record.status).toBe('submitted');
      expect(outcome.result.record.expected_complete_at).toBe(expectedCompleteAt(NOW, 15));
    }
  });

  it('AC4-b 每次提交都现取 code，不复用上一次的 code', async () => {
    const calls = installMockWx({ code: 'codeFirstCall' });
    const codes: string[] = [];
    const makeDeps = () =>
      deps({
        submit: (payload) => {
          codes.push(payload.login_code);
          return Promise.resolve(recordFrom(payload));
        },
      });

    await submitDeactivate(makeDeps(), { phrase: '确认注销', reason: 'no_longer_use', reasonText: '' });
    installMockWx({ code: 'codeSecondCall' });
    await submitDeactivate(makeDeps(), { phrase: '确认注销', reason: 'no_longer_use', reasonText: '' });

    expect(calls.login).toBe(1);
    expect(codes).toEqual(['codeFirstCall', 'codeSecondCall']);
  });

  it('AC4-c 点击提交会调用订阅消息授权，请求体记录授权结果', async () => {
    const calls = installMockWx({ subscribeResult: 'accept' });
    const outcome = await submitDeactivate(deps(), {
      phrase: '确认注销',
      reason: 'duplicate_account',
      reasonText: '',
    });
    expect(outcome.kind).toBe('ok');
    expect(calls.subscribe).toBe(1);
    expect(calls.subscribeIds[0]).toEqual([MOCK_SUBSCRIBE_TMPL_ID]);
    if (outcome.kind === 'ok') {
      expect(outcome.subscribe).toBe('accept');
      expect(outcome.result.request.subscribe).toBe('accept');
    }
  });

  it('AC4-c2 模板未配置时授权调用点返回 skipped，提交照常完成', async () => {
    configureSubscribeTmplIds([]);
    installMockWx();
    const outcome = await submitDeactivate(deps(), {
      phrase: '确认注销',
      reason: 'duplicate_account',
      reasonText: '',
    });
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') {
      expect(outcome.subscribe).toBe('skipped');
    }
  });

  it('AC4-d wx.login 失败时不发提交请求，也不吞掉订阅授权异常', async () => {
    const calls = installMockWx({ loginFail: true });
    const submitted: DeactivateRequest[] = [];
    const outcome = await submitDeactivate(
      deps({
        submit: (payload) => {
          submitted.push(payload);
          return Promise.resolve(recordFrom(payload));
        },
      }),
      { phrase: '确认注销', reason: 'no_longer_use', reasonText: '' }
    );
    expect(outcome.kind).toBe('login_failed');
    if (outcome.kind === 'login_failed') {
      expect(outcome.message).toContain('登录');
    }
    expect(submitted).toHaveLength(0);
    expect(calls.subscribe).toBe(1);
  });

  it('AC4-e 短语不匹配或未选原因时不取 code、不发请求', async () => {
    const calls = installMockWx();
    const submitted: DeactivateRequest[] = [];
    const makeDeps = () =>
      deps({
        submit: (payload) => {
          submitted.push(payload);
          return Promise.resolve(recordFrom(payload));
        },
      });

    const wrongPhrase = await submitDeactivate(makeDeps(), { phrase: '确认注销帐号', reason: 'no_longer_use', reasonText: '' });
    expect(wrongPhrase.kind).toBe('blocked');
    const noReason = await submitDeactivate(makeDeps(), { phrase: '确认注销', reason: null, reasonText: '' });
    expect(noReason.kind).toBe('blocked');

    expect(calls.login).toBe(0);
    expect(submitted).toHaveLength(0);
    expect(precheckSubmit({ phrase: '确认注销', reason: null, reasonText: '' })?.kind).toBe('blocked');
  });

  it('AC4-f 订阅授权异常按 error 记录，提交仍继续', async () => {
    installMockWx();
    const outcome = await submitDeactivate(
      deps({ subscribe: () => Promise.reject(new Error('subscribe down')) }),
      { phrase: '确认注销', reason: 'other', reasonText: '账号交由同事使用' }
    );
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') {
      expect(outcome.subscribe).toBe('error');
      expect(outcome.result.request.reason_text).toBe('账号交由同事使用');
    }
  });
});

describe('mock 服务端契约', () => {
  it('mockSubmitDeactivate 拒绝缺失 code 与不匹配短语', () => {
    const base: DeactivateRequest = {
      client_request_id: 'deact-test',
      reason: 'no_longer_use',
      reason_text: '',
      confirm_phrase: '确认注销',
      login_code: 'code-ok',
      subscribe: 'accept',
      cooling_off_days: 15,
      submitted_at: NOW,
      client: { channel: 'wechat-miniprogram', version: '1.0.0' },
    };
    expect(() => mockSubmitDeactivate({ ...base, login_code: '' })).toThrow(/登录凭证/);
    expect(() => mockSubmitDeactivate({ ...base, confirm_phrase: '确认' })).toThrow(/确认短语/);
    expect(mockSubmitDeactivate(base).record.expected_complete_at).toBe(expectedCompleteAt(NOW, 15));
  });
});
