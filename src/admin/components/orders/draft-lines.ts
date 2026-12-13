/** A line being typed: the quantity is text so the box can be emptied. */
export interface DraftLine {
  key: string;
  itemId?: number;
  productId: string;
  size: string;
  color: string;
  quantity: string;
}

export const toEditLines = (lines: DraftLine[]) =>
  lines.map(({ key: _, quantity, ...line }) => ({ ...line, quantity: Number(quantity) }));
