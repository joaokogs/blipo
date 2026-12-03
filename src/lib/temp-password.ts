import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTempPassword(): string {
  let password = "";

  for (let index = 0; index < 8; index += 1) {
    password += ALPHABET[randomInt(0, ALPHABET.length)];
  }

  return password;
}
