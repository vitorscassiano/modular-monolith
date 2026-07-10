/** DTO público do cliente — o que outros módulos podem enxergar. */
export interface CustomerDTO {
  id: string;
  name: string;
  email: string;
  active: boolean;
}
