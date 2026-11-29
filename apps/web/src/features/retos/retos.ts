// Retos de Python que se publican en grupos de Facebook (imagen con A-D).
// Cada uno tiene su página corta /r/<id>: el código ya escrito, se corre con
// la misma consola de Python de los ejercicios y luego se muestra la respuesta
// con el paso siguiente (la lección 1 de Python, que no pide cuenta).
// Solo en español: es el idioma de los grupos donde se publican.

export type Reto = {
  id: string;
  code: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explanation: string;
};

export const LESSON1_PYTHON =
  "/courses/d59ba5a1-468c-46f7-88c4-92378f7cd5fd/lessons/618d0614-427e-4fb9-aa2c-ce429b4f3aee";

export const RETOS: Reto[] = [
  {
    id: "1",
    code: 'nombre = "Ana"\nprint("Hola " + nombre * 2)',
    options: ["Hola Ana Ana", "Hola AnaAna", "Hola Ana2", "Error"],
    answer: 1,
    explanation:
      'La multiplicación se hace antes que la suma. nombre * 2 repite el texto sin espacio ("AnaAna") y después se le pega "Hola ".',
  },
  {
    id: "2",
    code: "x = 5\nx = x + 2\nprint(x * 2)",
    options: ["10", "14", "12", "Error"],
    answer: 1,
    explanation:
      "x = x + 2 no es una ecuación, es una orden: toma el valor de x (5), le suma 2 y lo guarda otra vez en x. Ahora x vale 7, y 7 * 2 es 14.",
  },
  {
    id: "3",
    code: 'palabra = "Python"\nprint(palabra[1])',
    options: ["P", "y", "Py", "Error"],
    answer: 1,
    explanation:
      'En Python las posiciones empiezan en 0: palabra[0] es "P" y palabra[1] es "y".',
  },
  {
    id: "4",
    code: 'frase = "hola mundo"\nprint(len(frase))',
    options: ["9", "2", "10", "Error"],
    answer: 2,
    explanation:
      'len() cuenta todos los caracteres, y el espacio también cuenta: "hola" son 4, el espacio 1 y "mundo" 5.',
  },
  {
    id: "5",
    code: 'a = "5"\nb = "3"\nprint(a + b)',
    options: ["8", "53", "5 3", "Error"],
    answer: 1,
    explanation:
      'Entre comillas, "5" y "3" son texto, no números. Sumar dos textos los pega uno detrás del otro. Para sumar como números: int(a) + int(b) da 8.',
  },
  {
    id: "6",
    code: "lista = [1, 2, 3]\nprint(lista * 2)",
    options: ["[2, 4, 6]", "[1, 2, 3, 1, 2, 3]", "12", "Error"],
    answer: 1,
    explanation:
      "Multiplicar una lista por 2 la repite, no multiplica cada número. Para duplicar cada número: [n * 2 for n in lista] da [2, 4, 6].",
  },
];

export const LETTERS = ["A", "B", "C", "D"] as const;

export function getReto(id: string) {
  return RETOS.find((r) => r.id === id) ?? null;
}

// El siguiente reto (vuelve al primero al final), para "Otro reto".
export function nextRetoId(id: string) {
  const i = RETOS.findIndex((r) => r.id === id);
  return RETOS[(i + 1) % RETOS.length].id;
}
