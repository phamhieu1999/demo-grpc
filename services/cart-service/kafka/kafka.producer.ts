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

  async publishCartCreated(cart: any) {
    this.kafkaClient.emit('cart.created', {
      id: cart._id.toString(),
      userId: cart.userId,
      total: cart.total,
      itemCount: cart.items?.length || 0,
      createdAt: cart.createdAt?.toISOString(),
    });
  }

  async publishCartUpdated(cart: any) {
    this.kafkaClient.emit('cart.updated', {
      id: cart._id.toString(),
      userId: cart.userId,
      total: cart.total,
      itemCount: cart.items?.length || 0,
      updatedAt: cart.updatedAt?.toISOString(),
    });
  }

  async publishCartDeleted(cartId: string) {
    this.kafkaClient.emit('cart.deleted', {
      id: cartId,
      deletedAt: new Date().toISOString(),
    });
  }
}

