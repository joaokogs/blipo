export type AuthActionState = {
  error?: string;
  success?: string;
};

/**
 * Resultado do fragmento de um atalho antigo de cópia de senha. O e-mail de
 * liberação atual não cria mais esses atalhos, mas a rota /copiar-senha segue
 * aceitando tokens já enviados. Nunca inclui o token nem dados de conta; só a
 * senha quando o link é válido e ainda está no prazo.
 */
export type TempPasswordLinkResult =
  | { status: "ready"; password: string }
  | { status: "expired" }
  | { status: "invalid" };

export type EmailDelivery =
  | {
      status: "sent";
    }
  | {
      status: "failed";
      message: string;
    };

export type AccessGrant =
  | {
      kind: "access_link";
      stallId: string;
      stallName: string;
      email: string;
      delivery: EmailDelivery;
    }
  | {
      kind: "unchanged";
      stallId: string;
      stallName: string;
      email: string;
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
  status: "Definida" | "Pendente" | "Sem acesso";
};
