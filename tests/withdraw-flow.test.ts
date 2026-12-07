/**
 * AC5 撤回交互：二次确认与撤回接口的编排（runWithdraw）。
 * 只跑纯逻辑，confirm 与 withdraw 全部注入 mock，不触达 wx API。
 */
import { describe, expect, it } from 'vitest';
import { runWithdraw } from '../miniprogram/utils/deactivate-flow';
import { MOCK_WITHDRAWN } from '../miniprogram/mock/deactivate-data';
import type { WithdrawResult } from '../miniprogram/utils/types';

const APPLICATION_ID = 'DA-2026-0917';

function makeDeps(confirmed: boolean, impl?: (id: string) => Promise<WithdrawResult>) {
  const calls: string[] = [];
  const deps = {
    confirm: () => Promise.resolve(confirmed),
    withdraw: (id: string) => {
      calls.push(id);
      return impl ? impl(id) : Promise.resolve<WithdrawResult>({ ok: true, record: MOCK_WITHDRAWN });
    },
  };
  return { deps, calls };
}

describe('AC5 撤回交互编排', () => {
  it('AC5-w1 取消二次确认不调用撤回接口', async () => {
    const { deps, calls } = makeDeps(false);
    const outcome = await runWithdraw(deps, APPLICATION_ID);
    expect(outcome).toBe('cancelled');
    expect(calls).toHaveLength(0);
  });

  it('AC5-w2 确认后按申请单号调一次撤回接口', async () => {
    const { deps, calls } = makeDeps(true);
    const outcome = await runWithdraw(deps, APPLICATION_ID);
    expect(outcome).toBe('ok');
    expect(calls).toEqual([APPLICATION_ID]);
  });

  it('AC5-w3 撤回接口异常归约为 failed 不抛', async () => {
    const { deps, calls } = makeDeps(true, () => Promise.reject(new Error('网络不可用')));
    await expect(runWithdraw(deps, APPLICATION_ID)).resolves.toBe('failed');
    expect(calls).toEqual([APPLICATION_ID]);
  });

  it('AC5-w4 二次确认自身异常时按取消处理，不调撤回接口', async () => {
    const calls: string[] = [];
    const outcome = await runWithdraw(
      {
        confirm: () => Promise.reject(new Error('弹窗不可用')),
        withdraw: (id: string) => {
          calls.push(id);
          return Promise.resolve<WithdrawResult>({ ok: true, record: MOCK_WITHDRAWN });
        },
      },
      APPLICATION_ID,
    );
    expect(outcome).toBe('cancelled');
    expect(calls).toHaveLength(0);
  });
});
