// Con Wompi (Colombia) solo se vende Pro prepago; lo de Paddle queda apagado.
export const PAYMENTS_WITH_WOMPI =
  process.env.NEXT_PUBLIC_PAYMENTS_PROVIDER === "wompi";
