import { Injectable, Inject, Logger } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

export interface DLQMessage {
  originalTopic: string;
  originalMessage: any;
  error: {
    message: string;
    stack?: string;
    name?: string;
  };
  failedAt: string;
  retryCount: number;
  serviceName: string;
}

@Injectable()
export class DeadLetterQueueHandler {
  private readonly logger = new Logger(DeadLetterQueueHandler.name);

  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  /**
   * Gửi message vào Dead Letter Queue
   */
  async sendToDLQ(
    topic: string,
    message: any,
    error: Error,
    retryCount: number = 0,
    serviceName: string = 'unknown',
  ): Promise<void> {
    const dlqTopic = `${topic}-dlq`;

    const dlqMessage: DLQMessage = {
      originalTopic: topic,
      originalMessage: message,
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      failedAt: new Date().toISOString(),
      retryCount,
      serviceName,
    };

    try {
      this.logger.error(`📦 Sending message to DLQ: ${dlqTopic}`, {
        originalTopic: topic,
        error: error.message,
        retryCount,
        serviceName,
      });

      await this.kafkaClient.emit(dlqTopic, dlqMessage);

      this.logger.log(`✅ Message sent to DLQ successfully: ${dlqTopic}`);
    } catch (dlqError) {
      this.logger.error(`❌ Failed to send message to DLQ: ${dlqTopic}`, dlqError);
      // Nếu không thể gửi vào DLQ, log vào file hoặc database
      await this.fallbackLog(dlqMessage);
    }
  }

  /**
   * Phân loại lỗi: Retryable hay Non-Retryable
   */
  classifyError(error: Error): 'RETRYABLE' | 'NON_RETRYABLE' {
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    // Non-retryable errors (permanent)
    const nonRetryablePatterns = [
      'not found',
      'invalid',
      'validation failed',
      'unauthorized',
      'forbidden',
      'bad request',
      'malformed',
      'corrupt',
    ];

    // Retryable errors (temporary)
    const retryablePatterns = [
      'timeout',
      'connection',
      'unavailable',
      'network',
      'econnrefused',
      'etimedout',
      'econnreset',
      'server selection',
    ];

    // Check non-retryable first
    if (
      nonRetryablePatterns.some((pattern) => errorMessage.includes(pattern)) ||
      nonRetryablePatterns.some((pattern) => errorName.includes(pattern))
    ) {
      return 'NON_RETRYABLE';
    }

    // Check retryable
    if (
      retryablePatterns.some((pattern) => errorMessage.includes(pattern)) ||
      retryablePatterns.some((pattern) => errorName.includes(pattern))
    ) {
      return 'RETRYABLE';
    }

    // Default: retryable (có thể là temporary issue)
    return 'RETRYABLE';
  }

  /**
   * Fallback: Log vào file hoặc database nếu không thể gửi vào DLQ
   */
  private async fallbackLog(dlqMessage: DLQMessage): Promise<void> {
    // Log vào console (trong production nên log vào file hoặc database)
    this.logger.error('FALLBACK DLQ LOG:', JSON.stringify(dlqMessage, null, 2));
    // TODO: Implement database logging hoặc file logging
  }
}

