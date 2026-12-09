export const addresses = ["A01", "A03", "B08", "C01"] as const;

export type MovementType = "entrada" | "transferencia" | "saida";

export type Product = {
  id: number;
  code: string;
  description: string;
  total: number;
  balances: Record<string, number>;
};

export type Movement = {
  id: number;
  productId: number;
  code: string;
  description: string;
  type: MovementType;
  quantity: number;
  origin: string | null;
  destination: string | null;
  createdAt: string;
  operator: string;
};
