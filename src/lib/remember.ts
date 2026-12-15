export const sameItems = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Guarda o último resultado: vários componentes pedem o mesmo cálculo a cada atualização da tela. */
export function remember<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  let last: { args: A; value: R } | null = null;
  return (...args) => {
    if (!last || !sameItems(last.args, args)) last = { args, value: fn(...args) };
    return last.value;
  };
}
