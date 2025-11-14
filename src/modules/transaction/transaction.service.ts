import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type {
  PaginatedResult,
  PaginationQueryType,
} from 'src/types/util.types';
import type { TransactionListResponseDTO } from './dto/transaction.dto';
import { removeFields } from 'src/utils/object.util';

@Injectable()
export class TransactionService {
  constructor(private readonly prismaService: DatabaseService) {}

  /**
   * Get all transactions for a specific user with pagination
   */
  async findAllForUser(userId: bigint, query: PaginationQueryType) {
    return this.prismaService.$transaction(async (prisma) => {
      const pagination = this.prismaService.handleQueryPagination(query);

      const transactions = await prisma.userTransaction.findMany({
        ...removeFields(pagination, ['page']),
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          amount: true,
          type: true,
          createdAt: true,
          paymentMethod: true,
          orderId: true,
        },
      });

      const count = await prisma.userTransaction.count({ where: { userId } });

      return {
        data: transactions,
        ...this.prismaService.formatPaginationResponse({
          page: pagination.page,
          count,
          limit: pagination.take,
        }),
      };
    });
  }

  /**
   * Get a single transaction by ID for a specific user
   */
  async findOne(id: bigint, userId: bigint) {
    return this.prismaService.userTransaction.findUniqueOrThrow({
      where: { id, userId },
      include: {
        order: {
          select: {
            id: true,
            orderStatus: true,
            createdAt: true,
          },
        },
        orderReturn: {
          select: {
            id: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
  }

  /**
   * Get all transactions (Admin only) with pagination
   */
  async findAll(query: PaginationQueryType) {
    return this.prismaService.$transaction(async (prisma) => {
      const pagination = this.prismaService.handleQueryPagination(query);

      const transactions = await prisma.userTransaction.findMany({
        ...removeFields(pagination, ['page']),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          amount: true,
          type: true,
          createdAt: true,
          paymentMethod: true,
          orderId: true,
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      const count = await prisma.userTransaction.count();

      return {
        data: transactions,
        ...this.prismaService.formatPaginationResponse({
          page: pagination.page,
          count,
          limit: pagination.take,
        }),
      };
    });
  }
}
