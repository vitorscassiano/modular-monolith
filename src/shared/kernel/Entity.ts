import { UUID } from "./UUID";

/**
 * Entity — objeto de domínio com identidade estável ao longo do tempo.
 * A igualdade é definida pelo id, não pelos atributos.
 */
export abstract class Entity {
  protected readonly _id: UUID;

  protected constructor(id?: UUID) {
    this._id = id ?? UUID.create();
  }

  get id(): UUID {
    return this._id;
  }

  equals(other?: Entity): boolean {
    if (other == null) return false;
    return this._id.equals(other._id);
  }
}
