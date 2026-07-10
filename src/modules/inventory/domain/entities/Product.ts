import { AggregateRoot, Result, UUID } from "../../../../shared/kernel";

interface ProductProps {
  sku: string;
  name: string;
  available: number;
  reserved: number;
}

/** Product — controla disponibilidade e reserva de estoque. */
export class Product extends AggregateRoot {
  private props: ProductProps;

  private constructor(props: ProductProps, id?: UUID) {
    super(id);
    this.props = props;
  }

  get sku(): string {
    return this.props.sku;
  }
  get available(): number {
    return this.props.available;
  }
  get reserved(): number {
    return this.props.reserved;
  }

  static rehydrate(props: {
    id: string;
    sku: string;
    name: string;
    available: number;
    reserved: number;
  }): Product {
    return new Product(
      { sku: props.sku, name: props.name, available: props.available, reserved: props.reserved },
      UUID.from(props.id),
    );
  }

  reserve(quantity: number): Result<void> {
    if (quantity <= 0) return Result.fail("Quantity must be positive");
    if (this.props.available < quantity) {
      return Result.fail(`Insufficient stock for product ${this.props.sku}`);
    }
    this.props.available -= quantity;
    this.props.reserved += quantity;
    return Result.ok();
  }

  release(quantity: number): Result<void> {
    if (quantity <= 0) return Result.fail("Quantity must be positive");
    const toRelease = Math.min(quantity, this.props.reserved);
    this.props.reserved -= toRelease;
    this.props.available += toRelease;
    return Result.ok();
  }
}
