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

  // Publish user created event
  async publishUserCreated(user: any) {
    this.kafkaClient.emit('user.created', {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      age: user.age,
      createdAt: user.createdAt?.toISOString(),
    });
  }

  // Publish user updated event
  async publishUserUpdated(user: any) {
    this.kafkaClient.emit('user.updated', {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      age: user.age,
      updatedAt: user.updatedAt?.toISOString(),
    });
  }

  // Publish user deleted event
  async publishUserDeleted(userId: string) {
    this.kafkaClient.emit('user.deleted', {
      id: userId,
      deletedAt: new Date().toISOString(),
    });
  }
}

