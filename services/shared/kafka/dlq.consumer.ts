import { Controller, Logger, Inject } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { DLQMessage } from './dlq.handler';
import { DeadLetterQueueService } from './dlq.service';

@Controller()
export class DeadLetterQueueConsumer {
  private readonly logger = new Logger(DeadLetterQueueConsumer.name);

  constructor(
    @Inject(DeadLetterQueueService)
    private readonly dlqService: DeadLetterQueueService,
  ) {}

  /**
   * Handle DLQ messages từ tất cả services
   * Pattern: {topic}-dlq
   * Note: NestJS không support regex trong @EventPattern, nên cần register từng pattern
   */

  @EventPattern('user.get.byId-dlq')
  async handleUserByIdDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  @EventPattern('user.get.all-dlq')
  async handleUserAllDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  @EventPattern('cart.get.byId-dlq')
  async handleCartByIdDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  @EventPattern('cart.get.all-dlq')
  async handleCartAllDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  @EventPattern('order.get.byId-dlq')
  async handleOrderByIdDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  @EventPattern('order.get.all-dlq')
  async handleOrderAllDLQ(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  /**
   * Generic handler (có thể thêm pattern mới ở đây)
   */
  async handleDLQMessage(@Payload() data: DLQMessage) {
    await this.processDLQMessage(data);
  }

  /**
   * Xử lý DLQ message
   */
  private async processDLQMessage(data: DLQMessage): Promise<void> {
    try {
      // 1. Log chi tiết
      this.logger.error('DLQ Message Details:', {
        originalTopic: data.originalTopic,
        originalMessage: data.originalMessage,
        error: {
          name: data.error.name,
          message: data.error.message,
          stack: data.error.stack,
        },
        retryCount: data.retryCount,
        failedAt: data.failedAt,
        serviceName: data.serviceName,
      });

      // 2. Store vào database
      try {
        await this.dlqService.saveDLQMessage(data);
        this.logger.log(`✅ DLQ message saved to database: ${data.originalTopic}`);
      } catch (dbError) {
        this.logger.error('❌ Failed to save DLQ message to database:', dbError);
      }

      // 3. Send alert (nếu có monitoring system)
      // await this.sendAlert(data);

      // 4. Metrics
      this.logger.log(`DLQ Metrics: ${data.serviceName} - ${data.originalTopic} - Retry: ${data.retryCount}`);
    } catch (error) {
      this.logger.error('Error processing DLQ message:', error);
    }
  }

  /**
   * Lưu DLQ message vào database (optional)
   */
  // private async saveDLQMessage(data: DLQMessage): Promise<void> {
  //   // Implement database save logic
  //   // Ví dụ: MongoDB, PostgreSQL, etc.
  // }

  /**
   * Gửi alert (optional)
   */
  // private async sendAlert(data: DLQMessage): Promise<void> {
  //   // Implement alerting logic
  //   // Ví dụ: Email, Slack, PagerDuty, etc.
  // }
}

