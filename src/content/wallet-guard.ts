import type { WalletGuardDecision, WalletGuardEvent } from '../shared/types';

/**
 * MAIN-world script that wraps `window.midnight` wallet connector methods
 * (both v4.x UUID-keyed InitialAPI/ConnectedAPI and legacy v3.x mnLace).
 *
 * Security & compatibility design:
 * - Fails CLOSED (`allow = false`) if no response arrives within 60 seconds.
 * - Uses plain wrapper objects with bound methods (`fn.bind(target)`) instead of
 *   `Proxy`, so frozen wallet objects and ES private class fields work cleanly.
 * - Captures native `postMessage` / timer references at `document_start`.
 * - Note: Because this runs in the page's MAIN world, it is an extra warning layer;
 *   the wallet's own approval dialog remains the authoritative security boundary.
 */

const GUARDED_CONNECTED_METHODS: Record<string, string> = {
  balanceUnsealedTransaction: 'Balance Unsealed Transaction',
  balanceSealedTransaction: 'Balance Sealed Transaction',
  balanceAndProveTransaction: 'Balance & Prove Transaction',
  proveTransaction: 'Generate ZK Proof for Transaction',
  submitTransaction: 'Submit Signed Transaction to Midnight',
};

// Capture native functions at document_start before page scripts can tamper with them
const nativePostMessage = window.postMessage.bind(window);
const nativeSetTimeout = window.setTimeout.bind(window);
const nativeClearTimeout = window.clearTimeout.bind(window);

const wrappedMap = new WeakMap<object, object>();
const wrappedSet = new WeakSet<object>();
const pendingDecisions = new Map<string, (allow: boolean) => void>();

window.addEventListener('message', (ev) => {
  if (ev.source !== window) return;
  const data = ev.data as WalletGuardDecision | undefined;
  if (!data || data.type !== 'MIDNIGHT_WALLET_DECISION') return;
  const resolver = pendingDecisions.get(data.requestId);
  if (resolver) {
    pendingDecisions.delete(data.requestId);
    resolver(Boolean(data.allow));
  }
});

