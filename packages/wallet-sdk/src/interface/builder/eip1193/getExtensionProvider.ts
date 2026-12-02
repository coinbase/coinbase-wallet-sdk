import type { AppMetadata, ProviderInterface } from ':core/provider/interface.js';

type ExtensionProvider = ProviderInterface & {
  setAppInfo?: (...args: unknown[]) => unknown;
};

type ExtensionWindow = {
  coinbaseWalletExtension?: ExtensionProvider;
};

/**
 * The Coinbase Wallet browser extension's provider, or null when the extension is not
 * installed. The extension is told the app's name and logo, as in SDK v4.
 *
 * The extension is not treated as a Coinbase Wallet host (`isCoinbaseWalletHost`): it does
 * not answer `wallet_connect`, which `sdk.connect()` sends to a host's provider.
 */
export function getExtensionProvider({
  appName,
  appLogoUrl,
}: AppMetadata): ExtensionProvider | null {
  const extension = (globalThis as ExtensionWindow).coinbaseWalletExtension;
  if (!extension) return null;

  extension.setAppInfo?.(appName, appLogoUrl);
  return extension;
}
