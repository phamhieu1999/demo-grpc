import { Injectable, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
  }

  async onModuleDestroy() {
    await this.kafkaClient.close();
  }

  async publishOrderCreated(order: any) {
    this.kafkaClient.emit('order.created', {
      id: order._id.toString(),
      userId: order.userId,
      cartId: order.cartId,
      total: order.total,
      status: order.status,
      createdAt: order.createdAt?.toISOString(),
    });
  }

  async publishOrderUpdated(order: any) {
    this.kafkaClient.emit('order.updated', {
      id: order._id.toString(),
      userId: order.userId,
      total: order.total,
      status: order.status,
      updatedAt: order.updatedAt?.toISOString(),
    });
  }

  async publishOrderStatusUpdated(order: any) {
    this.kafkaClient.emit('order.status.updated', {
      id: order._id.toString(),
      userId: order.userId,
      status: order.status,
      updatedAt: order.updatedAt?.toISOString(),
    });
  }

  async publishOrderDeleted(orderId: string) {
    this.kafkaClient.emit('order.deleted', {
      id: orderId,
      deletedAt: new Date().toISOString(),
    });
  }
}

