import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ProductClientService } from './clients/product.client';

interface IUserService {
  CreateUser(data: CreateUserDto): Promise<any>;
  GetUser(data: { id: string }): Promise<any>;
  GetAllUsers(data: { page: number; limit: number }): Promise<any>;
  UpdateUser(data: UpdateUserDto & { id: string }): Promise<any>;
  DeleteUser(data: { id: string }): Promise<any>;
  GetUserWithProducts(data: { id: string }): Promise<any>;
}

@Controller()
export class UserController implements IUserService {
  constructor(
    private readonly userService: UserService,
    private readonly productClient: ProductClientService,
  ) {}

  @GrpcMethod('UserService', 'CreateUser')
  async CreateUser(data: CreateUserDto) {
    const user = await this.userService.create(data);
    return this.mapUserToResponse(user);
  }

  @GrpcMethod('UserService', 'GetUser')
  async GetUser(data: { id: string }) {
    const user = await this.userService.findOne(data.id);
    if (!user) {
      throw new Error('User not found');
    }
    return this.mapUserToResponse(user);
  }

  @GrpcMethod('UserService', 'GetAllUsers')
  async GetAllUsers(data: { page: number; limit: number }) {
    const { users, total, page, limit } = await this.userService.findAll(
      data.page || 1,
      data.limit || 10,
    );
    return {
      users: users.map((user) => this.mapUserToResponse(user)),
      total,
      page,
      limit,
    };
  }

  @GrpcMethod('UserService', 'UpdateUser')
  async UpdateUser(data: UpdateUserDto & { id: string }) {
    const { id, ...updateData } = data;
    const user = await this.userService.update(id, updateData);
    if (!user) {
      throw new Error('User not found');
    }
    return this.mapUserToResponse(user);
  }

  @GrpcMethod('UserService', 'DeleteUser')
  async DeleteUser(data: { id: string }) {
    const success = await this.userService.remove(data.id);
    if (!success) {
      throw new Error('User not found');
    }
    return {
      success: true,
      message: 'User deleted successfully',
    };
  }

  @GrpcMethod('UserService', 'GetUserWithProducts')
  async GetUserWithProducts(data: { id: string }) {
    // Lấy thông tin user
    const user = await this.userService.findOne(data.id);
    if (!user) {
      throw new Error('User not found');
    }

    // Gọi Product service qua gRPC để lấy danh sách products
    const products = await this.productClient.getAllProducts(1, 10);

    return {
      user: this.mapUserToResponse(user),
      products: products?.products || [],
      totalProducts: products?.total || 0,
    };
  }

  private mapUserToResponse(user: any) {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      age: user.age,
      createdAt: user.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: user.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

