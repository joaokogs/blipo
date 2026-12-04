export type AuthActionState = {
  error?: string;
};

export type AccessGrant = {
  stallName: string;
  email: string;
  password: string;
  emailSent: boolean;
  emailError?: string;
};

export type AccessActionState = {
  error?: string;
  result?: AccessGrant;
};

export type MenuActionState = {
  error?: string;
  success?: string;
};

export type MenuAvailabilityActionState = {
  error?: string;
};

export type OrderMoveState = {
  error?: string;
};

export type CheckoutPriceChange = {
  id: string;
  name: string;
  unitPriceCents: number;
};

export type CheckoutActionState = {
  orderId?: string;
  error?: string;
  priceChanges?: CheckoutPriceChange[];
  unavailableItems?: string[];
};

export type AccessRow = {
  stallId: string;
  stallName: string;
  category: string | null;
  enabled: boolean;
  email: string | null;
  mustChangePassword: boolean;
  lastAccessAt: string | null;
  lastSentAt: string | null;
  status: "Definida" | "Temporária" | "Sem acesso";
};
