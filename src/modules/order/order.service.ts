import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  CreateOrderDTO,
  CreateOrderReturnDTO,
  OrderOverviewResponseDTO,
} from './types/order.dto';
import { DatabaseService } from '../database/database.service';
import { MoneyUtil } from 'src/utils/money.util';
import { Prisma, Product } from 'generated/prisma';
import { Decimal } from 'generated/prisma/runtime/library';
import { PaginatedResult, PaginationQueryType } from 'src/types/util.types';
import { removeFields } from 'src/utils/object.util';

@Injectable()
export class OrderService {
  constructor(private readonly prismaService: DatabaseService) {}
  async create(createOrderDto: CreateOrderDTO, userId: number | bigint) {
    // MISSING order total
    // missing product price

    const productIds = createOrderDto.map((item) => item.productId);
    // get products
    const products = await this.prismaService.product.findMany({
      where: {
        id: {
          in: productIds,
        },
        isDeleted: false,
      },
    });
    // validate all products exist like dto product ids
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more products are invalid');
    }

    const orderProductsData = this.mapProductDtoToOrderProducts(
      createOrderDto,
      products,
    );

    const orderTotalPrice = MoneyUtil.calculateTotalAmount(
      orderProductsData.map((orderPrdouct) => ({
        price: orderPrdouct.pricePerItem as Decimal,
        quantity: orderPrdouct.totalQty,
      })),
    );

    // create order included created data (transaction , product)
    const createdOrder = await this.prismaService.order.create({
      data: {
        orderProducts: {
          createMany: { data: orderProductsData },
        },
        transactions: {
          create: { amount: orderTotalPrice, type: 'DEBIT', userId },
        },
        userId: BigInt(userId),
        orderStatus: 'PENDING',
      },
      include: {
        orderProducts: { include: { product: true } },
        transactions: true,
        orderReturns: {
          include: { returnedItems: { include: { product: true } } },
        },
      },
    });

