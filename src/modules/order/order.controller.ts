import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  Query,
  Patch,
} from '@nestjs/common';
import { OrderService } from './order.service';
import { Roles } from 'src/decorators/roles.decorator';
import type {
  CreateOrderDTO,
  CreateOrderResponseDTO,
  CreateOrderReturnDTO,
  OrderOverviewResponseDTO,
  OrderResponseDTO,
} from './types/order.dto';
import { ZodValidationPipe } from 'src/pipes/zod-validation.pipe';
import {
  createOrderDTOValidationSchema,
  createReturnDTOValidationSchema,
} from './util/order.validation.schema';
import { paginationSchema } from 'src/utils/api.util';
import type {
  PaginatedResult,
  PaginationQueryType,
} from 'src/types/util.types';
import { User } from 'src/decorators/user.decorator';
import { UserResponseDTO } from '../auth/dto/auth.dto';

@Controller('order')
@Roles(['CUSTOMER'])
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createOrderDTOValidationSchema))
    createOrderDto: CreateOrderDTO,

    @User() user: UserResponseDTO['user'],
  ): Promise<CreateOrderResponseDTO> {
    return this.orderService.create(createOrderDto, BigInt(user.id));
  }

  @Get()
  findAll(
    @Req() request: Express.Request,

    @Query(new ZodValidationPipe(paginationSchema))
    query: PaginationQueryType,
  ) {
    return this.orderService.findAll(BigInt(request.user!.id), query);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() request: Express.Request,
  ): Promise<OrderResponseDTO> {
    return this.orderService.findOne(+id, BigInt(request.user!.id));
  }

  // returns end points

  // create return
  @Post('return')
  createReturn(
    @Body(new ZodValidationPipe(createReturnDTOValidationSchema))
    createReturnDto: CreateOrderReturnDTO,
    @Req() request: Express.Request,
  ): Promise<OrderResponseDTO> {
    return this.orderService.createReturn(
      createReturnDto,
      BigInt(request.user!.id),
    );
  }

  // Admin endpoints

  /**
   * Get all orders (Admin only)
   * Accessible by ADMIN only
   */
  @Get('admin/all-orders')
  @Roles(['ADMIN'])
  findAllOrders(
    @Query(new ZodValidationPipe(paginationSchema))
    query: PaginationQueryType,
  ) {
    return this.orderService.findAllOrders(query);
  }

  /**
   * Update order status (Admin only)
   * Accessible by ADMIN only
   */
  @Patch('admin/:id/status')
  @Roles(['ADMIN'])
  updateOrderStatus(
    @Param('id') id: string,
    @Body() body: { status: 'PENDING' | 'SUCCESS' },
  ): Promise<OrderResponseDTO> {
    return this.orderService.updateOrderStatus(BigInt(id), body.status);
  }

  /**
   * Get all returns (Admin only)
   * Accessible by ADMIN only
   */
  @Get('admin/returns')
  @Roles(['ADMIN'])
  findAllReturns(
    @Query(new ZodValidationPipe(paginationSchema))
    query: PaginationQueryType,
  ) {
    return this.orderService.findAllReturns(query);
  }

  /**
   * Update return status (Admin only)
   * Accessible by ADMIN only
   */
  @Patch('admin/return/:id/status')
  @Roles(['ADMIN'])
  updateReturnStatus(
    @Param('id') id: string,
    @Body() body: { status: 'PICKED' | 'REFUND' | 'PENDING' },
  ) {
    return this.orderService.updateReturnStatus(BigInt(id), body.status);
  }
}
