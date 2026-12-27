// Evaluate a small arithmetic grammar with rational numbers. No dynamic code.
const syntax = () => { throw Error('Check the expression. Try (45 + 15) × 2 or 18% of 250.'); };
const limit = 10n ** 256n;

function fraction(n, d = 1n) {
  if (!d) throw Error('Division by zero is undefined.');
  if (d < 0n) { n = -n; d = -d; }
  let a = n < 0n ? -n : n, b = d;
  while (b) [a, b] = [b, a % b];
  n /= a;
  d /= a;
  if (n >= limit || n <= -limit || d >= limit) throw Error('Result too large. Use smaller numbers.');
  return { n, d };
}

function format({ n, d }) {
  if (d === 1n) return String(n);
  const sign = n < 0n ? '-' : '';
  const value = n < 0n ? -n : n;
  let remainder = value % d;
  let digits = '';
  while (remainder && digits.length < 16) {
    digits += String(remainder * 10n / d);
    remainder = remainder * 10n % d;
  }
  const decimal = sign + (value / d) + '.' + digits;
  if (!remainder) return decimal;
  const exact = n + '/' + d;
  return /[1-9]/.test(decimal) ? exact + '  ≈  ' + decimal + '…' : exact;
}

export function isArithmetic(text) {
  return /\d/.test(text) && /[+*/×÷^%]|\d\s*[-−]/.test(text) &&
    /^(?:[\d.\s()+*/×÷^%−-]|of)+$/i.test(text);
}

export function calculate(input) {
  if (input.length > 240) throw Error('Use at most 240 characters for a calculation.');
  const text = input.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-')
    .replace(/%\s*of\b/gi, '%*');
  const tokens = text.match(/\d+(?:\.\d*)?|\.\d+|\S/g) || [];
  let pos = 0;
  function take(token) {
    if (tokens[pos] !== token) return false;
    pos++;
    return true;
  }
  function factor() {
    if (take('-')) {
      const x = factor();
      return fraction(-x.n, x.d);
    }
    if (take('+')) return factor();
    let x;
    if (take('(')) {
      x = sum();
      if (!take(')')) syntax();
    } else {
      const literal = tokens[pos++];
      if (!literal || !/\d/.test(literal)) syntax();
      const [whole, decimals = ''] = literal.split('.');
      x = fraction(BigInt(whole + decimals), 10n ** BigInt(decimals.length));
    }
    if (take('%')) x = fraction(x.n, x.d * 100n);
    if (take('^')) {
      const { n: exponent, d } = factor();
      if (d !== 1n || exponent < -100n || exponent > 100n) {
        throw Error('Use a whole-number exponent between −100 and 100.');
      }
      if (!x.n && !exponent) throw Error('Zero to the power of zero is undefined here.');
      x = exponent < 0n ? fraction(x.d ** -exponent, x.n ** -exponent)
        : fraction(x.n ** exponent, x.d ** exponent);
    }
    return x;
  }
  function product() {
    let x = factor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const y = factor();
      x = op === '*' ? fraction(x.n * y.n, x.d * y.d) : fraction(x.n * y.d, x.d * y.n);
    }
    return x;
  }
  function sum() {
    let x = product();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const y = product();
      x = fraction(x.n * y.d + (op === '+' ? y.n : -y.n) * x.d, x.d * y.d);
    }
    return x;
  }
  const result = sum();
  if (pos !== tokens.length) syntax();
  return format(result);
}
