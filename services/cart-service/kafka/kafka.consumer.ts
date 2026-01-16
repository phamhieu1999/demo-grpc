import { Controller, Logger } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload, Ctx, KafkaContext } from '@nestjs/microservices';
import { CartService } from '../cart.service';
import { DeadLetterQueueHandler } from '../../shared/kafka/dlq.handler';

@Controller()
export class KafkaConsumerService {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly maxRetries = 3;
  private readonly serviceName = 'cart-service';

  constructor(
    private readonly cartService: CartService,
    private readonly dlqHandler: DeadLetterQueueHandler,
  ) {}

  @EventPattern('product.created')
  async handleProductCreated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [Cart Service] Received product.created event:', data);
  }

  @EventPattern('product.updated')
  async handleProductUpdated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [Cart Service] Received product.updated event:', data);
  }

  @EventPattern('product.deleted')
  async handleProductDeleted(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [Cart Service] Received product.deleted event:', data);
  }

  // Request-Response: Get cart by ID via Kafka
  @MessagePattern('cart.get.byId')
  async getCartById(
    @Payload() data: { id: string; retryCount?: number },
    @Ctx() context: KafkaContext,
  ) {
    const retryCount = data.retryCount || 0;

    try {
      this.logger.log(`📨 [Cart Service] Received Kafka request: cart.get.byId`, {
        cartId: data.id,
        retryCount,
      });

      const cart: any = await this.cartService.findOne(data.id);
      if (!cart) {
        const error = new Error('Cart not found');
        const errorType = this.dlqHandler.classifyError(error);

        // Non-retryable: Gửi vào DLQ ngay
        if (errorType === 'NON_RETRYABLE') {
          await this.dlqHandler.sendToDLQ('cart.get.byId', data, error, retryCount, this.serviceName);
          return {
            success: false,
            message: 'Cart not found',
          };
        }

        // Retryable: Throw để retry
        throw error;
      }

      return {
        success: true,
        data: {
          id: cart._id.toString(),
          userId: cart.userId,
          items: cart.items || [],
          total: cart.total || 0,
          createdAt: cart.createdAt?.toISOString(),
          updatedAt: cart.updatedAt?.toISOString(),
        },
      };
    } catch (error: any) {
      this.logger.error(`❌ Error processing cart.get.byId: ${data.id}`, error);

      // Nếu đã retry hết số lần → Gửi vào DLQ
      if (retryCount >= this.maxRetries) {
        await this.dlqHandler.sendToDLQ('cart.get.byId', data, error, retryCount, this.serviceName);
        return {
          success: false,
          message: 'Max retries exceeded, sent to DLQ',
        };
      }

      // Throw error để retry
      throw error;
    }
  }

  // Request-Response: Get all carts via Kafka
  @MessagePattern('cart.get.all')
  async getAllCarts(@Payload() data: { page: number; limit: number; userId?: string }) {
    console.log('📨 [Cart Service] Received Kafka request: cart.get.all', data);
    const result = await this.cartService.findAll(
      data.page || 1,
      data.limit || 10,
      data.userId,
    );
    return {
      success: true,
      data: {
        carts: result.carts.map((cart: any) => ({
          id: cart._id.toString(),
          userId: cart.userId,
          items: cart.items || [],
          total: cart.total || 0,
          createdAt: cart.createdAt?.toISOString(),
          updatedAt: cart.updatedAt?.toISOString(),
        })),
        total: result.total,
        page: result.page,
        limit: result.limit,
      },
    };
  }
}

