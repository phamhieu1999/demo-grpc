import { Injectable, OnModuleInit } from '@nestjs/common';
import { Client, ClientGrpc, Transport } from '@nestjs/microservices';
import { join } from 'path';

interface UserService {
  GetUser(data: { id: string }): Promise<any>;
  GetAllUsers(data: { page: number; limit: number }): Promise<any>;
}

@Injectable()
export class UserClientService implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'user',
      protoPath: join(process.cwd(), 'proto/user.proto'),
      url: process.env.USER_SERVICE_GRPC_URL || 'localhost:5001',
    },
  })
  private client: ClientGrpc;

  private userService: UserService;

  onModuleInit() {
    this.userService = this.client.getService<UserService>('UserService');
  }

  async getUser(id: string) {
    try {
      return await this.userService.GetUser({ id });
    } catch (error) {
      throw error;
    }
  }

  async getAllUsers(page: number = 1, limit: number = 10) {
    try {
      return await this.userService.GetAllUsers({ page, limit });
    } catch (error) {
      throw error;
    }
  }
}