function requestUserApproval(
  walletName: string,
  method: string,
  summary: string,
  networkId?: string
): Promise<boolean> {
  return new Promise((resolve) => {
    const requestId = `mg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const timeout = nativeSetTimeout(() => {
      if (pendingDecisions.has(requestId)) {
        pendingDecisions.delete(requestId);
        // Notify isolated-world UI to close any stale modal, and fail CLOSED
        try {
          nativePostMessage({ type: 'MIDNIGHT_WALLET_TIMEOUT', requestId }, '*');
        } catch {
          // ignore
        }
        resolve(false);
      }
    }, 60_000);

    pendingDecisions.set(requestId, (allow) => {
      nativeClearTimeout(timeout);
      resolve(allow);
    });

    const payload: WalletGuardEvent = {
      type: 'MIDNIGHT_WALLET_REQUEST',
      requestId,
      method,
      walletName,
      networkId,
      summary,
    };

    try {
      nativePostMessage(payload, '*');
    } catch {
      nativeClearTimeout(timeout);
      pendingDecisions.delete(requestId);
      resolve(false);
    }
  });
}

function collectPropertyNames(obj: object): string[] {
  const names = new Set<string>();
  let curr: object | null = obj;
  while (curr && curr !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(curr)) {
      if (key !== 'constructor') names.add(key);
    }
    curr = Object.getPrototypeOf(curr) as object | null;
  }
  return Array.from(names);
}

function wrapConnectedApi<T extends Record<string, unknown>>(
  api: T,
  walletName: string,
  networkId?: string
): T {
  if (!api || typeof api !== 'object') return api;
  if (wrappedSet.has(api)) return api;
  const existing = wrappedMap.get(api);
  if (existing) return existing as T;

  const wrapper: Record<string, unknown> = {};

  for (const prop of collectPropertyNames(api)) {
    let value: unknown;
    try {
      value = api[prop];
    } catch {
      continue;
    }

    if (typeof value === 'function' && prop in GUARDED_CONNECTED_METHODS) {
      const summary = GUARDED_CONNECTED_METHODS[prop];
      const boundFn = value.bind(api) as (...args: unknown[]) => unknown;
      wrapper[prop] = async (...args: unknown[]) => {
        const allowed = await requestUserApproval(walletName, prop, summary, networkId);
        if (!allowed) {
          throw new Error(`Midnight Guard blocked "${summary}" on ${window.location.hostname}.`);
        }
        return boundFn(...args);
      };
    } else if (typeof value === 'function') {
      // Bind directly to `api` so ES private class fields & `this` references keep working
      wrapper[prop] = value.bind(api);
    } else {
      Object.defineProperty(wrapper, prop, {
        enumerable: true,
        configurable: true,
        get: () => api[prop],
      });
    }
  }

  wrappedMap.set(api, wrapper);
  wrappedSet.add(wrapper);
  return wrapper as T;
}

function wrapWalletProvider(provider: Record<string, unknown>, key: string): Record<string, unknown> {
  if (!provider || typeof provider !== 'object') return provider;
  if (wrappedSet.has(provider)) return provider;
  const existing = wrappedMap.get(provider);
  if (existing) return existing as Record<string, unknown>;

  let walletName = key === 'mnLace' ? 'Lace (Midnight)' : `Midnight Wallet (${key.slice(0, 8)})`;
  try {
    if (typeof provider.name === 'string' && provider.name.trim()) {
      walletName = provider.name;
    }
  } catch {
    // ignore getter error
  }

  const wrapper: Record<string, unknown> = {};

  for (const prop of collectPropertyNames(provider)) {
    let value: unknown;
    try {
      value = provider[prop];
    } catch {
      continue;
    }

    // v4.x: connect(networkId)
    if (prop === 'connect' && typeof value === 'function') {
      const boundConnect = value.bind(provider) as (...args: unknown[]) => Promise<unknown>;
      wrapper.connect = async (networkId?: string, ...rest: unknown[]) => {
        const net = typeof networkId === 'string' ? networkId : undefined;
        const allowed = await requestUserApproval(
          walletName,
          'connect',
          net ? `Connect Wallet (${net})` : 'Connect Wallet',
          net
        );
        if (!allowed) {
          throw new Error(`Midnight Guard blocked wallet connection on ${window.location.hostname}.`);
        }
        const connected = await boundConnect(networkId, ...rest);
        if (connected && typeof connected === 'object') {
          return wrapConnectedApi(connected as Record<string, unknown>, walletName, net);
        }
        return connected;
      };
      continue;
    }

    // Legacy v3.x: enable()
    if (prop === 'enable' && typeof value === 'function') {
      const boundEnable = value.bind(provider) as (...args: unknown[]) => Promise<unknown>;
      wrapper.enable = async (...args: unknown[]) => {
        const allowed = await requestUserApproval(walletName, 'enable', 'Connect Wallet (Legacy API)');
        if (!allowed) {
          throw new Error(`Midnight Guard blocked wallet connection on ${window.location.hostname}.`);
        }
        const connected = await boundEnable(...args);
        if (connected && typeof connected === 'object') {
          return wrapConnectedApi(connected as Record<string, unknown>, walletName);
        }
        return connected;
      };
      continue;
    }

    if (typeof value === 'function') {
      wrapper[prop] = value.bind(provider);
    } else {
      Object.defineProperty(wrapper, prop, {
        enumerable: true,
        configurable: true,
        get: () => provider[prop],
      });
    }
  }

  wrappedMap.set(provider, wrapper);
  wrappedSet.add(wrapper);
  return wrapper;
}

function wrapMidnightNamespace(ns: Record<string, unknown>): Record<string, unknown> {
  if (!ns || typeof ns !== 'object') return ns;
  if (wrappedSet.has(ns)) return ns;
  const existing = wrappedMap.get(ns);
  if (existing) return existing as Record<string, unknown>;

  // Create a fresh namespace object backed by wrapped providers so frozen namespaces work
  const wrappedNs: Record<string, unknown> = {};

  for (const key of Object.keys(ns)) {
    const val = ns[key];
    wrappedNs[key] =
      val && typeof val === 'object' ? wrapWalletProvider(val as Record<string, unknown>, key) : val;
  }

  const nsProxy = new Proxy(wrappedNs, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && !(prop in target) && prop in ns) {
        const raw = ns[prop];
        if (raw && typeof raw === 'object') {
          const w = wrapWalletProvider(raw as Record<string, unknown>, prop);
          target[prop] = w;
          return w;
        }
        return raw;
      }
      return Reflect.get(target, prop, receiver);
    },
    set(target, prop, value, receiver) {
      if (typeof prop === 'string' && value && typeof value === 'object') {
        const wrapped = wrapWalletProvider(value as Record<string, unknown>, prop);
        return Reflect.set(target, prop, wrapped, receiver);
      }
      return Reflect.set(target, prop, value, receiver);
    },
    ownKeys(target) {
      return Array.from(new Set([...Reflect.ownKeys(target), ...Reflect.ownKeys(ns)]));
    },
    getOwnPropertyDescriptor(target, prop) {
      if (prop in target) return Object.getOwnPropertyDescriptor(target, prop);
      if (typeof prop === 'string' && prop in ns) {
        const raw = ns[prop];
        if (raw && typeof raw === 'object') {
          target[prop] = wrapWalletProvider(raw as Record<string, unknown>, prop);
          return Object.getOwnPropertyDescriptor(target, prop);
        }
      }
      return Object.getOwnPropertyDescriptor(ns, prop);
    },
  });

  wrappedMap.set(ns, nsProxy);
  wrappedSet.add(nsProxy);
  return nsProxy;
}

function ensureNamespaceGuarded(): void {
  const win = window as unknown as Record<string, unknown>;
  const current = win.midnight;
  if (current && typeof current === 'object' && !wrappedSet.has(current)) {
    const wrapped = wrapMidnightNamespace(current as Record<string, unknown>);
    try {
      Object.defineProperty(win, 'midnight', {
        configurable: true,
        enumerable: true,
        get: () => wrapped,
        set(val: unknown) {
          if (val && typeof val === 'object') {
            const nextWrapped = wrapMidnightNamespace(val as Record<string, unknown>);
            Object.defineProperty(win, 'midnight', {
              configurable: true,
              enumerable: true,
              get: () => nextWrapped,
              set: () => {},
            });
          }
        },
      });
    } catch {
      try {
        win.midnight = wrapped;
      } catch {
        // Non-configurable & non-writable property on window
      }
    }
  }
}

function installGuard(): void {
  const win = window as unknown as Record<string, unknown>;

  if (win.midnight && typeof win.midnight === 'object') {
    ensureNamespaceGuarded();
  } else {
    let internalMidnight: Record<string, unknown> | undefined;
    try {
      Object.defineProperty(win, 'midnight', {
        configurable: true,
        enumerable: true,
        get() {
          return internalMidnight;
        },
        set(val: unknown) {
          if (val && typeof val === 'object') {
            internalMidnight = wrapMidnightNamespace(val as Record<string, unknown>);
          } else {
            internalMidnight = undefined;
          }
        },
      });
    } catch {
      // Fallback if window.midnight cannot be defined
    }
  }

  // Also catch wallets injected later via Object.defineProperty(window, 'midnight', ...)
  let checks = 0;
  const poll = () => {
    ensureNamespaceGuarded();
    checks += 1;
    if (checks < 25) {
      nativeSetTimeout(poll, 200);
    }
  };
  nativeSetTimeout(poll, 50);
}

installGuard();
