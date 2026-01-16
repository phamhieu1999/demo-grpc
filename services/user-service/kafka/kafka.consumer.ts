import { Controller, Logger } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload, Ctx, KafkaContext } from '@nestjs/microservices';
import { UserService } from '../user.service';
import { DeadLetterQueueHandler } from '../../shared/kafka/dlq.handler';

@Controller()
export class KafkaConsumerService {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly maxRetries = 3;
  private readonly serviceName = 'user-service';

  constructor(
    private readonly userService: UserService,
    private readonly dlqHandler: DeadLetterQueueHandler,
  ) {}

  // Listen to product created events (fire-and-forget)
  @EventPattern('product.created')
  async handleProductCreated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [User Service] Received product.created event:', data);
    // Có thể cập nhật cache, thống kê, etc.
  }

  // Listen to product updated events
  @EventPattern('product.updated')
  async handleProductUpdated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [User Service] Received product.updated event:', data);
  }

  // Listen to product deleted events
  @EventPattern('product.deleted')
  async handleProductDeleted(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('📦 [User Service] Received product.deleted event:', data);
  }

  // Request-Response: Get user by ID via Kafka
  @MessagePattern('user.get.byId')
  async getUserById(
    @Payload() data: { id: string; retryCount?: number },
    @Ctx() context: KafkaContext,
  ) {
    const retryCount = data.retryCount || 0;

    try {
      this.logger.log(`📨 [User Service] Received Kafka request: user.get.byId`, {
        userId: data.id,
        retryCount,
      });

      const user: any = await this.userService.findOne(data.id);
      if (!user) {
        const error = new Error('User not found');
        const errorType = this.dlqHandler.classifyError(error);

        // Non-retryable: Gửi vào DLQ ngay
        if (errorType === 'NON_RETRYABLE') {
          await this.dlqHandler.sendToDLQ('user.get.byId', data, error, retryCount, this.serviceName);
          return {
            success: false,
            message: 'User not found',
          };
        }

        // Retryable: Throw để retry
        throw error;
      }

      return {
        success: true,
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          age: user.age,
          createdAt: user.createdAt?.toISOString(),
          updatedAt: user.updatedAt?.toISOString(),
        },
      };
    } catch (error: any) {
      this.logger.error(`❌ Error processing user.get.byId: ${data.id}`, error);

      // Nếu đã retry hết số lần → Gửi vào DLQ
      if (retryCount >= this.maxRetries) {
        await this.dlqHandler.sendToDLQ('user.get.byId', data, error, retryCount, this.serviceName);
        return {
          success: false,
          message: 'Max retries exceeded, sent to DLQ',
        };
      }

      // Throw error để retry
      throw error;
    }
  }

  // Request-Response: Get all users via Kafka
  @MessagePattern('user.get.all')
  async getAllUsers(@Payload() data: { page: number; limit: number }) {
    console.log('📨 [User Service] Received Kafka request: user.get.all', data);
    const result = await this.userService.findAll(
      data.page || 1,
      data.limit || 10,
    );
    return {
      success: true,
      data: {
        users: result.users.map((user: any) => ({
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          age: user.age,
          createdAt: user.createdAt?.toISOString(),
          updatedAt: user.updatedAt?.toISOString(),
        })),
        total: result.total,
        page: result.page,
        limit: result.limit,
      },
    };
  }
}

