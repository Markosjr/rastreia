import type { Movement } from "./model";
export const formatDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
export const typeName = {
  entrada: "Entrada",
  transferencia: "Transferência",
  saida: "Saída",
} as const;
export const movementLabel = (m: Movement) =>
  m.type === "entrada"
    ? `Entrada em ${m.destination}`
    : m.type === "saida"
      ? `Saída de ${m.origin}`
      : `${m.origin} → ${m.destination}`;
