export default class DeckLayout {
  static readonly columns = 5;
  static readonly rows = 3;
  static readonly slotCount = DeckLayout.columns * DeckLayout.rows;

  static isSlotIndex(index: number): boolean {
    return Number.isInteger(index) && index >= 0 && index < DeckLayout.slotCount;
  }
}
