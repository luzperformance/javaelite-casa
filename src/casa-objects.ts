// Objetos da casa com que o personagem interage. O PC é a porta para os estudos;
// os outros só mexem nos medidores de conforto, que são cosméticos.
export type CasaObjectId = "pc" | "cafeteira" | "estante" | "cama" | "planta";

export type CasaObject = {
  id: CasaObjectId;
  label: string;
  action: string;
  effect: { energia?: number; animo?: number };
  message: string;
};

export const CASA_OBJECTS: readonly CasaObject[] = [
  { id: "pc", label: "Computador", action: "Usar o computador", effect: {}, message: "Você sentou ao computador." },
  { id: "cafeteira", label: "Cafeteira", action: "Passar um café", effect: { energia: 25 }, message: "Café passado. Energia +25." },
  { id: "estante", label: "Estante", action: "Folhear um livro", effect: { animo: 20 }, message: "Um capítulo leve. Ânimo +20." },
  { id: "planta", label: "Planta", action: "Regar a planta", effect: { animo: 10 }, message: "A planta agradece. Ânimo +10." },
  { id: "cama", label: "Cama", action: "Tirar um cochilo", effect: { energia: 60, animo: 5 }, message: "Cochilo rápido. Energia +60." },
];
