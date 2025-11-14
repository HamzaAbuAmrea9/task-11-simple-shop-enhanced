import type { UserTransaction } from 'generated/prisma';

// DTO for viewing user transactions
export type TransactionResponseDTO = Omit<UserTransaction, 'userId'> & {
  user?: {
    id: bigint;
    name: string;
    email: string;
  };
  order?: {
    id: bigint;
    orderStatus: string;
  };
};

// DTO for listing transactions with pagination
export type TransactionListResponseDTO = {
  id: bigint;
  amount: any;
  type: string;
  createdAt: Date;
  paymentMethod: string;
  orderId: bigint;
};
