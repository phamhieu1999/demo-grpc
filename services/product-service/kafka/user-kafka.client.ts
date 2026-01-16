import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class UserKafkaClientService implements OnModuleInit {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
  }

  // Request user data via Kafka (request-response pattern)
  async getUserById(userId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('user.get.byId', { id: userId }).pipe(
          timeout(5000), // 5 seconds timeout
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting user via Kafka:', error);
      throw error;
    }
  }

  // Request all users via Kafka
  async getAllUsers(page: number = 1, limit: number = 10): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('user.get.all', { page, limit }).pipe(
          timeout(5000),
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting users via Kafka:', error);
      throw error;
    }
  }
}

