import { Controller, Logger } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload, Ctx, KafkaContext } from '@nestjs/microservices';
import { OrderService } from '../order.service';
import { DeadLetterQueueHandler } from '../../shared/kafka/dlq.handler';

@Controller()
export class KafkaConsumerService {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly maxRetries = 3;
  private readonly serviceName = 'order-service';

  constructor(
    private readonly orderService: OrderService,
    private readonly dlqHandler: DeadLetterQueueHandler,
  ) {}

  @EventPattern('cart.created')
  async handleCartCreated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('🛒 [Order Service] Received cart.created event:', data);
  }

  @EventPattern('cart.updated')
  async handleCartUpdated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('🛒 [Order Service] Received cart.updated event:', data);
  }

  @EventPattern('cart.deleted')
  async handleCartDeleted(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('🛒 [Order Service] Received cart.deleted event:', data);
  }

  // Request-Response: Get order by ID via Kafka
  @MessagePattern('order.get.byId')
  async getOrderById(
    @Payload() data: { id: string; retryCount?: number },
    @Ctx() context: KafkaContext,
  ) {
    const retryCount = data.retryCount || 0;

    try {
      this.logger.log(`📨 [Order Service] Received Kafka request: order.get.byId`, {
        orderId: data.id,
        retryCount,
      });

      const order: any = await this.orderService.findOne(data.id);
      if (!order) {
        const error = new Error('Order not found');
        const errorType = this.dlqHandler.classifyError(error);

        // Non-retryable: Gửi vào DLQ ngay
        if (errorType === 'NON_RETRYABLE') {
          await this.dlqHandler.sendToDLQ('order.get.byId', data, error, retryCount, this.serviceName);
          return {
            success: false,
            message: 'Order not found',
          };
        }

        // Retryable: Throw để retry
        throw error;
      }

      return {
        success: true,
        data: {
          id: order._id.toString(),
          userId: order.userId,
          cartId: order.cartId,
          items: order.items || [],
          subtotal: order.subtotal || 0,
          shippingFee: order.shippingFee || 0,
          total: order.total || 0,
          status: order.status || 'pending',
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          createdAt: order.createdAt?.toISOString(),
          updatedAt: order.updatedAt?.toISOString(),
        },
      };
    } catch (error: any) {
      this.logger.error(`❌ Error processing order.get.byId: ${data.id}`, error);

      // Nếu đã retry hết số lần → Gửi vào DLQ
      if (retryCount >= this.maxRetries) {
        await this.dlqHandler.sendToDLQ('order.get.byId', data, error, retryCount, this.serviceName);
        return {
          success: false,
          message: 'Max retries exceeded, sent to DLQ',
        };
      }

      // Throw error để retry
      throw error;
    }
  }

  // Request-Response: Get all orders via Kafka
  @MessagePattern('order.get.all')
  async getAllOrders(
    @Payload() data: { page: number; limit: number; userId?: string; status?: string },
  ) {
    console.log('📨 [Order Service] Received Kafka request: order.get.all', data);
    const result = await this.orderService.findAll(
      data.page || 1,
      data.limit || 10,
      data.userId,
      data.status,
    );
    return {
      success: true,
      data: {
        orders: result.orders.map((order: any) => ({
          id: order._id.toString(),
          userId: order.userId,
          cartId: order.cartId,
          items: order.items || [],
          subtotal: order.subtotal || 0,
          shippingFee: order.shippingFee || 0,
          total: order.total || 0,
          status: order.status || 'pending',
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          createdAt: order.createdAt?.toISOString(),
          updatedAt: order.updatedAt?.toISOString(),
        })),
        total: result.total,
        page: result.page,
        limit: result.limit,
      },
    };
  }
}

