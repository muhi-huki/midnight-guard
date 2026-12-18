import type { WalletGuardDecision, WalletGuardEvent } from '../shared/types';

/**
 * MAIN-world script that wraps `window.midnight` wallet connector methods
 * (both v4.x UUID-keyed InitialAPI/ConnectedAPI and legacy v3.x mnLace).
 *
 * When a sensitive wallet action is invoked on an unverified or suspicious domain,
 * it asks the isolated-world guard-banner script for user confirmation before
 * forwarding the call to the underlying wallet.
 */

const GUARDED_CONNECTED_METHODS: Record<string, string> = {
  balanceUnsealedTransaction: 'Balance Unsealed Transaction',
  balanceSealedTransaction: 'Balance Sealed Transaction',
  balanceAndProveTransaction: 'Balance & Prove Transaction',
  proveTransaction: 'Generate ZK Proof for Transaction',
  submitTransaction: 'Submit Signed Transaction to Midnight',
};

const wrappedObjects = new WeakSet<object>();
const pendingDecisions = new Map<string, (allow: boolean) => void>();

window.addEventListener('message', (ev) => {
  if (ev.source !== window) return;
  const data = ev.data as WalletGuardDecision | undefined;
  if (!data || data.type !== 'MIDNIGHT_WALLET_DECISION') return;
  const resolver = pendingDecisions.get(data.requestId);
  if (resolver) {
    pendingDecisions.delete(data.requestId);
    resolver(data.allow);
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
    const timeout = window.setTimeout(() => {
      if (pendingDecisions.has(requestId)) {
        pendingDecisions.delete(requestId);
        // Fail open only if isolated script did not respond within 60s
        resolve(true);
      }
    }, 60_000);

    pendingDecisions.set(requestId, (allow) => {
      window.clearTimeout(timeout);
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
    window.postMessage(payload, '*');
  });
}

function wrapConnectedApi<T extends Record<string, unknown>>(
  api: T,
  walletName: string,
  networkId?: string
): T {
  if (!api || typeof api !== 'object' || wrappedObjects.has(api)) return api;

  const proxied = new Proxy(api, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop === 'string' && typeof value === 'function' && prop in GUARDED_CONNECTED_METHODS) {
        const summary = GUARDED_CONNECTED_METHODS[prop];
        return async (...args: unknown[]) => {
          const allowed = await requestUserApproval(walletName, prop, summary, networkId);
          if (!allowed) {
            throw new Error(`Midnight Guard blocked "${summary}" on ${window.location.hostname}.`);
          }
          return value.apply(target, args);
        };
      }
      return value;
    },
  });

  wrappedObjects.add(api);
  wrappedObjects.add(proxied);
  return proxied;
}

function wrapWalletProvider(provider: Record<string, unknown>, key: string): Record<string, unknown> {
  if (!provider || typeof provider !== 'object' || wrappedObjects.has(provider)) {
    return provider;
  }

  const walletName =
    typeof provider.name === 'string' && provider.name.trim()
      ? provider.name
      : key === 'mnLace'
      ? 'Lace (Midnight)'
      : `Midnight Wallet (${key.slice(0, 8)})`;

  const proxied = new Proxy(provider, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);

      // v4.x: connect(networkId)
      if (prop === 'connect' && typeof value === 'function') {
        return async (networkId?: string, ...rest: unknown[]) => {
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
          const connected = await value.apply(target, [networkId, ...rest]);
          if (connected && typeof connected === 'object') {
            return wrapConnectedApi(connected as Record<string, unknown>, walletName, net);
          }
          return connected;
        };
      }

      // Legacy v3.x: enable()
      if (prop === 'enable' && typeof value === 'function') {
        return async (...args: unknown[]) => {
          const allowed = await requestUserApproval(walletName, 'enable', 'Connect Wallet (Legacy API)');
          if (!allowed) {
            throw new Error(`Midnight Guard blocked wallet connection on ${window.location.hostname}.`);
          }
          const connected = await value.apply(target, args);
          if (connected && typeof connected === 'object') {
            return wrapConnectedApi(connected as Record<string, unknown>, walletName);
          }
          return connected;
        };
      }

      return value;
    },
  });

  wrappedObjects.add(provider);
  wrappedObjects.add(proxied);
  return proxied;
}

function wrapMidnightNamespace(ns: Record<string, unknown>): Record<string, unknown> {
  if (!ns || typeof ns !== 'object' || wrappedObjects.has(ns)) return ns;

  for (const key of Object.keys(ns)) {
    const val = ns[key];
    if (val && typeof val === 'object') {
      try {
        ns[key] = wrapWalletProvider(val as Record<string, unknown>, key);
      } catch {
        // Non-writable property — handled via Proxy get trap below
      }
    }
  }

  const proxied = new Proxy(ns, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (typeof prop === 'string' && val && typeof val === 'object') {
        return wrapWalletProvider(val as Record<string, unknown>, prop);
      }
      return val;
    },
    set(target, prop, value, receiver) {
      if (typeof prop === 'string' && value && typeof value === 'object') {
        const wrapped = wrapWalletProvider(value as Record<string, unknown>, prop);
        return Reflect.set(target, prop, wrapped, receiver);
      }
      return Reflect.set(target, prop, value, receiver);
    },
  });

  wrappedObjects.add(ns);
  wrappedObjects.add(proxied);
  return proxied;
}

function installGuard(): void {
  const win = window as unknown as Record<string, unknown>;

  if (win.midnight && typeof win.midnight === 'object') {
    try {
      win.midnight = wrapMidnightNamespace(win.midnight as Record<string, unknown>);
    } catch {
      // Property might be non-configurable; fall through
    }
    return;
  }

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

installGuard();
