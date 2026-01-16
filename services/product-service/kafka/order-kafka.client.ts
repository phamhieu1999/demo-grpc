import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class OrderKafkaClientService implements OnModuleInit {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
  }

  // Request order data via Kafka
  async getOrderById(orderId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('order.get.byId', { id: orderId }).pipe(
          timeout(5000),
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting order via Kafka:', error);
      throw error;
    }
  }

  // Request all orders via Kafka
  async getAllOrders(
    page: number = 1,
    limit: number = 10,
    userId?: string,
    status?: string,
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('order.get.all', { page, limit, userId, status }).pipe(
          timeout(5000),
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting orders via Kafka:', error);
      throw error;
    }
  }
}

