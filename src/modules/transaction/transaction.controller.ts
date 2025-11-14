import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import { TransactionService } from './transaction.service';
import { Roles } from 'src/decorators/roles.decorator';
import type {
  PaginatedResult,
  PaginationQueryType,
} from 'src/types/util.types';
import type { TransactionListResponseDTO } from './dto/transaction.dto';
import { ZodValidationPipe } from 'src/pipes/zod-validation.pipe';
import { paginationSchema } from 'src/utils/api.util';
import { User } from 'src/decorators/user.decorator';
import { UserResponseDTO } from '../auth/dto/auth.dto';

@Controller('transactions')
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Get all transactions for the authenticated user
   * Accessible by CUSTOMER, MERCHANT
   */
  @Get('my-transactions')
  @Roles(['CUSTOMER', 'MERCHANT'])
  findAllForUser(
    @User() user: UserResponseDTO['user'],
    @Query(new ZodValidationPipe(paginationSchema))
    query: PaginationQueryType,
  ) {
    return this.transactionService.findAllForUser(BigInt(user.id), query);
  }

  /**
   * Get a specific transaction by ID for the authenticated user
   * Accessible by CUSTOMER, MERCHANT
   */
  @Get('my-transactions/:id')
  @Roles(['CUSTOMER', 'MERCHANT'])
  findOne(@Param('id') id: string, @User() user: UserResponseDTO['user']) {
    return this.transactionService.findOne(BigInt(id), BigInt(user.id));
  }

  /**
   * Get all transactions (Admin only)
   * Accessible by ADMIN only
   */
  @Get()
  @Roles(['ADMIN'])
  findAll(
    @Query(new ZodValidationPipe(paginationSchema))
    query: PaginationQueryType,
  ) {
    return this.transactionService.findAll(query);
  }
}
