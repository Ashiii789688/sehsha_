/** YYYY-MM-DD as the person sees it, not as UTC (which is a day behind after midnight here). */
export const localDate = (date: Date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
