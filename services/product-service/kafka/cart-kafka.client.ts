import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class CartKafkaClientService implements OnModuleInit {
  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
  }

  // Request cart data via Kafka
  async getCartById(cartId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('cart.get.byId', { id: cartId }).pipe(
          timeout(5000),
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting cart via Kafka:', error);
      throw error;
    }
  }

  // Request all carts via Kafka
  async getAllCarts(page: number = 1, limit: number = 10, userId?: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('cart.get.all', { page, limit, userId }).pipe(
          timeout(5000),
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting carts via Kafka:', error);
      throw error;
    }
  }
}

