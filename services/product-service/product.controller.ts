import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { ProductService } from './product.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UserClientService } from './clients/user.client';

interface IProductService {
  CreateProduct(data: CreateProductDto): Promise<any>;
  GetProduct(data: { id: string }): Promise<any>;
  GetAllProducts(data: {
    page: number;
    limit: number;
    category?: string;
  }): Promise<any>;
  UpdateProduct(data: UpdateProductDto & { id: string }): Promise<any>;
  DeleteProduct(data: { id: string }): Promise<any>;
  GetProductWithUsers(data: { id: string }): Promise<any>;
}

@Controller()
export class ProductController implements IProductService {
  constructor(
    private readonly productService: ProductService,
    private readonly userClient: UserClientService,
  ) {}

  @GrpcMethod('ProductService', 'CreateProduct')
  async CreateProduct(data: CreateProductDto) {
    const product = await this.productService.create(data);
    return this.mapProductToResponse(product);
  }

  @GrpcMethod('ProductService', 'GetProduct')
  async GetProduct(data: { id: string }) {
    const product = await this.productService.findOne(data.id);
    if (!product) {
      throw new Error('Product not found');
    }
    return this.mapProductToResponse(product);
  }

  @GrpcMethod('ProductService', 'GetAllProducts')
  async GetAllProducts(data: {
    page: number;
    limit: number;
    category?: string;
  }) {
    const { products, total, page, limit } = await this.productService.findAll(
      data.page || 1,
      data.limit || 10,
      data.category,
    );
    return {
      products: products.map((product) => this.mapProductToResponse(product)),
      total,
      page,
      limit,
    };
  }

  @GrpcMethod('ProductService', 'UpdateProduct')
  async UpdateProduct(data: UpdateProductDto & { id: string }) {
    const { id, ...updateData } = data;
    const product = await this.productService.update(id, updateData);
    if (!product) {
      throw new Error('Product not found');
    }
    return this.mapProductToResponse(product);
  }

  @GrpcMethod('ProductService', 'DeleteProduct')
  async DeleteProduct(data: { id: string }) {
    const success = await this.productService.remove(data.id);
    if (!success) {
      throw new Error('Product not found');
    }
    return {
      success: true,
      message: 'Product deleted successfully',
    };
  }

  @GrpcMethod('ProductService', 'GetProductWithUsers')
  async GetProductWithUsers(data: { id: string }) {
    // Lấy thông tin product
    const product = await this.productService.findOne(data.id);
    if (!product) {
      throw new Error('Product not found');
    }

    // Gọi User service qua gRPC để lấy danh sách users
    const users = await this.userClient.getAllUsers(1, 10);

    return {
      product: this.mapProductToResponse(product),
      users: users?.users || [],
      totalUsers: users?.total || 0,
    };
  }

  private mapProductToResponse(product: any) {
    return {
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      category: product.category,
      createdAt: product.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: product.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

