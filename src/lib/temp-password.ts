import { randomInt } from "node:crypto";

// Sem caracteres ambíguos (I, O, 0, 1, l) para facilitar a leitura e a
// transcrição da senha entregue manualmente pelo admin.
const UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%";
const ALPHABET = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;
const LENGTH = 14;

function pick(source: string): string {
  return source[randomInt(0, source.length)];
}

/**
 * Credencial aleatória forte gerada no servidor com node:crypto. Hoje é usada
 * apenas como senha interna em transferências de acesso, para invalidar a
 * senha conhecida da barraca de origem. Nunca é persistida nem exibida; a
 * pessoa define a própria senha pelo link.
 */
export function generateTempPassword(): string {
  const chars = [pick(UPPERCASE), pick(LOWERCASE), pick(DIGITS), pick(SYMBOLS)];

  while (chars.length < LENGTH) {
    chars.push(pick(ALPHABET));
  }

  // Fisher-Yates com randomInt: garante que as classes não fiquem em posições
  // previsíveis no início da senha.
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swap = randomInt(0, index + 1);
    const current = chars[index];
    chars[index] = chars[swap];
    chars[swap] = current;
  }

  return chars.join("");
}
