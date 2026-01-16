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
import { CartService } from './cart.service';
import { CreateCartDto } from './dto/create-cart.dto';
import { UpdateCartDto } from './dto/update-cart.dto';
import { AddItemToCartDto } from './dto/add-item.dto';

@Controller('api/carts')
export class CartRestController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createCartDto: CreateCartDto) {
    const cart = await this.cartService.create(createCartDto);
    return this.mapCartToResponse(cart);
  }

  @Get()
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('userId') userId?: string,
  ) {
    const { carts, total, page: pageNum, limit: limitNum } =
      await this.cartService.findAll(parseInt(page), parseInt(limit), userId);
    return {
      carts: carts.map((cart) => this.mapCartToResponse(cart)),
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const cart = await this.cartService.findOne(id);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() updateCartDto: UpdateCartDto) {
    const cart = await this.cartService.update(id, updateCartDto);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    const success = await this.cartService.remove(id);
    if (!success) {
      throw new Error('Cart not found');
    }
    return {
      success: true,
      message: 'Cart deleted successfully',
    };
  }

  @Post(':id/items')
  @HttpCode(HttpStatus.OK)
  async addItem(@Param('id') id: string, @Body() addItemDto: AddItemToCartDto) {
    const cart = await this.cartService.addItem(id, addItemDto);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  @Delete(':id/items/:productId')
  @HttpCode(HttpStatus.OK)
  async removeItem(@Param('id') id: string, @Param('productId') productId: string) {
    const cart = await this.cartService.removeItem(id, productId);
    if (!cart) {
      throw new Error('Cart not found');
    }
    return this.mapCartToResponse(cart);
  }

  private mapCartToResponse(cart: any) {
    return {
      id: cart._id.toString(),
      userId: cart.userId,
      items: cart.items || [],
      total: cart.total || 0,
      createdAt: cart.createdAt?.toISOString() || new Date().toISOString(),
      updatedAt: cart.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}

