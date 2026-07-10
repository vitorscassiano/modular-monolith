import { randomUUID } from "node:crypto";

/**
 * Identidade. Isolar a geração de UUID atrás do kernel permite trocar a
 * estratégia (ex.: ULID) sem tocar em domínio.
 */
export class UUID {
  private constructor(public readonly value: string) {}

  static create(): UUID {
    return new UUID(randomUUID());
  }

  static from(value: string): UUID {
    return new UUID(value);
  }

  equals(other: UUID): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
