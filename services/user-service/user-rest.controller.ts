import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ProductClientService } from './clients/product.client';

@Controller('api/users')
export class UserRestController {
  constructor(
    private readonly userService: UserService,
    private readonly productClient: ProductClientService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createUserDto: CreateUserDto) {
    const user = await this.userService.create(createUserDto);
    return this.mapUserToResponse(user);
  }

  @Get()
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
  ) {
    const { users, total, page: pageNum, limit: limitNum } =
      await this.userService.findAll(parseInt(page), parseInt(limit));
    return {
      users: users.map((user) => this.mapUserToResponse(user)),
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const user = await this.userService.findOne(id);
    if (!user) {
      throw new Error('User not found');
    }
    return this.mapUserToResponse(user);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    const user = await this.userService.update(id, updateUserDto);
    if (!user) {
      throw new Error('User not found');
    }
    return this.mapUserToResponse(user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    const success = await this.userService.remove(id);
    if (!success) {
      throw new Error('User not found');
    }
    return {
      success: true,
      message: 'User deleted successfully',
    };
  }

  @Get(':id/products')
  async getUserWithProducts(@Param('id') id: string) {
    const user = await this.userService.findOne(id);
    if (!user) {
      throw new Error('User not found');
    }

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

