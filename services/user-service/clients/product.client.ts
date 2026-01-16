import { Injectable, OnModuleInit } from '@nestjs/common';
import { Client, ClientGrpc, Transport } from '@nestjs/microservices';
import { join } from 'path';

interface ProductService {
  GetProduct(data: { id: string }): Promise<any>;
  GetAllProducts(data: {
    page: number;
    limit: number;
    category?: string;
  }): Promise<any>;
}

@Injectable()
export class ProductClientService implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'product',
      protoPath: join(process.cwd(), 'proto/product.proto'),
      url: process.env.PRODUCT_SERVICE_GRPC_URL || 'localhost:5002',
    },
  })
  private client: ClientGrpc;

  private productService: ProductService;

  onModuleInit() {
    this.productService =
      this.client.getService<ProductService>('ProductService');
  }

  async getProduct(id: string) {
    try {
      return await this.productService.GetProduct({ id });
    } catch (error) {
      throw error;
    }
  }

  async getAllProducts(page: number = 1, limit: number = 10, category?: string) {
    try {
      return await this.productService.GetAllProducts({ page, limit, category });
    } catch (error) {
      throw error;
    }
  }
}

