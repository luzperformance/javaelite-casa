// Objetos da casa com que o personagem interage. O PC é a porta para os estudos;
// os outros só mexem nos medidores de conforto, que são cosméticos.
export type CasaObjectId = "pc" | "cafeteira" | "estante" | "cama" | "planta" | "sofa" | "rede" | "geladeira" | "filtro";

export type CasaObject = {
  id: CasaObjectId;
  label: string;
  action: string;
  effect: { energia?: number; animo?: number };
  message: string;
};

export const CASA_OBJECTS: readonly CasaObject[] = [
  { id: "pc", label: "Computador", action: "Usar o computador", effect: {}, message: "Você sentou ao computador." },
  { id: "estante", label: "Estante", action: "Folhear um livro", effect: { animo: 20 }, message: "Um capítulo leve. Ânimo +20." },
  { id: "cama", label: "Cama", action: "Tirar um cochilo", effect: { energia: 60, animo: 5 }, message: "Cochilo rápido. Energia +60." },
  { id: "sofa", label: "Sofá", action: "Sentar no sofá", effect: { animo: 10, energia: 5 }, message: "Uma pausa no sofá. Ânimo +10." },
  { id: "rede", label: "Rede", action: "Balançar na rede", effect: { animo: 15, energia: 10 }, message: "Um balanço na rede. Ânimo +15." },
  { id: "planta", label: "Planta", action: "Regar a planta", effect: { animo: 10 }, message: "A planta agradece. Ânimo +10." },
  { id: "cafeteira", label: "Cafeteira", action: "Passar um café", effect: { energia: 25 }, message: "Café passado. Energia +25." },
  { id: "geladeira", label: "Geladeira", action: "Pegar algo gelado", effect: { energia: 10, animo: 5 }, message: "Um copo de suco gelado. Energia +10." },
  { id: "filtro", label: "Filtro de barro", action: "Beber água do filtro", effect: { energia: 5, animo: 5 }, message: "Água fresca do filtro. Energia +5." },
];
