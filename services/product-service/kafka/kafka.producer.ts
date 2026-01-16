import { Injectable, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    // Connect Kafka client
    await this.kafkaClient.connect();
  }

  async onModuleDestroy() {
    // Close Kafka client
    await this.kafkaClient.close();
  }

  // Publish product created event
  async publishProductCreated(product: any) {
    this.kafkaClient.emit('product.created', {
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      category: product.category,
      createdAt: product.createdAt?.toISOString(),
    });
  }

  // Publish product updated event
  async publishProductUpdated(product: any) {
    this.kafkaClient.emit('product.updated', {
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      category: product.category,
      updatedAt: product.updatedAt?.toISOString(),
    });
  }

  // Publish product deleted event
  async publishProductDeleted(productId: string) {
    this.kafkaClient.emit('product.deleted', {
      id: productId,
      deletedAt: new Date().toISOString(),
    });
  }
}

