/**
 * ValueObject — igualdade estrutural, imutável. Sem identidade própria.
 */
export abstract class ValueObject<T extends Record<string, unknown>> {
  protected readonly props: T;

  protected constructor(props: T) {
    this.props = Object.freeze(props);
  }

  equals(other?: ValueObject<T>): boolean {
    if (other == null) return false;
    return JSON.stringify(this.props) === JSON.stringify(other.props);
  }
}
