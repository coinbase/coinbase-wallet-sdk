import { standardErrors } from ':core/error/errors.js';
import { serializeError } from ':core/error/serialize.js';
import { createClients } from ':core/namespaces/eip155/client/index.js';
import { createActiveChain } from ':core/namespaces/eip155/eip1193/activeChain.js';
import {
  type Eip1193Context,
  handleEip1193Request,
  projectEip155ChainMetadata,
  projectEthAccounts,
} from ':core/namespaces/eip155/index.js';
import {
  ProviderEventEmitter,
  ProviderInterface,
  RequestArguments,
} from ':core/provider/interface.js';
import type { Session } from ':core/session/types.js';
import { logSessionCleared } from ':core/telemetry/events/session.js';
import type { WalletTransport } from ':core/transport/index.js';
import { hexStringFromNumber } from ':core/type/util.js';
import type { Store } from ':store/store.js';
import { checkErrorForInvalidRequestArgs } from ':util/provider.js';
import { withMeasurement } from '../withMeasurement.js';

type CoinbaseWalletProviderParams = {
  transport: WalletTransport;
  store: Store;
};

/** EIP-1193 shell. Validates args, then `handleEip1193Request` (createSession / invoke). */
export class CoinbaseWalletProvider extends ProviderEventEmitter implements ProviderInterface {
  private readonly context: Eip1193Context;
  private accounts: readonly string[];

  public readonly request: ProviderInterface['request'] = async (args) =>
    withMeasurement(
      { surface: 'eip1193_provider', method: args.method, transport: this.context.transport },
      (measuredTransport) => this.handleRequest(args, measuredTransport)
    );

  constructor({ transport, store }: CoinbaseWalletProviderParams) {
    super();
    const restoredSession = transport.readSession();
    this.accounts = restoredSession ? projectEthAccounts(restoredSession) : [];
    if (restoredSession) createClients(projectEip155ChainMetadata(restoredSession));

    const activeChain = createActiveChain({
      store: store.activeChain,
      onChange: (chainId) => this.emit('chainChanged', hexStringFromNumber(chainId)),
    });
    this.context = {
      transport,
      emit: this.emit.bind(this),
      chain: activeChain,
    };

    store.session.subscribe(this.handleSessionChange);
  }

  /** The shared session can change through this provider or another SDK interface. */
  private handleSessionChange = (session: Session | undefined): void => {
    if (session) createClients(projectEip155ChainMetadata(session));

    const accounts = session ? projectEthAccounts(session) : [];
    if (
      accounts.length === this.accounts.length &&
      accounts.every((address, index) => address === this.accounts[index])
    )
      return;

    this.accounts = accounts;
    this.emit('accountsChanged', [...accounts]);
    if (accounts.length > 0) return;

    this.emit(
      'disconnect',
      standardErrors.provider.disconnected('Shared wallet session disconnected')
    );
  };

  private handleRequest = async (
    args: RequestArguments,
    measuredTransport: WalletTransport
  ): Promise<unknown> => {
    try {
      checkErrorForInvalidRequestArgs(args);
      return await handleEip1193Request({ ...this.context, transport: measuredTransport }, args);
    } catch (error) {
      return Promise.reject(serializeError(error));
    }
  };

  async disconnect() {
    this.accounts = [];
    const saved = this.context.transport.readSession();
    await this.context.transport.cleanup();
    if (saved) logSessionCleared({ clearReason: 'user_disconnect' });
    this.emit('disconnect', standardErrors.provider.disconnected('User initiated disconnection'));
  }

  readonly isCoinbaseWallet = true;
}
