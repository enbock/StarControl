import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import type LayoutClient from '../../../Core/Deck/LayoutClient.js';
import type { LayoutSaveOutcome } from '../../../Core/Deck/LayoutClient.js';
import { encodeLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type LayoutTransport from '../../../Core/Deck/LayoutTransport.js';

export default class LayoutSender implements LayoutClient {
  private readonly transport: LayoutTransport;

  constructor(transport: LayoutTransport) {
    this.transport = transport;
  }

  async saveLayout(slots: readonly SlotAssignment[]): Promise<LayoutSaveOutcome> {
    try {
      const saved = await this.transport.put(encodeLayoutDocument(slots));
      return saved ? 'saved' : 'failed';
    } catch {
      return 'failed';
    }
  }
}