    return createdOrder;
  }

  findAll(userId: bigint, query: PaginationQueryType) {
    return this.prismaService.$transaction(async (prisma) => {
      const pagination = this.prismaService.handleQueryPagination(query);

      const orders = await prisma.order.findMany({
        ...removeFields(pagination, ['page']),
        where: { userId },
        orderBy: { createdAt: 'desc' }, // Sort by newest
        select: {
          id: true,
          userId: true,
          orderStatus: true,
          createdAt: true,
          updatedAt: true,
          orderProducts: {
            select: {
              productId: true,
              pricePerItem: true,
              totalQty: true,
            },
          },
          orderReturns: {
            select: {
              id: true,
              status: true,
              createdAt: true,
            },
          },
          transactions: {
            select: {
              id: true,
              amount: true,
              type: true,
              createdAt: true,
            },
          },
        },
      });

      const count = await prisma.order.count({ where: { userId } });
      return {
        data: orders,
        ...this.prismaService.formatPaginationResponse({
          page: pagination.page,
          count,
          limit: pagination.take,
        }),
      };
    });
  }

  findOne(id: number, userId: bigint) {
    return this.prismaService.order.findUniqueOrThrow({
      where: { id, userId },
      include: {
        orderProducts: { include: { product: true } },
        transactions: true,
        orderReturns: {
          include: { returnedItems: { include: { product: true } } },
        },
      },
    });
  }

  // Admin only - Update order status
  async updateOrderStatus(id: bigint, status: 'PENDING' | 'SUCCESS') {
    return this.prismaService.order.update({
      where: { id },
      data: { orderStatus: status },
      include: {
        orderProducts: { include: { product: true } },
        transactions: true,
        orderReturns: {
          include: { returnedItems: { include: { product: true } } },
        },
      },
    });
  }

  // Admin only - Get all orders
  async findAllOrders(query: PaginationQueryType) {
    return this.prismaService.$transaction(async (prisma) => {
      const pagination = this.prismaService.handleQueryPagination(query);

      const orders = await prisma.order.findMany({
        ...removeFields(pagination, ['page']),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userId: true,
          orderStatus: true,
          createdAt: true,
          updatedAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          orderProducts: {
            select: {
              productId: true,
              pricePerItem: true,
              totalQty: true,
            },
          },
          orderReturns: {
            select: {
              id: true,
              status: true,
            },
          },
          transactions: {
            select: {
              id: true,
              amount: true,
              type: true,
              createdAt: true,
            },
          },
        },
      });

      const count = await prisma.order.count();
      return {
        data: orders,
        ...this.prismaService.formatPaginationResponse({
          page: pagination.page,
          count,
          limit: pagination.take,
        }),
      };
    });
  }

  remove(id: number) {
    return `This action removes a #${id} order`;
  }

  // helper methods

  private mapProductDtoToOrderProducts(
    createOrderDTO: CreateOrderDTO,
    products: Product[],
  ): Prisma.OrderProductCreateManyOrderInput[] {
    return createOrderDTO.map((item) => {
      const product = products.find(
        (p) => BigInt(p.id) === BigInt(item.productId),
      )!;
      return {
        productId: product.id,
        totalQty: item.qty,
        pricePerItem: product.price,
      };
    });
  }

  // returns logic

  async createReturn(createReturnDto: CreateOrderReturnDTO, userId: bigint) {
    const returnedProductsIdsInDTO = createReturnDto.items.map(
      (item) => item.productId,
    );
    await this.prismaService.$transaction(async (prismaTX) => {
      // is order belong to same user

      await prismaTX.order.findUniqueOrThrow({
        where: {
          userId,
          id: createReturnDto.orderId,
        },
      });
      // validate returns product ids already included in order && return qty is witin capacity total qty
      const existingOrderProducts = await prismaTX.orderProduct.findMany({
        where: {
          orderId: createReturnDto.orderId,
          productId: {
            in: returnedProductsIdsInDTO,
          },
        },
      });
      if (returnedProductsIdsInDTO.length !== existingOrderProducts.length) {
        throw new BadRequestException('Invalid return products');
      }
      // create return ({ returenditems:[createm]})

      await prismaTX.orderReturn.create({
        data: {
          orderId: BigInt(createReturnDto.orderId),
          returnedItems: {
            createMany: { data: createReturnDto.items },
          },
        },
      });
      // order_product - decrement qty

      for (const item of createReturnDto.items) {
        await prismaTX.orderProduct.update({
          where: {
            orderId_productId: {
              orderId: createReturnDto.orderId,
              productId: item.productId,
            },
          },
          data: {
            totalQty: {
              increment: -item.qty,
            },
          },
        });
      }
    });

    return this.findOne(createReturnDto.orderId, userId);
  }

  // Admin only - Update return status
  async updateReturnStatus(
    returnId: bigint,
    status: 'PICKED' | 'REFUND' | 'PENDING',
  ) {
    return this.prismaService.$transaction(async (prismaTX) => {
      const orderReturn = await prismaTX.orderReturn.update({
        where: { id: returnId },
        data: { status },
        include: {
          order: {
            select: {
              id: true,
              userId: true,
            },
          },
          returnedItems: {
            include: {
              product: true,
            },
          },
        },
      });

      // If status is REFUND, create a credit transaction
      if (status === 'REFUND') {
        // Calculate refund amount
        const refundAmount = orderReturn.returnedItems.reduce((total, item) => {
          return total + Number(item.product.price) * item.qty;
        }, 0);

        // Create credit transaction
        await prismaTX.userTransaction.create({
          data: {
            amount: refundAmount,
            type: 'CREDIT',
            userId: orderReturn.order.userId,
            orderId: orderReturn.order.id,
            orderReturnId: returnId,
            paymentMethod: 'CASH',
          },
        });
      }

      return orderReturn;
    });
  }

  // Admin only - Get all returns
  async findAllReturns(query: PaginationQueryType) {
    return this.prismaService.$transaction(async (prisma) => {
      const pagination = this.prismaService.handleQueryPagination(query);

      const returns = await prisma.orderReturn.findMany({
        ...removeFields(pagination, ['page']),
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            select: {
              id: true,
              userId: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          returnedItems: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  price: true,
                },
              },
            },
          },
          transactions: {
            select: {
              id: true,
              amount: true,
              type: true,
              createdAt: true,
            },
          },
        },
      });

      const count = await prisma.orderReturn.count();
      return {
        data: returns,
        ...this.prismaService.formatPaginationResponse({
          page: pagination.page,
          count,
          limit: pagination.take,
        }),
      };
    });
  }
}
