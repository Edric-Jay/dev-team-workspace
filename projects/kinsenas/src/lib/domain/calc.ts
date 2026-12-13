/**
 * Simple arithmetic typed into an amount: "120+45.50", "1,200 / 3", "(80+20)*2". Numbers, + - * / (also × ÷ x),
 * parentheses and spaces only; never eval. Returns null for anything else, a division by zero, or a result that
 * isn't finite.
 */
export const OPERATOR = /[+*/×÷xX]|(?<=[\d)\s])-/;

export function hasOperator(text: string): boolean {
  return OPERATOR.test(text.trim().replace(/^-/, ""));
}

export function evaluateAmount(text: string): number | null {
  const source = text.replace(/,/g, "").replace(/[×xX]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (source === "" || !/^[\d.+\-*/()]+$/.test(source)) return null;
  let index = 0;
  const peek = () => source[index];

  function number(): number | null {
    const match = /^\d*\.?\d+|^\d+\./.exec(source.slice(index));
    if (!match) return null;
    index += match[0].length;
    return Number(match[0]);
  }
  function factor(): number | null {
    if (peek() === "-") {
      index++;
      const value = factor();
      return value === null ? null : -value;
    }
    if (peek() === "(") {
      index++;
      const value = sum();
      if (value === null || peek() !== ")") return null;
      index++;
      return value;
    }
    return number();
  }
  function product(): number | null {
    let value = factor();
    while (value !== null && (peek() === "*" || peek() === "/")) {
      const op = source[index++];
      const right = factor();
      if (right === null || (op === "/" && right === 0)) return null;
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function sum(): number | null {
    let value = product();
    while (value !== null && (peek() === "+" || peek() === "-")) {
      const op = source[index++];
      const right = product();
      if (right === null) return null;
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = sum();
  if (result === null || index !== source.length || !Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
}
