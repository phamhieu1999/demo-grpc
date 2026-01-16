import { Injectable, OnModuleInit } from '@nestjs/common';
import { Client, ClientGrpc, Transport } from '@nestjs/microservices';
import { join } from 'path';

interface CartService {
  GetCart(data: { id: string }): Promise<any>;
}

@Injectable()
export class CartClientService implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'cart',
      protoPath: join(process.cwd(), 'proto/cart.proto'),
      url: process.env.CART_SERVICE_GRPC_URL || 'localhost:5003',
    },
  })
  private client: ClientGrpc;

  private cartService: CartService;

  onModuleInit() {
    this.cartService = this.client.getService<CartService>('CartService');
  }

  async getCart(id: string) {
    try {
      return await this.cartService.GetCart({ id });
    } catch (error) {
      throw error;
    }
  }
}

