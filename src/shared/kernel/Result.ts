/**
 * Result — modelagem explícita de sucesso/falha sem lançar exceções para
 * fluxos de negócio previsíveis. Complementa Either.
 */
export class Result<T> {
  private constructor(
    public readonly isSuccess: boolean,
    private readonly _value?: T,
    public readonly error?: string,
  ) {}

  static ok<T>(value?: T): Result<T> {
    return new Result<T>(true, value, undefined);
  }

  static fail<T>(error: string): Result<T> {
    return new Result<T>(false, undefined, error);
  }

  get isFailure(): boolean {
    return !this.isSuccess;
  }

  getValue(): T {
    if (!this.isSuccess) {
      throw new Error(`Cannot get value of a failed result: ${this.error}`);
    }
    return this._value as T;
  }
}
