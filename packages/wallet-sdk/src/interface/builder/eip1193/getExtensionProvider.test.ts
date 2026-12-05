import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExtensionProvider } from './getExtensionProvider.js';

type TestWindow = {
  coinbaseWalletExtension?: unknown;
  ethereum?: unknown;
};

const testWindow = globalThis as TestWindow;
const metadata = { appName: 'Dapp', appLogoUrl: 'https://example.com/logo.png' };

describe('getExtensionProvider', () => {
  afterEach(() => {
    delete testWindow.coinbaseWalletExtension;
    delete testWindow.ethereum;
  });

  it('returns null when the extension is not installed', () => {
    expect(getExtensionProvider(metadata)).toBeNull();
  });

  it('returns the extension provider and tells it the app name and logo', () => {
    const setAppInfo = vi.fn();
    const extensionProvider = { request: vi.fn(), setAppInfo };
    testWindow.coinbaseWalletExtension = extensionProvider;

    expect(getExtensionProvider(metadata)).toBe(extensionProvider);
    expect(setAppInfo).toHaveBeenCalledOnce();
    expect(setAppInfo).toHaveBeenCalledWith('Dapp', 'https://example.com/logo.png');
  });

  it('returns an extension provider that cannot take app info', () => {
    const extensionProvider = { request: vi.fn() };
    testWindow.coinbaseWalletExtension = extensionProvider;

    expect(getExtensionProvider(metadata)).toBe(extensionProvider);
  });

  it('does not treat another provider on window.ethereum as the extension', () => {
    testWindow.ethereum = { request: vi.fn(), isCoinbaseWallet: true };

    expect(getExtensionProvider(metadata)).toBeNull();
  });
});
