/* Bilibili Toy JS SDK 安全区（safeArea）与顶部刘海适配层
 * - 依据 toy-js-sdk-abilities.md：通过 window.toy.getContainerState() 与 onContainerChange() 获取 CSS px 单位的 safeArea
 * - 在 B站 App 内全屏展示时，自动撑开游戏顶部刘海（避开系统状态栏与右上/左上胶囊）及底部安全区
 * - 在 Web 端 / GitHub Pages / 本地 file:// 环境下自动静默降级为 0px，不影响原有布局
 */
(function (root) {
  'use strict';

  const lastSafeArea = { top: 0, right: 0, bottom: 0, left: 0 };
  let unsubChange = null;
  let resizeTimer = null;
  let initialized = false;

  function toInsetPx(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.ceil(n);
  }

  function applySafeArea(safeArea) {
    if (!safeArea || typeof safeArea !== 'object') return;
    const top = toInsetPx(safeArea.top);
    const right = toInsetPx(safeArea.right);
    const bottom = toInsetPx(safeArea.bottom);
    const left = toInsetPx(safeArea.left);

    lastSafeArea.top = top;
    lastSafeArea.right = right;
    lastSafeArea.bottom = bottom;
    lastSafeArea.left = left;

    const docEl = root.document && root.document.documentElement;
    if (docEl) {
      docEl.style.setProperty('--toy-safe-top', `${top}px`);
      docEl.style.setProperty('--toy-safe-right', `${right}px`);
      docEl.style.setProperty('--toy-safe-bottom', `${bottom}px`);
      docEl.style.setProperty('--toy-safe-left', `${left}px`);
    }

    const app = root.document && root.document.getElementById('app');
    if (app) {
      const hasAny = top > 0 || right > 0 || bottom > 0 || left > 0;
      app.classList.toggle('has-toy-safe-area', hasAny);
      app.classList.toggle('has-toy-notch', top > 0);
      app.classList.toggle('has-toy-safe-bottom', bottom > 0);
    }
  }

  function applyContainerState(state) {
    if (!state || typeof state !== 'object') return;
    if (state.safeArea) {
      applySafeArea(state.safeArea);
    }
  }

  async function safeIsSupport(toy, ability) {
    if (!toy || typeof toy.isSupport !== 'function') return false;
    try {
      return Boolean(await toy.isSupport(ability));
    } catch (_) {
      return false;
    }
  }

  async function fetchContainerState(toy) {
    if (!toy || typeof toy.getContainerState !== 'function') return;
    try {
      const state = await toy.getContainerState();
      applyContainerState(state);
    } catch (_) {
      // Web 端或旧版客户端不支持容器状态时静默降级
    }
  }

  async function init() {
    if (initialized) return;
    initialized = true;

    const toy = root.toy;
    if (!toy) return;

    const [supportChange, supportGet] = await Promise.all([
      safeIsSupport(toy, 'onContainerChange'),
      safeIsSupport(toy, 'getContainerState')
    ]);

    if (supportGet) {
      await fetchContainerState(toy);
    }

    if (supportChange && typeof toy.onContainerChange === 'function') {
      try {
        const off = toy.onContainerChange((nextState) => {
          applyContainerState(nextState);
        });
        if (typeof off === 'function') {
          unsubChange = off;
        }
      } catch (_) {
        // 忽略不支持环境的异常
      }
    }

    // 兜底监听尺寸与横竖屏变化，防止部分机型未及时推送变化
    if (supportGet) {
      const onViewportMaybeChanged = () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          fetchContainerState(toy);
        }, 120);
      };
      root.addEventListener('resize', onViewportMaybeChanged, { passive: true });
      root.addEventListener('orientationchange', onViewportMaybeChanged, { passive: true });
    }

    root.addEventListener('pagehide', () => {
      if (typeof unsubChange === 'function') {
        try { unsubChange(); } catch (_) {}
        unsubChange = null;
      }
    }, { once: true });
  }

  root.MG_TOY = {
    init,
    applySafeArea,
    getLastSafeArea: () => Object.assign({}, lastSafeArea)
  };
})(window);
