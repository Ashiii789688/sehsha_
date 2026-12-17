// Limits against fake and mistaken orders. The browser and the server use these numbers.

/** Most pieces of one size and colour in an order. */
export const MAX_QUANTITY = 10;
/** Most pieces in one order. */
export const MAX_PIECES = 20;
/** Most of one item when the shop writes the order down itself. */
export const MAX_ADMIN_QUANTITY = 100;
/** Most orders from one phone that may be waiting to be confirmed. */
export const MAX_WAITING = 3;
/** Highest price of a product or a custom order, in rupees. */
export const MAX_PRICE = 1_000_000;
/** Highest delivery charge, in rupees. */
export const MAX_DELIVERY = 100_000;
