import { Result, ValueObject } from "../../../../shared/kernel";

interface EmailProps extends Record<string, unknown> {
  value: string;
}

export class Email extends ValueObject<EmailProps> {
  private static readonly PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  private constructor(props: EmailProps) {
    super(props);
  }

  get value(): string {
    return this.props.value;
  }

  static create(raw: string): Result<Email> {
    const normalized = raw.trim().toLowerCase();
    if (!Email.PATTERN.test(normalized)) {
      return Result.fail(`Invalid email: ${raw}`);
    }
    return Result.ok(new Email({ value: normalized }));
  }
}
